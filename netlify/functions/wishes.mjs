// GET    /api/wishes             -> { wishes: [{ id, name, msg, at }] } newest first
// POST   /api/wishes {name,msg}  -> { wish }
// DELETE /api/wishes?id=...      -> removes a wish (needs the x-admin-key header)
// Each wish is its own entry, so two guests posting at the same moment never overwrite each other.
import { store, json, cached, allKeys, tooSoon, isAdmin } from '../lib/store.mjs';

const MAX_SHOWN = 400;
const clean = (v, max) => String(v || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
// newest first when keys sort alphabetically
const keyFor = at => 'wish/' + String(9999999999999 - at).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 8);
const idOf = key => key.slice(5);

export default async (req, context) => {
  const s = store();
  if (req.method === 'GET') {
    const keys = (await allKeys(s, 'wish/')).sort().slice(0, MAX_SHOWN);
    const wishes = [];
    for (let i = 0; i < keys.length; i += 40) {
      const got = await Promise.all(keys.slice(i, i + 40).map(k => s.get(k, { type: 'json' }).then(w => w && { id: idOf(k), name: w.name, msg: w.msg, at: w.at })));
      got.forEach(w => w && wishes.push(w));
    }
    return cached({ wishes }, 10);
  }
  if (req.method === 'POST') {
    let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
    if (b.website) return json({ wish: null }); // honeypot: bots fill every field
    const name = clean(b.name, 40), msg = clean(b.msg, 600);
    if (!name || !msg) return json({ error: 'Please add your name and a wish.' }, 400);
    if ((msg.match(/https?:\/\/|www\./gi) || []).length > 1) return json({ error: 'Please leave out links.' }, 400);
    if (await tooSoon(s, 'wish', context.ip, 10000)) return json({ error: 'Thank you! Please wait a moment before sending another wish.' }, 429);
    const at = Date.now(), key = keyFor(at);
    await s.setJSON(key, { name, msg, at });
    return json({ wish: { id: idOf(key), name, msg, at } }, 201);
  }
  if (req.method === 'DELETE') {
    if (!isAdmin(req)) return json({ error: 'Not allowed' }, 403);
    const id = new URL(req.url).searchParams.get('id') || '';
    if (!/^[0-9]{13}-[0-9a-z]{1,8}$/.test(id)) return json({ error: 'Unknown wish' }, 400);
    await s.delete('wish/' + id);
    return json({ ok: true });
  }
  return json({ error: 'Method not allowed' }, 405);
};

export const config = { path: '/api/wishes' };
