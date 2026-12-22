// Shared helpers for the wedding page's guest features (wishes and hearts).
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';

export const store = () => getStore({ name: 'wedding', consistency: 'strong' });

export const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

// Every key under a prefix, following pagination.
export async function allKeys(s, prefix) {
  const keys = [];
  for await (const page of s.list({ prefix, paginate: true })) page.blobs.forEach(b => keys.push(b.key));
  return keys;
}

// Short shared cache at Netlify's edge so busy moments don't run the function for every visitor.
export const cached = (body, seconds) => new Response(JSON.stringify(body), {
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=0, must-revalidate',
    'netlify-cdn-cache-control': `public, s-maxage=${seconds}, stale-while-revalidate=30`
  }
});

const ipKey = ip => createHash('sha256').update('fe-' + (ip || 'unknown')).digest('hex').slice(0, 24);

// true if this visitor acted on `bucket` within the last `ms`; records the attempt otherwise
export async function tooSoon(s, bucket, ip, ms) {
  const key = `rl/${bucket}/${ipKey(ip)}`;
  const last = await s.get(key, { type: 'json' });
  const now = Date.now();
  if (last && now - last.at < ms) return true;
  await s.setJSON(key, { at: now });
  return false;
}

export function isAdmin(req) {
  const want = process.env.ADMIN_KEY || '';
  const got = req.headers.get('x-admin-key') || '';
  if (!want || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
