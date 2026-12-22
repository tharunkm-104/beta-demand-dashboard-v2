# BA edition, merged with the version 2 UX (18 December 2026)

Base: GATI-Foundation/beta-job-demand-version (BA Jobbörse data). StepStone data is no longer used.

## Data refresh (22 December 2026)
- BA Jobbörse feed replaced with the 22 December 2026 collection, the same files as GATI-Foundation/beta-job-demand-version main.
  The previous feeds are kept as data/germany/<sector>-may-to-nov-2026.csv (not shown in the dashboard).
- Rebuilt with it: overview.json, <sector>-skills.json, <sector>.meta.json, the posting counts in ba-labour-market.json.
  Official BA statistics and ba-benchmark.json (June 2026) unchanged.
- Landing page and the BA labour-market chart now say 22 December 2026; data notes take the date from the data.
- Public data build fills missing states from the postcode (scripts/build-public-data.mjs).

## Tabs
Public: Overview | Analysis | Regional Map | Occupations & Employers | Skills & Requirements | Insights | Data notes (button, right).
Internal view only: Validation | Data Explorer | Requirements.

- Occupations & Employers now holds BA's Job Titles (top 25) and Classifications tabs.
- Skills & Requirements is BA's Skills tab (sample-based). Its pay and days-open table moved to Insights as charts.
- Insights replaces "BA Indicators" and "Visa & Language": time to fill (BA statistics), time open, visa / relocation /
  German by occupation, German level, visa wording, stated pay. All charts, no tables (assets/js/insights.js).
- About & Methods is gone. Data notes keep the caveats and add two folds: Classifications (everyone) and Methods (internal).
- Validation (internal): the six section buttons stay pinned while scrolling.
- Data Explorer (internal): posting-level table from the public BA columns, with search, filters, sort and CSV download.
- Requirements (internal): the India-Germany qualification guides.

## UX kept from version 2
- "International Standards Classification" wording on the landing pages; dates as "20 November 2026".
- Overview question shortcuts ("Find the answer to"), now eight, each opening the tab or chart that answers it.
- Access layer (assets/js/access.js, api/session.js, admin.html). Admin button top right on germany.html and the dashboard:
  "Admin" signs in, "Sign out" signs out. Set GATI_ADMIN_TOKEN in Vercel. Local preview: add ?view=admin.
- One type scale and colour system (no text under 12px, no pale grey text), tabular numbers, calmer cards,
  two-column grid on Overview and Insights.

## Fixes
- Charts drawn in a hidden tab came out blank after a filter change. Only the visible tab is drawn now, and each tab redraws when opened.

## Not carried over
- BA Indicators tables for salary benchmarks (Entgeltatlas) and demand by postcode region.
