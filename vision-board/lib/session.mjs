import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "board";
const DAYS = 180;
const hash = (s) => createHash("sha256").update(s).digest();
const env = (k) => {
  const v = Netlify.env.get(k);
  if (!v) throw new Error(`${k} is not set`);
  return v;
};
// The passcode is part of the key, so changing it signs every device out.
const sign = (exp) =>
  createHmac("sha256", env("SESSION_SECRET") + env("BOARD_PASSCODE")).update(String(exp)).digest("hex");

const clean = (s) => s.trim().toLowerCase();
export const passcodeOk = (given) =>
  timingSafeEqual(hash(clean(given)), hash(clean(env("BOARD_PASSCODE"))));

export function sessionCookie() {
  const exp = Date.now() + DAYS * 864e5;
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DAYS * 86400}`;
}
export const endCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function signedIn(req) {
  const m = /(?:^|;\s*)board=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get("cookie") || "");
  if (!m || Number(m[1]) < Date.now()) return false;
  return timingSafeEqual(Buffer.from(m[2]), Buffer.from(sign(m[1])));
}
export const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
