const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const net = require('node:net');
const { resolve } = require('node:path');
const { test } = require('node:test');
const frontendDir = resolve(__dirname, '..');
const backendDir = resolve(process.env.PORTAL_BACKEND_DIR || resolve(frontendDir, '../washnah-backend'));
const { createClient } = require(resolve(backendDir, 'src/lib/db/createClient.cjs'));

function command(module, args, extra = {}) {
  const result = spawnSync(process.execPath, [require.resolve(module, { paths: [backendDir] }), ...args], {
    cwd: backendDir, env: { ...process.env, ...extra }, encoding: 'utf8', windowsHide: true,
  });
  assert.equal(result.status, 0, result.stderr);
}

async function startServer(t, cwd, readyPath, env) {
  const socket = net.createServer();
  await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const next = require.resolve('next/dist/bin/next', { paths: [cwd] });
  const child = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', String(port)],
    { cwd, env: { ...env, NODE_ENV: 'production' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  child.stdout.on('data', data => logs += data);
  child.stderr.on('data', data => logs += data);
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill();
      await exited;
    }
  });
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error('Production server exited: ' + logs.slice(-1200));
    if (await fetch(base + readyPath).then(r => r.status < 500).catch(() => false)) return base;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error('Production server timed out');
}

test('production portal permissions, initialization and concurrent saves', async t => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname), 'Use a local test database');
  const schema = 'washnah_qa_' + randomBytes(10).toString('hex');
  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.href;
  process.env.SESSION_SECRET = randomBytes(32).toString('hex');
  const db = createClient();
  await db.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
  t.after(async () => {
    try { await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE'); }
    finally { await db.$disconnect(); }
  });
  const backend = await startServer(t, backendDir, '/api/auth/me', process.env);
  const frontendEnv = { ...process.env, BACKEND_URL: backend };
  delete frontendEnv.DATABASE_URL;
  delete frontendEnv.SESSION_SECRET;
  const base = await startServer(t, frontendDir, '/login', frontendEnv);
  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 503);
  assert.deepEqual(await health.json(), { ok: false, database: 'unavailable' });
  command('prisma/build/index.js', ['migrate', 'deploy']);
  assert.equal((await fetch(base + '/api/health')).status, 200);

  const password = randomBytes(18).toString('hex');
  const admin = 'admin@qa.invalid';
  command(resolve(backendDir, 'prisma/create-admin.cjs'), [], { ADMIN_NAME:'QA', ADMIN_EMAIL:admin, ADMIN_PASSWORD:password });
  const send = (route, method, cookie, body) => fetch(base + route, {
    method, redirect:'manual', headers:{ 'Content-Type':'application/json', cookie:cookie || '' },
    body:body === undefined ? undefined : JSON.stringify(body),
  });
  async function check(route, method, status, cookie, body) {
    const response = await send(route, method, cookie, body);
    assert.equal(response.status, status, method + ' ' + route);
    return response.json();
  }
  async function login(email, landing = '/') {
    const response = await send('/api/auth/login','POST',null,{ username:email,password });
    assert.equal(response.status,200);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Secure/i);
    assert.equal((await response.json()).redirectTo, landing);
    return cookie.split(';')[0];
  }
  const adminCookie = await login(admin);
  await check('/api/auth/login','POST',400,null,{username:['bad'],password});
  await check('/api/users','POST',400,adminCookie,{name:'Bad email',email:'missing-at',password,department:'QA',role:'viewer'});
  await check('/api/users','POST',400,adminCookie,{name:'Bad role',email:'bad@qa.invalid',password,department:'QA',role:'owner'});
  const add = (role) => check('/api/users','POST',201,adminCookie,{ name:role,email:role+'@qa.invalid',password,department:'QA',role });
  const { user } = await add('finance');
  await add('viewer');
  await add('procurement');
  const finance = await login('finance@qa.invalid', '/accounts');
  const procurement = await login('procurement@qa.invalid', '/procurement');
  const viewer = await login('viewer@qa.invalid');
  for (const [cookie, home] of [[finance, '/accounts'], [procurement, '/procurement']]) {
    assert.equal(new URL((await send('/','GET',cookie)).headers.get('location'), base).pathname,home);
    assert.equal(new URL((await send('/users','GET',cookie)).headers.get('location'), base).pathname,home);
    assert.equal((await send('/accounts','GET',cookie)).status,200);
    assert.equal((await send('/procurement','GET',cookie)).status,200);
    await check('/api/users','GET',403,cookie);
  }
  const directWrite = await fetch(backend + '/api/accounts', {
    method: 'POST', headers: { cookie: viewer, 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(directWrite.status,403);
  assert.equal((await check('/api/accounts','GET',200,finance)).empty,true);
  assert.equal((await check('/api/procurement','GET',200,procurement)).empty,true);
  const importPath = '/api/admin/finance-import';
  const backup = {
    exportedAt: '2026-12-07', manifest: { totalDocuments: 4, counts: { accounts: 1, regsnap: 1, meta: 1, alertlog: 1 } },
    bankAccounts: [{ id: 'original', available: 100 }], registerSnapshot: [{ id: 'register-row', amount: 10 }],
    settings: { alerts: { lead: 7 } }, alertLog: [{ id: 'alert-1', liabId: 'original' }],
  };
  for (const cookie of [finance, procurement, viewer]) await check(importPath,'POST',403,cookie,backup);
  await check(importPath,'POST',401,null,backup);
  await check(importPath,'POST',400,adminCookie,{bankAccounts:[{id:'valid'},{name:'missing ID'}]});
  await check(importPath,'POST',400,adminCookie,{bankAccounts:[{id:'same'},{id:'same'}]});
  await check(importPath,'POST',400,adminCookie,{...backup, manifest:{totalDocuments:5}});
  await check(importPath,'POST',400,adminCookie,{users:[]});
  assert.equal(await db.accountsDocument.count(),0);
  assert.deepEqual(await check(importPath,'POST',200,adminCookie,backup),{added:4,skipped:0});
  backup.bankAccounts[0].available = 0;
  assert.deepEqual(await check(importPath,'POST',200,adminCookie,backup),{added:0,skipped:4});
  const imported = (await check('/api/accounts','GET',200,finance)).collections;
  assert.equal(imported.accounts.original.available,100);
  assert.equal(imported.alertlog['alert-1'].liabId,'original');
  assert.equal(imported.regsnap['register-row'].amount,10);
  assert.equal(imported.meta.alerts.lead,7);
  await check('/api/accounts','POST',400,finance,{action:'seedIfEmpty',collections:{}});
  const financeChange = {action:'set',collection:'invoices',docId:'test',data:{amount:25}};
  await check('/api/accounts','POST',400,finance,{...financeChange,collection:'unknown'});
  await check('/api/accounts','POST',400,finance,{...financeChange,data:[{amount:25}]});
  await check('/api/accounts','POST',403,procurement,financeChange);
  await check('/api/accounts','POST',200,finance,financeChange);
  await check('/api/accounts','POST',403,viewer,{});
  await check('/api/procurement','PUT',403,viewer,{});
  const readOnlySnapshot = await check('/api/procurement','GET',200,finance);
  await check('/api/procurement','PUT',403,finance,readOnlySnapshot);
  assert.equal((await check('/api/accounts','GET',200,procurement)).collections.invoices.test.amount,25);
  const userRoute = '/api/users/'+user.id;
  await check(userRoute,'PATCH',400,adminCookie,{active:'false'});
  assert.equal((await check('/api/auth/me','GET',200,finance)).user.role,'finance');
  await check(userRoute,'PATCH',200,adminCookie,{role:'procurement'});
  assert.equal((await check('/api/auth/me','GET',200,finance)).user.role,'procurement');
  await check('/api/procurement','GET',200,finance);
  await check('/api/accounts','GET',200,finance);
  await check('/api/accounts','POST',403,finance,financeChange);
  const redirected=await send('/','GET',finance);
  assert.equal(new URL(redirected.headers.get('location'), base).pathname,'/procurement');
  await check(userRoute,'PATCH',200,adminCookie,{active:false});
  await check('/api/auth/me','GET',401,finance);
  await check('/api/procurement','GET',401,finance);
  await check('/api/accounts','GET',401,finance);
  await check(userRoute,'DELETE',200,adminCookie);
  await check('/api/auth/me','GET',401,finance);
  const burst = await Promise.all(Array.from({length: 16}, (_, i) =>
    send(i % 2 ? '/api/accounts' : '/api/procurement', 'GET', viewer)));
  assert.ok(burst.every(response => response.status === 200));
  const path='/api/procurement';
  const initial=await check(path,'GET',200,procurement);
  const first={...initial,projects:[{id:'a',name:'First'}]};
  const second={...initial,projects:[{id:'b',name:'Second'}]};
  await check(path,'PUT',400,procurement,{...first,projects:[{name:'Missing ID'}]});
  await check(path,'PUT',400,procurement,{...first,projects:[...first.projects,...first.projects]});
  assert.equal((await check(path,'GET',200,procurement)).revision,initial.revision);
  const both=await Promise.all([send(path,'PUT',procurement,first),send(path,'PUT',adminCookie,second)]);
  assert.deepEqual(both.map(r=>r.status).sort(),[200,409]);
  const latest=await check(path,'GET',200,procurement);
  assert.equal(latest.revision,1);
  const loser=both[0].status===409?first:second;
  const {mergeChanges}=await import('../src/features/procurement/mergeChanges.mjs');
  const merged=mergeChanges(initial,loser,latest);
  assert.ok(merged);
  await check(path,'PUT',200,adminCookie,merged);
  const saved=await check(path,'GET',200,procurement);
  assert.deepEqual(saved.projects.map(p=>p.id).sort(),['a','b']);
  const edit=(name)=>({...saved,projects:saved.projects.map(p=>p.id==='a'?{...p,name}:p)});
  await check(path,'PUT',200,procurement,edit('Updated'));
  await check(path,'PUT',409,adminCookie,edit('Different'));
  assert.equal(mergeChanges(saved,edit('Different'),await check(path,'GET',200,adminCookie)),null);
  await check(path,'PUT',428,adminCookie,{projects:[],orders:[],shipments:[]});
  await check('/api/accounts','POST',200,adminCookie,{action:'delete',collection:'invoices',docId:'test'});
  await check('/api/users','GET',200,adminCookie);
  await check('/api/auth/logout','POST',200,viewer);
});
