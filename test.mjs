import assert from 'node:assert/strict';
const db = { h: {}, k: {} };
const calls = [];
process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test'; process.env.UPSTASH_REDIS_REST_TOKEN = 't';
process.env.WA_TOKEN = 'tok'; process.env.WA_PHONE_NUMBER_ID = '123'; process.env.OWNER_PASSWORD = 'secret';
globalThis.fetch = async (url, o) => {
  const body = JSON.parse(o.body);
  if (url === 'https://redis.test') {
    const [c, ...a] = body; let result = null;
    if (c === 'INCR') result = db.k[a[0]] = (db.k[a[0]] || 0) + 1;
    else if (c === 'DECR') result = db.k[a[0]] = (db.k[a[0]] || 0) - 1;
    else if (c === 'EXPIRE') result = 1;
    else if (c === 'MGET') result = a.map((k) => (db.k[k] == null ? null : String(db.k[k])));
    else if (c === 'HSET') { db.h[a[1]] = a[2]; result = 1; }
    else if (c === 'HGET') result = db.h[a[1]] ?? null;
    else if (c === 'HDEL') { delete db.h[a[1]]; result = 1; }
    else if (c === 'HGETALL') result = Object.entries(db.h).flat();
    return { ok: true, json: async () => ({ result }) };
  }
  calls.push({ url, body, auth: o.headers.Authorization });
  return { ok: true, text: async () => '', json: async () => ({}) };
};
const mk = () => { const r = { code: 0, body: null, headers: {}, setHeader(k, v) { r.headers[k] = v; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
const run = async (mod, req) => { const r = mk(); await (await import(mod)).default(req, r); return r; };
const { upcomingDates } = await import('./lib/slots.js');
const d = upcomingDates()[3].key;
const good = { service: 'ppf', date: d, time: '10:00', car: 'BMW 3 Series', name: 'Test', phone: '9876543210', notes: 'scratch on door', luxury: true };

let r = await run('./api/book.js', { method: 'POST', body: good });
assert.equal(r.code, 200); assert.ok(r.body.id);
assert.equal(calls.length, 1);
assert.equal(calls[0].url, 'https://graph.facebook.com/v21.0/123/messages');
assert.equal(calls[0].body.to, '917517202498');
assert.equal(calls[0].body.template.components[0].parameters.length, 7);
console.log('WhatsApp params:', calls[0].body.template.components[0].parameters.map((p) => p.text));
r = await run('./api/book.js', { method: 'POST', body: { ...good, name: 'B' } }); assert.equal(r.code, 200);
r = await run('./api/book.js', { method: 'POST', body: { ...good, name: 'C' } }); assert.equal(r.code, 409, 'third booking must be refused');
assert.equal(db.k['slot:' + d + '|10:00'], 2);
r = await run('./api/book.js', { method: 'POST', body: { ...good, phone: '123' } }); assert.equal(r.code, 400);
r = await run('./api/book.js', { method: 'POST', body: { ...good, time: '03:00' } }); assert.equal(r.code, 400);
r = await run('./api/book.js', { method: 'POST', body: { ...good, date: '2020-01-01' } }); assert.equal(r.code, 400);
r = await run('./api/book.js', { method: 'POST', body: { ...good, website: 'spam' } }); assert.equal(calls.length, 2, 'honeypot sends nothing');
r = await run('./api/book.js', { method: 'GET' }); assert.equal(r.code, 405);
r = await run('./api/slots.js', { method: 'GET' }); assert.equal(r.body.taken[d + '|10:00'], 2); assert.equal(r.body.settings.capacity, 2);
r = await run('./api/bookings.js', { method: 'GET', headers: {} }); assert.equal(r.code, 401);
r = await run('./api/bookings.js', { method: 'GET', headers: { 'x-owner-password': 'wrong' } }); assert.equal(r.code, 401);
r = await run('./api/bookings.js', { method: 'GET', headers: { 'x-owner-password': 'secret' } }); assert.equal(r.body.bookings.length, 2);
const id = r.body.bookings[0].id;
r = await run('./api/bookings.js', { method: 'POST', headers: { 'x-owner-password': 'secret' }, body: { id, action: 'cancel' } }); assert.equal(r.body.booking.status, 'cancelled');
assert.equal(db.k['slot:' + d + '|10:00'], 1, 'cancel frees a slot');
r = await run('./api/bookings.js', { method: 'POST', headers: { 'x-owner-password': 'secret' }, body: { id, action: 'reopen' } }); assert.equal(db.k['slot:' + d + '|10:00'], 2);
// WhatsApp failure keeps the booking
globalThis.fetch = ((orig) => async (u, o) => u.startsWith('https://graph') ? { ok: false, status: 401, text: async () => 'bad token' } : orig(u, o))(globalThis.fetch);
r = await run('./api/book.js', { method: 'POST', body: { ...good, time: '11:00' } }); assert.equal(r.code, 200); assert.equal(r.body.notified, false);
r = await run('./api/bookings.js', { method: 'GET', headers: { 'x-owner-password': 'secret' } });
assert.ok(r.body.bookings.some((b) => b.notifyFailed), 'failed alert flagged for owner');
console.log('ALL TESTS PASSED');
