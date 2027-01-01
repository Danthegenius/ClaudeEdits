import { getStore } from "@netlify/blobs";
import { json, signedIn } from "../../lib/session.mjs";

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const COLLECTIONS = ["goals", "weeks"];

export default async (req, context) => {
  if (!signedIn(req)) return json({ error: "locked" }, 401);
  const store = getStore({ name: "board", consistency: "strong" });
  const { collection, id } = context.params;

  if (!collection) {
    const { blobs } = await store.list();
    const out = { goals: {}, weeks: {} };
    await Promise.all(
      blobs.map(async ({ key }) => {
        const [c, k] = key.split("/");
        if (!COLLECTIONS.includes(c)) return;
        const doc = await store.get(key, { type: "json" });
        if (doc) out[c][k] = doc;
      }),
    );
    return json(out);
  }

  if (!COLLECTIONS.includes(collection) || !ID.test(id)) return json({ error: "not found" }, 404);
  if (req.method === "DELETE") {
    await store.delete(`${collection}/${id}`);
    return json({ ok: true });
  }
  if (req.method !== "PUT") return json({ error: "method" }, 405);
  const text = await req.text();
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {}
  if (text.length > 65536 || !doc || typeof doc !== "object" || Array.isArray(doc)) return json({ error: "bad" }, 400);
  await store.setJSON(`${collection}/${id}`, doc);
  return json({ ok: true });
};

export const config = { path: ["/api/board", "/api/board/:collection/:id"], method: ["GET", "PUT", "DELETE"] };
