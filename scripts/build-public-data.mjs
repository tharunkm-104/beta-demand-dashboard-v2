#!/usr/bin/env node
/* ============================================================================
   build-public-data.mjs
   ----------------------------------------------------------------------------
   Turns the FULL pipeline output (private, never committed) into the SLIM files
   the public dashboard loads. Only aggregate-ready, coded fields are published.

     input   data-private/<country>/<sector>.csv   (git-ignored)
     output  data/<country>/<sector>.csv           (public, committed)

   What happens to each posting:
     - Dropped: Company_Name, Description, Requirements, Benefits, Job_URL,
       Salary (free text). These are posting-level text or identify the
       advertiser, which the PRD rules out of any public view. The BA extra
       columns are kept, including the numeric salary range.
     - Hashed:  Job_ID -> Posting_Key, Company_Name -> Employer_Key. One-way
       keys, so the dashboard can still remove duplicates and count distinct
       employers without publishing either value.
     - Scrubbed: email addresses and phone numbers are removed from Job_Title
       and Title_DE.
     - Added:   Visa_Tags and Job_Tags, computed here with the same rule engine
       the dashboard used to run in the browser (assets/js/requirements-
       extractor.js), so the Qualifications and Visa tabs keep working without
       shipping any posting text.

   Usage:  npm run build:data          (all countries and sectors found)
           node scripts/build-public-data.mjs germany healthcare
   ========================================================================== */

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "data-private");
const OUT = join(ROOT, "data");

/* Columns published, in this order. Anything else in the source is dropped. */
const KEEP = [
  "Job_Title", "Job_Category", "ISCO_4", "ISCO_3", "ISCO_2", "ISCO_4_name",
  "State", "City", "Employer_Category", "Date_Posted", "Employment_type",
  "Work_Type", "Sector", "Date_Scraped", "ISCO_Source", "ISCO_Reclassified",
  "Employer_Type_Raw", "Employer_ISIC_4", "Employer_ISIC_3", "Employer_ISIC_2",
  "Employer_Category_ISIC4", "Employer_Category_ISIC3", "Employer_Category_ISIC2",
  "Employer_Category_Confidence_Level",
  /* BA extras (written by ba_kaggle_pipeline.ipynb): coded or numeric fields,
     kept as they are. Title_DE is scrubbed like Job_Title. */
  "KldB_5", "Skill_Level", "In_ISCO_Scope", "Title_DE", "PLZ", "Days_Open",
  "Salary_Min_Monthly_EUR", "Salary_Max_Monthly_EUR", "Posting_Source",
  "Core_Employer_Type", "German_CEFR_Level", "Visa_Sponsorship_Flag",
  "Relocation_Support_Flag", "BA_Hard_To_Fill_Flag"
];
const ADDED = ["Posting_Key", "Employer_Key", "Visa_Tags", "Job_Tags"];

/* ---- rule engine shared with the browser --------------------------------- */
const reqxSrc = readFileSync(join(ROOT, "assets/js/requirements-extractor.js"), "utf8");
const REQX = vm.runInNewContext(reqxSrc + "\n;REQX;", {});

/* ---- minimal RFC 4180 CSV reader / writer (no dependencies) -------------- */
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = []; let row = [], field = "", i = 0, q = false;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } q = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ",") { row.push(field); field = ""; i++; continue; }
    if (c === "\r") { i++; continue; }
    if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
    field += c; i++;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift() || [];
  return { head, rows: rows.filter(r => r.length > 1 || (r[0] || "").trim() !== "") };
}
function cell(v) {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* ---- scrubbing and keys --------------------------------------------------- */
/* an email, plus an ISO timestamp the scraper sometimes glued onto it */
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}(?:\d{4}-\d{2}-\d{2}T[\d:]+(?:[+-]\d{2}:\d{2})?)?/g;
const PHONE = /(?:\+\d{1,3}[\s/-]?|\b0)\(?\d{1,5}\)?[\s/-]?\d{3,}(?:[\s/-]?\d{2,})*/g;
function scrub(s) {
  return String(s || "").replace(EMAIL, "").replace(PHONE, m => (m.replace(/\D/g, "").length >= 8 ? "" : m))
    .replace(/\s{2,}/g, " ").replace(/\s+,/g, ",").replace(/^\s+|[\s,]+$/g, "");
}
function key(prefix, v) {
  const s = String(v || "").trim().toLowerCase().replace(/\s+/g, " ");
  return s ? prefix + createHash("sha256").update(s).digest("hex").slice(0, 12) : "";
}
const collapse = v => (v == null ? "" : String(v)).replace(/\s+/g, " ").trim();

