import { randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { json, signedIn } from "../../lib/session.mjs";

export default async (req, context) => {
  if (!signedIn(req)) return json({ error: "locked" }, 401);
  const store = getStore({ name: "photos", consistency: "strong" });
  const { id } = context.params;

  if (req.method === "POST" && !id) {
    const data = await req.arrayBuffer();
    const b = new Uint8Array(data);
    // The page always sends a shrunk JPEG.
    if (b.length > 4_000_000 || b[0] !== 0xff || b[1] !== 0xd8) return json({ error: "bad" }, 400);
    const key = randomUUID();
    await store.set(key, data);
    return json({ id: key });
  }
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return json({ error: "not found" }, 404);
  if (req.method === "DELETE") {
    await store.delete(id);
    return json({ ok: true });
  }
  const data = await store.get(id, { type: "arrayBuffer" });
  if (!data) return json({ error: "not found" }, 404);
  return new Response(data, {
    headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=31536000, immutable" },
  });
};

export const config = { path: ["/api/photos", "/api/photos/:id"], method: ["GET", "POST", "DELETE"] };
