const Database = require('better-sqlite3');
const { join } = require('node:path');
const { createHmac, timingSafeEqual } = require('node:crypto');

module.exports = function shared(app, env = process.env) {
  const pin = env.LIBRARY_PIN;
  const dir = env.RAILWAY_VOLUME_MOUNT_PATH;
  const route = '/api/library';
  if (!dir || !/^\d{8,16}$/.test(pin || '')) {
    app.get(route, (_, res) => res.set('Cache-Control','no-store').json({enabled:false}));
    return () => [];
  }
  const db = new Database(join(dir, 'shared-words.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS library(word TEXT PRIMARY KEY);
           CREATE TABLE IF NOT EXISTS secret(id INTEGER PRIMARY KEY, key BLOB);
           INSERT OR IGNORE INTO secret VALUES(1, randomblob(32));`);
  const secret = db.prepare('SELECT key FROM secret WHERE id=1').get().key;
  const sign = value => createHmac('sha256',secret).update(value).digest();
  const token = sign('device:' + pin).toString('hex');
  const cookie = '__Host-wwf';
  const unlocked = req => (req.headers.cookie || '').split(/;\s*/).includes(cookie+'='+token);
  const read = db.prepare('SELECT word FROM library ORDER BY word').pluck();
  const insert = db.prepare('INSERT OR IGNORE INTO library VALUES (?)');
  const remove = db.prepare('DELETE FROM library WHERE word=?');
  const full = new Error('Library full');
  const add = db.transaction(words => {
    for (const word of words) insert.run(word);
    if (read.all().length > 500) throw full;
  });
  const show = (req,res) => res.json({enabled:true, words:unlocked(req) ? read.all() : null});
  app.use(route, (_,res,next) => { res.set('Cache-Control','no-store'); next(); });
  app.get(route, show);
  const options = {httpOnly:true, secure:true, sameSite:'strict', path:'/'};
  // Single private library. Bound failed PIN attempts across all devices.
  let failures = 0, reset = 0;
  app.post(route, (req,res) => {
    if (!req.is('application/json') || req.get('X-Library') !== '1') return res.sendStatus(403);
    const {action, code, words} = req.body || {};
    if (action === 'lock') {
      res.clearCookie(cookie, options);
      return res.json({enabled:true,words:null});
    }
    if (action === 'unlock') {
      if (Date.now() >= reset) { failures = 0; reset = Date.now()+60000; }
      if (failures >= 5) return res.sendStatus(429);
      if (typeof code !== 'string' || !timingSafeEqual(sign(code),sign(pin))) {
        failures++;
        return res.sendStatus(401);
      }
      failures = 0;
      res.cookie(cookie,token,{...options,maxAge:90*86400000});
      return res.json({enabled:true, words:read.all()});
    }
    if (!unlocked(req)) return res.sendStatus(401);
    if (!Array.isArray(words) || !words.length || words.length > 500 ||
        !words.every(w => typeof w === 'string' && /^[A-Z]{5}$/.test(w))) return res.sendStatus(400);
    if (action === 'remove' && words.length === 1) remove.run(words[0]);
    else if (action === 'add') {
      try { add(words); } catch (err) {
        if (err === full) return res.sendStatus(409);
        throw err;
      }
    } else return res.sendStatus(400);
    show(req,res);
  });
  return req => unlocked(req) ? read.all() : [];
};
