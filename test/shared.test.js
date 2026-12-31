const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const shared = require('../shared');

test('private library, imports, limits, restart and backup recovery', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'library-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const pin = '38457291';
  async function start(dir, code=pin) {
    const app = express();
    app.use(express.json());
    const words = shared(app,{LIBRARY_PIN:code,RAILWAY_VOLUME_MOUNT_PATH:dir});
    app.get('/words',(req,res)=>res.json(words(req)));
    const server = app.listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    t.after(()=>server.close());
    const url = 'http://127.0.0.1:'+server.address().port;
    return (body,cookie='',route='/api/library') => fetch(url+route,{
      method:body?'POST':'GET',body:JSON.stringify(body),
      headers:{cookie,'Content-Type':'application/json','X-Library':'1'}
    });
  }
  const off = await start(undefined);
  assert.equal((await (await off()).json()).enabled,false);
  const call = await start(root);
  const add = (...words) => ({action:'add',words});
  assert.equal((await call(add('JINXY'))).status,401);
  assert.equal((await call({action:'unlock',code:'00000000'})).status,401);
  const login = await call({action:'unlock',code:pin});
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call(add('HELLO','bad'),cookie)).status,400);
  await Promise.all(['JINXY','BOOKS','JINXY'].map(w=>call(add(w),cookie)));
  const expected = ['BOOKS','JINXY'];
  const read = async (request,token) => (await request(undefined,token,'/words')).json();
  assert.deepEqual(await read(call,cookie),expected);
  assert.deepEqual(await read(call,''),[]);
  const names = Array.from({length:500},(_,i)=>'AAA'+String.fromCharCode(65+Math.floor(i/26),65+i%26));
  assert.equal((await call(add(...names),cookie)).status,409);
  assert.deepEqual(await read(call,cookie),expected);
  const copy = path.join(root,'copy');
  fs.mkdirSync(copy);
  fs.copyFileSync(path.join(root,'shared-words.sqlite'),path.join(copy,'shared-words.sqlite'));
  await call({action:'remove',words:['BOOKS']},cookie);
  const restarted = await start(root);
  assert.deepEqual(await read(restarted,cookie),['JINXY']);
  assert.equal((await (await restarted()).json()).copies,undefined);
  const copies = (await (await restarted(undefined,cookie)).json()).copies;
  assert.deepEqual(copies.map(row=>row.kind).sort(),['Before removal','Daily','Weekly']);
  assert.deepEqual(copies.find(row=>row.kind==='Before removal').words,expected);
  assert.deepEqual(await read(await start(copy),cookie),expected);
  assert.deepEqual(await read(await start(root,'28461235'),cookie),[]);
  for(let i=0;i<5;i++) assert.equal((await call({action:'unlock',code:'wrong'})).status,401);
  assert.equal((await call({action:'unlock',code:'wrong'})).status,429);
});
