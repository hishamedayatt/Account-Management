const assert = require('node:assert/strict');

const literal = "O'Brien's Riyadh site (A&B); phase 2";
const unsupportedShape = { label: literal };

module.exports = async function sqlInjectionRegressions(t, env) {
  const { backend, db, schema, check, send, adminCookie, procurement, viewer, password } = env;
  const newUser = { email: 'security-qa@audit.invalid', name: literal, department: 'Finance', role: 'finance', password };
  const finance = '/api/accounts';
  const procurementApi = '/api/procurement';
  let account;

  await t.test('login and session reject invalid credentials and shapes', async () => {
    for (const [username, status] of [[unsupportedShape, 400], [literal, 401]]) {
      const response = await send('/api/auth/login', 'POST', null, { username, password });
      assert.equal(response.status, status);
      assert.equal(response.headers.get('set-cookie'), null);
    }
    const invalid = 'washnah_session=invalid-session';
    for (const route of ['/api/auth/me', finance, procurementApi]) await check(route, 'GET', 401, invalid);
    const logout = await send('/api/auth/logout', 'POST', viewer, unsupportedShape);
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /Max-Age=0/i);
    assert.equal((await check('/api/health?label=' + encodeURIComponent(literal), 'GET', 200)).database, 'connected');
  });

  await t.test('user routes enforce roles, body types, and exact identifiers', async () => {
    await check('/api/users', 'GET', 403, viewer);
    await check('/api/users', 'POST', 403, procurement, newUser);
    await check('/api/users', 'POST', 400, adminCookie, { ...newUser, role: unsupportedShape });
    ({ user: account } = await check('/api/users', 'POST', 201, adminCookie, newUser));
    assert.equal(account.name, literal);
    assert.equal(Object.hasOwn(account, 'passwordHash'), false);
    assert.deepEqual(await check('/api/users', 'POST', 409, adminCookie, newUser), { error: 'A user with this email already exists.' });
    const list = await check('/api/users?name=' + encodeURIComponent(literal), 'GET', 200, adminCookie);
    assert.equal(list.users.find(row => row.id === account.id).name, literal);
    assert.ok(list.users.every(row => !Object.hasOwn(row, 'passwordHash')));
    const validPath = '/api/users/' + account.id;
    const malformedPath = '/api/users/' + encodeURIComponent(account.id + ' test');
    for (const method of ['PATCH', 'DELETE']) {
      const body = method === 'PATCH' ? { name: 'Another name' } : undefined;
      await check(validPath, method, 403, viewer, body);
      await check(malformedPath, method, 400, adminCookie, body);
      const direct = await fetch(backend + malformedPath, {
        method,
        headers: { cookie: adminCookie, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      assert.equal(direct.status, 400);
      assert.deepEqual(await direct.json(), { error: 'Invalid user ID.' });
      await check('/api/users/missing-qa-record', method, 404, adminCookie, body);
    }
    await check(validPath, 'PATCH', 400, adminCookie, { active: 'false' });
    const saved = await db.user.findUniqueOrThrow({ where: { id: account.id }, select: { name: true, active: true } });
    assert.deepEqual(saved, { name: literal, active: true });
  });

  await t.test('Finance uses exact collection and document IDs', async () => {
    const docId = "finance-QA-Riyadh's";
    const record = { action: 'set', collection: 'invoices', docId, data: { project: literal, amount: 125.5 } };
    await check(finance, 'GET', 401);
    await check(finance, 'POST', 403, procurement, record);
    await check(finance, 'POST', 400, adminCookie, { ...record, docId: unsupportedShape });
    await check(finance, 'POST', 400, adminCookie, { ...record, collection: literal });
    await check(finance, 'POST', 400, adminCookie, { ...record, data: [record.data] });
    await check(finance, 'POST', 200, adminCookie, record);
    const read = await check(finance + '?docId=' + encodeURIComponent(docId), 'GET', 200, viewer);
    assert.deepEqual(read.collections.invoices[docId], record.data);
    await check(finance, 'POST', 403, viewer, { action: 'delete', collection: 'invoices', docId });
    assert.deepEqual((await check(finance, 'GET', 200, viewer)).collections.invoices[docId], record.data);
  });

  await t.test('Procurement and Admin imports preserve valid identifiers and literal text', async () => {
    const bank = { id: "audit-bank-qa's", name: literal, bank: "Test", available: 42 };
    const project = { id: "audit-procurement-qa's", name: literal };
    const imports = [
      ['/api/admin/finance-import', { bankAccounts: [bank] }, { bankAccounts: [{ id: unsupportedShape }] }],
      ['/api/admin/procurement-import', { projects: [project] }, { projects: [{ ...project, id: unsupportedShape }] }],
    ];
    for (const [route, backup, malformed] of imports) {
      await check(route, 'POST', 401, null, backup);
      await check(route, 'POST', 403, procurement, backup);
      await check(route, 'POST', 400, adminCookie, malformed);
      assert.equal((await check(route, 'POST', 200, adminCookie, backup)).added, 1);
    }
    const imported = await check(finance, 'GET', 200, viewer);
    assert.equal(imported.collections.accounts[bank.id].name, literal);
    const snapshot = await check(procurementApi + '?projectId=' + encodeURIComponent(literal), 'GET', 200, viewer);
    assert.equal(snapshot.projects.find(row => row.id === project.id).name, literal);
    await check(procurementApi, 'PUT', 403, viewer, snapshot);
    await check(procurementApi, 'PUT', 400, procurement, { ...snapshot, orders: [{ id: unsupportedShape }] });
    assert.deepEqual(await check(procurementApi, 'GET', 200, viewer), snapshot);
    const order = { id: "audit-purchase-qa's", projectId: project.id, poNumber: 'QA-200', supplierName: literal };
    await check(procurementApi, 'PUT', 200, procurement, { ...snapshot, orders: [...snapshot.orders, order] });
    const saved = await check(procurementApi, 'GET', 200, viewer);
    assert.equal(saved.orders.find(row => row.id === order.id).supplierName, literal);
  });

  await t.test('Admin responses redact real PostgreSQL constraint errors', async () => {
    assert.match(schema, /^washnah_qa_[0-9a-f]{20}$/);
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT set_config('search_path', ${'"' + schema + '"'}::text, true)`;
      await tx.$executeRaw`ALTER TABLE "User" ADD CONSTRAINT "qa_name_boundary" CHECK ("name" <> 'Reserved QA name')`;
      await tx.$executeRaw`CREATE TABLE "QaUserReference" ("userId" text NOT NULL REFERENCES "User" ("id"))`;
      await tx.$executeRaw`INSERT INTO "QaUserReference" ("userId") VALUES (${account.id})`;
    });
    const route = '/api/users/' + account.id;
    const rejected = { ...newUser, email: 'constraint-qa@audit.invalid', name: 'Reserved QA name' };
    assert.deepEqual(await check('/api/users', 'POST', 500, adminCookie, rejected), { error: 'Failed to create user' });
    assert.deepEqual(await check(route, 'PATCH', 500, adminCookie, { name: rejected.name }), { error: 'Failed to update user' });
    assert.deepEqual(await check(route, 'DELETE', 500, adminCookie), { error: 'Failed to delete user' });
    assert.equal((await db.user.findUniqueOrThrow({ where: { id: account.id } })).name, literal);
    assert.equal(await db.user.count({ where: { email: rejected.email } }), 0);
  });
};
