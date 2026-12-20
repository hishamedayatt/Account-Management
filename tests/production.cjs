const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const net = require('node:net');
const { resolve } = require('node:path');
const { test } = require('node:test');
const sqlInjectionRegressions = require('./sql-injection-regressions.cjs');
const frontendDir = resolve(__dirname, '..');
const backendDir = resolve(process.env.PORTAL_BACKEND_DIR || resolve(frontendDir, '../washnah-backend'));
const { createClient } = require(resolve(backendDir, 'src/lib/db/createClient.cjs'));

async function changeTestSchema(db, schema, create) {
  assert.match(schema, /^washnah_qa_[0-9a-f]{20}$/);
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('washnah.qa_schema', ${schema}, true)`;
    if (create) {
      await tx.$executeRaw`DO $$ BEGIN
        EXECUTE format('CREATE SCHEMA %I', current_setting('washnah.qa_schema'));
      END $$`;
    } else {
      await tx.$executeRaw`DO $$ BEGIN
        EXECUTE format('DROP SCHEMA %I CASCADE', current_setting('washnah.qa_schema'));
      END $$`;
    }
  });
}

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
  await changeTestSchema(db, schema, true);
  t.after(async () => {
    try { await changeTestSchema(db, schema, false); }
    finally { await db.$disconnect(); }
  });
  const backend = await startServer(t, backendDir, '/api/auth/me', process.env);
  const frontendEnv = { ...process.env, BACKEND_URL: backend };
  delete frontendEnv.DATABASE_URL;
  delete frontendEnv.MIGRATION_DATABASE_URL;
  delete frontendEnv.SESSION_SECRET;
  const base = await startServer(t, frontendDir, '/login', frontendEnv);
  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 503);
  assert.deepEqual(await health.json(), { ok: false, database: 'unavailable' });
  command('prisma/build/index.js', ['migrate', 'deploy'], { MIGRATION_DATABASE_URL: url.href });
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
  await t.test('Super Admin status is locked for the current and other administrators', async () => {
    const { user: other } = await add('superuser');
    const { users } = await check('/api/users','GET',200,adminCookie);
    const self = users.find(u => u.email === admin);
    await check('/api/users/'+self.id,'PATCH',403,adminCookie,{active:false});
    await check('/api/users/'+other.id,'PATCH',403,adminCookie,{active:false});
    await check('/api/users/'+other.id,'PATCH',403,adminCookie,{role:'viewer',active:false});
    const { user: unchanged } = await check('/api/users/'+other.id,'PATCH',200,adminCookie,{name:'Second Admin'});
    assert.equal(unchanged.active, true);
    assert.equal(unchanged.role, 'superuser');
  });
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
    bankAccounts: [{ id: 'original', bank: 'Bank', name: 'Current', available: '١٠٠' }], registerSnapshot: [{ id: 'register-row', beneficiary: 'Client', bank: 'Bank', amount: 10 }],
    settings: { alerts: { to: 'qa@example.test', lead: 7 } }, alertLog: [{ id: 'alert-1', liabId: 'original' }],
  };
  for (const cookie of [finance, procurement, viewer]) await check(importPath,'POST',403,cookie,backup);
  await check(importPath,'POST',401,null,backup);
  await check(importPath,'POST',400,adminCookie,{bankAccounts:[{id:'valid',name:'A',bank:'B'},{name:'missing ID'}]});
  await check(importPath,'POST',400,adminCookie,{bankAccounts:[{id:'same',name:'A',bank:'B'},{id:'same',name:'A',bank:'B'}]});
  await check(importPath,'POST',400,adminCookie,{...backup, manifest:{totalDocuments:5}});
  await check(importPath,'POST',400,adminCookie,{users:[]});
  await check(importPath,'POST',400,adminCookie,{invoices:[
    {id:'valid',project:'A',amount:10}, {id:'invalid',project:'B',amount:-1},
  ]});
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
  const financeChange = {action:'set',collection:'invoices',docId:'test',data:{project:'Test',amount:25}};
  const beforeSave = await send('/api/accounts','GET',finance);
  const financeTag = beforeSave.headers.get('etag');
  assert.ok(financeTag);
  await beforeSave.json();
  const conditionalFinance = cookie => fetch(base+'/api/accounts', {
    headers: { ...(cookie ? {cookie} : {}), 'If-None-Match':financeTag },
  });
  const cached = await conditionalFinance(finance);
  assert.equal(cached.status,304);
  assert.equal(cached.headers.get('etag'),financeTag);
  assert.equal(await cached.text(),'');
  assert.equal((await conditionalFinance(null)).status,401);
  await check('/api/accounts','POST',400,finance,{...financeChange,collection:'unknown'});
  await check('/api/accounts','POST',400,finance,{...financeChange,data:[{amount:25}]});
  for (const [collection, docId, data] of [
    ['invoices','test',{amount:25}],
    ['invoices','test',{project:'A',amount:'12abc'}],
    ['accounts','test',{bank:'B',name:'A',hold:-1}],
    ['liabilities','test',{bank:'B',beneficiary:'A',amount:1,issueDate:'2026-01-02',dueDate:'2026-01-01'}],
    ['guarantees','test',{bank:'B',beneficiary:'A',amount:1,dept:'env',marginPct:101}],
    ['projects','test',{name:'P',totalValue:1,startDate:'2026-01-02',endDate:'2026-01-01'}],
    ['tenders','test',{name:'T',owner:'O',bond:-1}],
    ['meta','register',{caps:{Bank:-1}}],
    ['meta','register',{caps:{SNB:1,'Saudi National Bank (SNB)':2}}],
    ['invoices','test',{project:'P',amount:'١٢٬٣٤'}],
    ['meta','alerts',{to:'bad',lead:91}],
    ['meta','followup',{contacts:{client:{cc:'bad'}}}],
  ]) {
    await check('/api/accounts','POST',400,finance,{action:'set',collection,docId,data});
  }
  assert.equal((await conditionalFinance(finance)).status, 304);
  await check('/api/accounts','POST',403,procurement,financeChange);
  await check('/api/accounts','POST',200,finance,{...financeChange,data:{project:'Test',amount:'٢٥٫٠٠',claimNo:'٠٠١٢'}});
  const afterSave = await conditionalFinance(procurement);
  assert.equal(afterSave.status,200);
  assert.notEqual(afterSave.headers.get('etag'),financeTag);
  assert.deepEqual((await afterSave.json()).collections.invoices.test,{project:'Test',amount:25,claimNo:'٠٠١٢'});
  await check('/api/accounts','POST',403,viewer,{});
  await t.test('all Finance collections support save, read, update and delete', async () => {
    const collections = ['accounts', 'liabilities', 'guarantees', 'invoices', 'projects', 'tenders', 'regsnap', 'alertlog', 'meta'];
    const docId = 'qa-finance-roundtrip';
    const fields = {
      accounts: { name:'Current', bank:'B' },
      liabilities: { bank:'B', beneficiary:'Owner', dueDate:'2027-01-01' },
      guarantees: { bank:'B', beneficiary:'Owner', dept:'env' },
      invoices: { project:'P' }, projects: { name:'P', totalValue:1000 },
      tenders: { name:'T', owner:'O' }, regsnap: { bank:'B', beneficiary:'Owner' },
      alertlog: { liabId:'L' }, meta: {},
    };
    for (const amount of [120, 135]) {
      for (const collection of collections) {
        await check('/api/accounts', 'POST', 200, finance, {
          action: 'set', collection, docId, data: { id: docId, amount, ...fields[collection] },
        });
      }
      const snapshot = (await check('/api/accounts', 'GET', 200, procurement)).collections;
      for (const collection of collections) assert.deepEqual(snapshot[collection][docId], { id: docId, amount, ...fields[collection] });
    }
    for (const collection of collections) {
      await check('/api/accounts', 'POST', 200, finance, { action: 'delete', collection, docId });
    }
    const afterDelete = (await check('/api/accounts', 'GET', 200, viewer)).collections;
    for (const collection of collections) assert.equal(afterDelete[collection]?.[docId], undefined);
    assert.equal(afterDelete.accounts.original.available, 100);
  });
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
  await check(userRoute,'PATCH',200,adminCookie,{procurementProjectIds:['assigned-project']});
  const disabled = await check(userRoute,'PATCH',200,adminCookie,{active:false});
  assert.deepEqual(disabled.user.procurementProjectIds, ['assigned-project']);
  await check('/api/auth/me','GET',401,finance);
  await check('/api/procurement','GET',401,finance);
  await check('/api/accounts','GET',401,finance);
  await check(userRoute,'DELETE',200,adminCookie);
  await check('/api/auth/me','GET',401,finance);
  const burst = await Promise.all(Array.from({length: 16}, (_, i) =>
    send(i % 2 ? '/api/accounts' : '/api/procurement', 'GET', viewer)));
  assert.ok(burst.every(response => response.status === 200));
  const path='/api/procurement';
  await check(path,'GET',401,null);
  await check(path,'PUT',401,null,{});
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
  const procurementImport = '/api/admin/procurement-import';
  const procurementBackup = {
    projects:[{id:'import-project',name:'Import Project'}],
    purchaseOrders:[{id:'import-order',projectId:'import-project',poNumber:'PO-100',totalValue:1000,p1Amount:250}],
    shipments:[{id:'import-shipment',projectId:'import-project',poId:'import-order',shipmentNo:'S-100'}],
    settings:{fx:{SAR:1,USD:3.8}},
  };
  await check(procurementImport,'POST',401,null,procurementBackup);
  await check(procurementImport,'POST',403,procurement,procurementBackup);
  await check(procurementImport,'POST',403,viewer,procurementBackup);
  await check(procurementImport,'POST',400,adminCookie,{...procurementBackup,settings:{fx:{USD:-1}}});
  await check(procurementImport,'POST',400,adminCookie,{...procurementBackup,purchaseOrders:[{id:'bad-order'}]});
  const beforeImport = await check(path,'GET',200,viewer);
  const [importedProc, racingSave] = await Promise.all([
    send(procurementImport,'POST',adminCookie,procurementBackup),
    send(path,'PUT',procurement,beforeImport),
  ]);
  assert.equal(importedProc.status,200);
  assert.equal((await importedProc.json()).added,3);
  assert.ok([200,409].includes(racingSave.status));
  const loadedProc = await check(path,'GET',200,viewer);
  assert.equal(loadedProc.revision,beforeImport.revision + (racingSave.status===200 ? 2 : 1));
  assert.equal(loadedProc.projects.find(({id})=>id==='import-project').name,'Import Project');
  assert.equal(loadedProc.orders.find(({id})=>id==='import-order').p1Amount,250);
  assert.equal(loadedProc.shipments.find(({id})=>id==='import-shipment').poId,'import-order');
  assert.equal(loadedProc.rates.USD,3.8);
  assert.deepEqual((await check(procurementImport,'POST',200,adminCookie,procurementBackup)).skipped,3);
  await t.test('Procurement saves new and edited shipments with purchase order links', async () => {
    const snapshot = await check(path, 'GET', 200, procurement);
    const newShipment = { id: 'qa-shipment', projectId: 'import-project', poId: 'import-order', shipmentNo: 'S-200', siteStatus: 'In Transit' };
    const updatedShipments = snapshot.shipments.map(shipment => ({ ...shipment, siteStatus: 'Delivered' }));
    await check(path, 'PUT', 200, procurement, { ...snapshot, shipments: [...updatedShipments, newShipment] });
    const saved = await check(path, 'GET', 200, viewer);
    assert.equal(saved.revision, snapshot.revision + 1);
    assert.deepEqual(saved.projects, snapshot.projects);
    assert.deepEqual(saved.orders, snapshot.orders);
    assert.equal(saved.shipments.find(shipment => shipment.id === 'import-shipment').siteStatus, 'Delivered');
    const { poNumber, ...created } = saved.shipments.find(shipment => shipment.id === newShipment.id);
    assert.equal(poNumber, '');
    assert.deepEqual(created, newShipment);
  });
  const beforeEdits = await check(path,'GET',200,procurement);
  await check(path,'PUT',200,procurement,{
    ...beforeEdits,
    orders:beforeEdits.orders.map(order=>({...order,p1Paid:'Paid'})),
    shipments:[],
    rates:{SAR:1,USD:3.75},
  });
  const afterEdits = await check(path,'GET',200,viewer);
  assert.equal(afterEdits.orders.find(({id})=>id==='import-order').p1Paid,'Paid');
  assert.equal(afterEdits.shipments.length,0);
  assert.equal(afterEdits.rates.USD,3.75);
  await check('/api/accounts','POST',200,adminCookie,{action:'delete',collection:'invoices',docId:'test'});
  await check('/api/users','GET',200,adminCookie);
  await check('/api/auth/logout','POST',200,viewer);
  await sqlInjectionRegressions(t, { base, backend, db, schema, check, send, adminCookie, procurement, viewer, password });
});
