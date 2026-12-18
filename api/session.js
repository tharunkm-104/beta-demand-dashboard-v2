/* Vercel serverless function - /api/session
   Tells the dashboard which view to show: { role: "public" | "admin" }.

     GET    /api/session   -> the current role (from the signed cookie)
     POST   /api/session   -> sign in. Body: { "token": "<GATI_ADMIN_TOKEN>" }
     DELETE /api/session   -> sign out

   Set GATI_ADMIN_TOKEN in Vercel (Project -> Settings -> Environment Variables).
   If it is not set, nobody can sign in and everyone gets the public view.

   The cookie never contains the token itself, only an HMAC of a fixed label
   keyed by the token. Changing GATI_ADMIN_TOKEN signs every admin out.

   This is the place to plug in a real identity provider later (Google
   Workspace, Auth0, Clerk, ...): keep the GET contract and the dashboard needs
   no change. Note that this gates what the page shows, not the files in /data
   (see README, "Public vs internal view").                                    */

export const config = { runtime: "edge" };

const COOKIE = "gati_session";
const LABEL = "gati-admin-v1";
const MAX_AGE = 8 * 60 * 60;   /* 8 hours */

function json(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, extraHeaders || {}),
  });
}

async function sign(secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(LABEL)));
  let s = "";
  mac.forEach(function (b) { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* constant-time string comparison */
function same(a, b) {
  a = String(a || ""); b = String(b || "");
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function readCookie(req, name) {
  const all = req.headers.get("cookie") || "";
  const hit = all.split(/;\s*/).find(function (c) { return c.indexOf(name + "=") === 0; });
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}

function cookie(value, maxAge) {
  return COOKIE + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge;
}

export default async function handler(req) {
  const secret = process.env.GATI_ADMIN_TOKEN || "";

  if (req.method === "GET") {
    if (!secret) return json({ role: "public" });
    const ok = same(readCookie(req, COOKIE), await sign(secret));
    return json({ role: ok ? "admin" : "public" });
  }

  if (req.method === "POST") {
    if (!secret) return json({ role: "public", error: "Admin sign-in is not configured on this deployment." }, 503);
    let body = {};
    try { body = await req.json(); } catch (e) { return json({ role: "public", error: "Invalid request." }, 400); }
    if (!same(body.token, secret)) return json({ role: "public", error: "That token is not valid." }, 401);
    return json({ role: "admin" }, 200, { "Set-Cookie": cookie(await sign(secret), MAX_AGE) });
  }

  if (req.method === "DELETE") {
    return json({ role: "public" }, 200, { "Set-Cookie": cookie("", 0) });
  }

  return json({ error: "Method not allowed" }, 405);
}
