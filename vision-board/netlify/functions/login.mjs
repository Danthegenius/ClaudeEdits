import { endCookie, json, passcodeOk, sessionCookie } from "../../lib/session.mjs";

export default async (req) => {
  if (req.method === "DELETE") return json({ ok: true }, 200, { "Set-Cookie": endCookie });
  const body = await req.json().catch(() => null);
  if (typeof body?.passcode !== "string" || !passcodeOk(body.passcode)) return json({ error: "wrong" }, 401);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie() });
};

export const config = {
  path: "/api/login",
  method: ["POST", "DELETE"],
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 8 },
};
