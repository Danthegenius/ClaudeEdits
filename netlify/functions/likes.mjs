// GET  /api/likes          -> { counts: { "p:bride/074012": 3, "v:075152": 5, ... } }
// POST /api/likes {id, d}  -> { ok }   d is 1 (heart) or -1 (take it back)
// Each heart is its own tiny entry whose key holds everything (item and +/-), so counting
// only needs the list of keys and simultaneous taps never overwrite each other.
import { store, json, cached, allKeys, tooSoon } from '../lib/store.mjs';

const ID = /^(p:[a-z]{2,12}\/[0-9a-z]{1,10}|v:[0-9]{6})$/;
const enc = id => id.replace(':', '_').replace('/', '.');
const dec = k => k.replace('_', ':').replace('.', '/');

export default async (req, context) => {
  const s = store();
  if (req.method === 'GET') {
    const counts = {};
    for (const key of await allKeys(s, 'hrt/')) {
      const [, item, ev] = key.split('/');           // hrt/<item>/<time>-<rand>~u|d
      if (!item || !ev) continue;
      const id = dec(item);
      counts[id] = (counts[id] || 0) + (ev.endsWith('~d') ? -1 : 1);
    }
    Object.keys(counts).forEach(k => { if (counts[k] <= 0) delete counts[k]; });
    return cached({ counts }, 5);
  }
  if (req.method === 'POST') {
    let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
    const id = String(b.id || ''), d = b.d === -1 ? -1 : 1;
    if (!ID.test(id)) return json({ error: 'Unknown item' }, 400);
    // at most one change per item per address each 0.8s (the page batches quick taps)
    if (await tooSoon(s, 'like/' + enc(id), context.ip, 800)) return json({ error: 'Slow down' }, 429);
    await s.set(`hrt/${enc(id)}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}~${d > 0 ? 'u' : 'd'}`, '');
    return json({ ok: true });
  }
  return json({ error: 'Method not allowed' }, 405);
};

export const config = { path: '/api/likes' };
