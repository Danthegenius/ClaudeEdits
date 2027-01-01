import { createHash, createHmac, timingSafeEqual } from "node:crypto";
const DAYS = 180, ID = /^[A-Za-z0-9_-]{1,64}$/, TYPES = { "index.html": "text/html; charset=utf-8", "style.css": "text/css; charset=utf-8", "store.js": "text/javascript; charset=utf-8", "app.js": "text/javascript; charset=utf-8", "jamb.json": "application/json" };
const COLLECTIONS = ["goals", "weeks", "days", "plan", "jamb", "settings"];
const GUARD = { "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
const json = (body, status = 200, h = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...GUARD, ...h } });
const hash = (s) => createHash("sha256").update(s).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));
const clean = (s) => s.trim().toLowerCase();
// The passcode is part of the key, so changing it signs every device out.
const sign = (env, exp) => createHmac("sha256", env.SESSION_SECRET + env.BOARD_PASSCODE).update(String(exp)).digest("hex");
const cookie = (value, age) => ({ "Set-Cookie": `board=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}` });
function signedIn(req, env) {
  const m = /(?:^|;\s*)board=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get("cookie") || "");
  return !!m && Number(m[1]) > Date.now() && same(m[2], sign(env, m[1]));
}

async function login(req, env) {
  if (req.method === "DELETE") return json({ ok: true }, 200, cookie("", 0));
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const ip = req.headers.get("cf-connecting-ip") || "local", minute = Math.floor(Date.now() / 60000);
  const row = await env.DB.prepare("INSERT INTO tries VALUES (?1, ?2, 1) ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n").bind(ip, minute).first();
  if (row.n > 8) return json({ error: "slow down" }, 429);
  const body = await req.json().catch(() => null);
  if (typeof body?.passcode !== "string" || !same(clean(body.passcode), clean(env.BOARD_PASSCODE))) return json({ error: "wrong" }, 401);
  await env.DB.prepare("DELETE FROM tries WHERE minute < ?").bind(minute).run();
  const exp = Date.now() + DAYS * 864e5;
  return json({ ok: true }, 200, cookie(`${exp}.${sign(env, exp)}`, DAYS * 86400));
}

async function board(req, env, c, id) {
  if (!c) {
    const { results } = await env.DB.prepare("SELECT c, id, body FROM docs").all();
    const out = Object.fromEntries(COLLECTIONS.map((k) => [k, {}]));
    for (const r of results) if (out[r.c]) out[r.c][r.id] = JSON.parse(r.body);
    return json(out);
  }
  if (!COLLECTIONS.includes(c) || !ID.test(id || "")) return json({ error: "not found" }, 404);
  if (req.method === "DELETE") await env.DB.prepare("DELETE FROM docs WHERE c = ? AND id = ?").bind(c, id).run();
  else if (req.method === "PUT") {
    const text = await req.text();
    let doc;
    try { doc = JSON.parse(text); } catch {}
    if (text.length > 65536 || !doc || typeof doc !== "object" || Array.isArray(doc)) return json({ error: "bad" }, 400);
    await env.DB.prepare("INSERT INTO docs VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET body = excluded.body").bind(c, id, text).run();
  } else return json({ error: "method" }, 405);
  return json({ ok: true });
}

async function photos(req, env, id) {
  if (req.method === "POST" && !id) {
    const data = await req.arrayBuffer(), b = new Uint8Array(data);
    // The page always sends a shrunk JPEG; a database row holds at most 2 MB.
    if (b.length > 1_900_000 || b[0] !== 0xff || b[1] !== 0xd8) return json({ error: "bad" }, 400);
    const key = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO photos VALUES (?, ?)").bind(key, data).run();
    return json({ id: key });
  }
  if (!ID.test(id || "")) return json({ error: "not found" }, 404);
  if (req.method === "DELETE") {
    await env.DB.prepare("DELETE FROM photos WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  const row = await env.DB.prepare("SELECT data FROM photos WHERE id = ?").bind(id).first();
  if (!row) return json({ error: "not found" }, 404);
  return new Response(new Uint8Array(row.data), { headers: { ...GUARD, "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" } });
}

// Page files live in the database. Uploading works only while DEPLOY_KEY is set.
async function upload(req, env, name) {
  const key = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!env.DEPLOY_KEY || req.method !== "PUT" || !TYPES[name] || !same(key, env.DEPLOY_KEY)) return json({ error: "not found" }, 404);
  await env.DB.prepare("INSERT INTO files VALUES (?, ?) ON CONFLICT DO UPDATE SET body = excluded.body").bind(name, await req.text()).run();
  return json({ ok: true });
}

export default {
  async fetch(req, env) {
    const [, root, a, b, c] = new URL(req.url).pathname.split("/");
    if (root === "api") {
      if (a === "login") return login(req, env);
      if (a === "files") return upload(req, env, b);
      if (!signedIn(req, env)) return json({ error: "locked" }, 401);
      if (a === "board") return board(req, env, b, c);
      if (a === "photos") return photos(req, env, b);
      return json({ error: "not found" }, 404);
    }
    const name = root || "index.html";
    const file = TYPES[name] && !a && (await env.DB.prepare("SELECT body FROM files WHERE name = ?").bind(name).first());
    if (!file) return new Response("Not found", { status: 404, headers: GUARD });
    return new Response(file.body, { headers: { ...GUARD, "Content-Type": TYPES[name], "Cache-Control": "no-cache" } });
  },
};