/* State from postcode. Some postings carry a postcode and town but no state, because the town
   was missing from the pipeline's town-to-state lookup. Those get the state that every other
   posting with the same postcode carries (at least 90% agreement), else the state of the
   3-digit postcode area (same rule). Postings with no location stay blank. */
function postcodeStates(country) {
  const full = new Map(), area = new Map();
  const add = (m, k, st) => { if (!m.has(k)) m.set(k, new Map()); m.get(k).set(st, (m.get(k).get(st) || 0) + 1); };
  for (const file of readdirSync(join(SRC, country))) {
    if (!file.endsWith(".csv")) continue;
    const { head, rows } = parseCSV(readFileSync(join(SRC, country, file), "utf8"));
    const iS = head.indexOf("State"), iP = head.indexOf("PLZ");
    if (iS < 0 || iP < 0) return null;
    for (const r of rows) {
      const st = (r[iS] || "").trim(), plz = (r[iP] || "").trim();
      if (st && /^\d{5}$/.test(plz)) { add(full, plz, st); add(area, plz.slice(0, 3), st); }
    }
  }
  const pick = m => {
    if (!m) return "";
    let tot = 0, best = "", n = 0;
    for (const [st, c] of m) { tot += c; if (c > n) { n = c; best = st; } }
    return n / tot >= 0.9 ? best : "";
  };
  return plz => (/^\d{5}$/.test(plz) ? pick(full.get(plz)) || pick(area.get(plz.slice(0, 3))) : "");
}
let STATE_OF = null;

function buildOne(country, file) {
  const src = join(SRC, country, file);
  const { head, rows } = parseCSV(readFileSync(src, "utf8"));
  const ix = name => head.findIndex(h => h.trim().toLowerCase() === name.toLowerCase());
  const col = Object.fromEntries([...KEEP, "Job_ID", "Company_Name", "Description", "Requirements"].map(c => [c, ix(c)]));
  const get = (r, c) => (col[c] >= 0 ? r[col[c]] || "" : "");
  let filled = 0;
  if (STATE_OF && col.State >= 0 && col.PLZ >= 0) {
    for (const r of rows) {
      if ((r[col.State] || "").trim()) continue;
      const st = STATE_OF((r[col.PLZ] || "").trim());
      if (st) { r[col.State] = st; filled++; }
    }
  }

  const keep = KEEP.filter(c => col[c] >= 0);
  const out = [keep.concat(ADDED).join(",")];
  let scrubbed = 0;
  for (const r of rows) {
    const vals = keep.map(c => {
      let v = get(r, c);
      if (c === "Job_Title" || c === "Title_DE") { const s = scrub(v); if (s !== v.trim()) scrubbed++; v = s; }
      return cell(v);
    });
    const text = collapse(get(r, "Requirements")) + " || " + collapse(get(r, "Description")) + " || " + collapse(get(r, "Job_Title"));
    const tags = REQX.extractOne(text);
    vals.push(cell(key("p", get(r, "Job_ID"))), cell(key("e", get(r, "Company_Name"))),
              cell(tags.visa.join("|")), cell(tags.job.join("|")));
    out.push(vals.join(","));
  }
  mkdirSync(join(OUT, country), { recursive: true });
  writeFileSync(join(OUT, country, file), out.join("\n") + "\n");
  console.log(`${country}/${file}: ${rows.length} postings, ${head.length - keep.length} columns dropped, ${scrubbed} titles scrubbed, ${filled} states filled from postcode`);
}

const [onlyCountry, onlySector] = process.argv.slice(2);
if (!existsSync(SRC)) {
  console.error("No data-private/ folder. Put the full pipeline CSVs in data-private/<country>/<sector>.csv first.");
  process.exit(1);
}
for (const country of readdirSync(SRC)) {
  if (onlyCountry && country !== onlyCountry) continue;
  STATE_OF = postcodeStates(country);
  for (const file of readdirSync(join(SRC, country))) {
    if (!file.endsWith(".csv")) continue;
    if (onlySector && file !== onlySector + ".csv") continue;
    buildOne(country, file);
  }
}
