/* Keeps the board on this site's own API. The page asks for "db" and "assets"; this answers both. */
{
  const data = { goals: {}, weeks: {}, days: {}, plan: {}, jamb: {}, settings: {} }, listeners = {};
  let open = false;
  const lock = on => { open = !on; document.body.classList.toggle('locked', on); document.body.classList.remove('checking'); if (on) document.getElementById('pass').focus({ preventScroll: true }) };
  const call = async (path, opt) => {
    let r;
    try { r = await fetch('/api/' + path, opt) } catch { throw { code: 'unavailable' } }
    if (r.status === 401 && path !== 'login') { lock(true); throw { code: 'locked' } }
    if (!r.ok) throw { code: r.status >= 500 ? 'unavailable' : 'invalid_argument', status: r.status };
    return r.json();
  };
  const emit = c => open && listeners[c]?.({ docs: Object.entries(data[c]).map(([id, v]) => ({ id, data: () => v })), metadata: { fromCache: false } });
  // Edits show at once and are sent one at a time. If one fails, the page goes back to what the server has.
  let writes = 0, pending = 0, queue = Promise.resolve();
  const load = async () => {
    const at = writes, d = await call('board');
    if (at !== writes || pending) return; // something was edited meanwhile; keep the newer copy
    for (const c in data) data[c] = d[c] || {};
    lock(false); Object.keys(data).forEach(emit);
  };
  const send = (path, opt) => {
    writes++; pending++;
    const job = queue.then(async () => {
      try { return await call(path, opt) } catch (e) {
        if (e.code !== 'unavailable') throw e;
        await new Promise(r => setTimeout(r, 1200));
        return call(path, opt);
      }
    });
    queue = job.catch(() => {}).then(() => { pending-- });
    job.catch(() => queue.then(() => pending || load()).catch(() => {}));
    return job;
  };
  const put = (c, id, v) => { data[c][id] = JSON.parse(JSON.stringify(v)); emit(c); return send(`board/${c}/${id}`, { method: 'PUT', body: JSON.stringify(v) }) };
  const doc = (c, id) => ({
    id, set: v => put(c, id, v), update: v => put(c, id, { ...data[c][id], ...v }),
    delete: () => { delete data[c][id]; emit(c); return send(`board/${c}/${id}`, { method: 'DELETE' }) },
  });
  const db = {
    doc: p => doc(...p.split('/')),
    collection: c => ({ doc: id => doc(c, id || crypto.randomUUID()), onSnapshot: f => { listeners[c] = f; emit(c) } }),
  };
  const assets = {
    upload: b => call('photos', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: b }),
    delete: id => call('photos/' + id, { method: 'DELETE' }),
  };
  window.claude = { use: async n => ({ db, assets })[n] || null };

  addEventListener('DOMContentLoaded', () => {
    const say = t => document.getElementById('lockmsg').textContent = t;
    const offline = () => document.body.classList.remove('checking') || say("The board can't be reached. Check your connection and try again.");
    load().catch(e => e.code !== 'locked' && offline());
    document.getElementById('lock').onsubmit = async e => {
      e.preventDefault(); say('Opening…');
      try {
        await call('login', { method: 'POST', body: JSON.stringify({ passcode: document.getElementById('pass').value }) });
        await load(); document.getElementById('pass').value = ''; say('');
      } catch (er) { er.status === 401 ? say("That passcode isn't right.") : er.status === 429 ? say('Too many tries. Wait a minute, then try again.') : offline() }
    };
    document.getElementById('out').onclick = async () => { try { await call('login', { method: 'DELETE' }); location.reload() } catch { offline() } };
    addEventListener('beforeunload', e => { if (pending) e.preventDefault() });
    // Pick up changes made on another device when you come back to the page.
    document.addEventListener('visibilitychange', () => { if (!document.hidden && open) load().catch(() => {}) });
  });
}
