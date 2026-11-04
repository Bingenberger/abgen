// Executed only by the standalone acceptance runner with synthetic fixture input.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { exampleDocument, readCollaborativeDocument } from '/app/packages/model/dist/index.js';
const require = createRequire('/app/apps/server/package.json');
const { Pool } = require('pg');
const Y = require('yjs');
const WebSocket = createRequire(require.resolve('@fastify/websocket'))('ws');
const pool = new Pool({
  connectionString: readFileSync('/run/secrets/database_url', 'utf8'),
  max: 2,
});
const origin = fixture.origin;
let cookie = '';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function check(value, label) {
  assert.ok(value, label);
  console.log('PASS ' + label);
}
async function request(path, method = 'GET', body, auth = true, extra = {}) {
  return fetch('http://app:3000' + path, {
    method,
    headers: {
      origin,
      'X-Abgen-Request': '1',
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(auth && cookie ? { cookie } : {}),
      ...extra,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
async function login() {
  const response = await request(
    '/api/auth/login',
    'POST',
    { email: fixture.email, password: fixture.password },
    false,
  );
  assert.equal(response.status, 200, 'personal login');
  cookie = response.headers.get('set-cookie').split(';')[0];
}
async function load(id) {
  const response = await request('/api/documents/' + id);
  assert.equal(response.status, 200);
  return (await response.json()).document;
}
async function socket(id, { originOverride = origin, cookieOverride = cookie } = {}) {
  const ws = new WebSocket('ws://app:3000/api/collab/' + id, {
    headers: { Origin: originOverride, ...(cookieOverride ? { Cookie: cookieOverride } : {}) },
  });
  ws.on('error', () => {});
  const doc = new Y.Doc();
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('initial collaboration timeout')), 8000);
    ws.on('message', (raw) => {
      if (raw[0] === 1) {
        Y.applyUpdate(doc, raw.subarray(1));
        clearTimeout(timer);
        resolve();
      }
    });
    ws.once('close', () => {
      clearTimeout(timer);
      reject(new Error('collaboration closed before handshake'));
    });
  });
  await ready;
  return { ws, doc };
}
function update(client, title) {
  const vector = Y.encodeStateVector(client.doc);
  const raw = JSON.parse(client.doc.getMap('meta').get('document'));
  raw.meta.title = title;
  client.doc.getMap('meta').set('document', JSON.stringify(raw));
  const payload = Y.encodeStateAsUpdate(client.doc, vector);
  client.ws.send(Buffer.concat([Buffer.from([1]), Buffer.from(payload)]));
}
async function until(test, label) {
  for (let i = 0; i < 100; i++) {
    if (await test()) return;
    await sleep(50);
  }
  throw new Error(label);
}
async function denySocket(id, headers, label) {
  const ws = new WebSocket('ws://app:3000/api/collab/' + id, { headers });
  let sawData = false;
  ws.on('message', () => {
    sawData = true;
  });
  ws.on('error', () => {});
  await Promise.race([
    new Promise((resolve) => ws.once('close', resolve)),
    sleep(3000).then(() => {
      ws.terminate();
      throw new Error(label + ' timeout');
    }),
  ]);
  check(!sawData, label);
}
try {
  await login();
  if (fixture.phase === 'contracts') {
    check(
      (
        await request(
          '/api/auth/register',
          'POST',
          {
            email: 'forbidden@example.invalid',
            password: fixture.password,
            displayName: 'Forbidden',
          },
          false,
        )
      ).status === 403,
      'registration remains explicitly closed',
    );
    check(
      (await request('/api/auth/logout', 'POST', {}, true, { origin: 'https://foreign.invalid' }))
        .status === 403,
      'foreign write origin denied',
    );
    check(
      (await fetch('http://app:3000/api/auth/logout', { method: 'POST', headers: { cookie } }))
        .status === 403,
      'mutation without request header denied',
    );
    check(
      (await request('/api/documents', 'GET', undefined, false)).status === 401,
      'anonymous document list denied',
    );
    const created = await request('/api/documents', 'POST', { document: exampleDocument() });
    assert.equal(created.status, 201, 'create native worksheet');
    const { id } = await created.json();
    const first = await socket(id),
      second = await socket(id);
    check(
      readCollaborativeDocument(first.doc).pages.length > 0,
      'server seeds native document on initial join',
    );
    await denySocket(id, { Origin: origin }, 'anonymous collaboration denied');
    await denySocket(
      id,
      { Origin: 'https://foreign.invalid', Cookie: cookie },
      'foreign collaboration origin denied',
    );
    const durable = 'Synthetic collaboration durable';
    let broadcastAfterCommit = false;
    const received = new Promise((resolve) =>
      second.ws.once('message', async (raw) => {
        if (raw[0] !== 1) return;
        const row = await pool.query('SELECT snapshot FROM collab_state WHERE document_id=$1', [
          id,
        ]);
        const persisted = new Y.Doc();
        Y.applyUpdate(persisted, row.rows[0].snapshot);
        broadcastAfterCommit = readCollaborativeDocument(persisted).meta.title === durable;
        persisted.destroy();
        resolve();
      }),
    );
    update(first, durable);
    await Promise.race([
      received,
      sleep(8000).then(() => {
        throw new Error('durable broadcast timeout');
      }),
    ]);
    check(broadcastAfterCommit, 'peer update follows durable PostgreSQL commit');
    await until(async () => (await load(id)).meta.title === durable, 'hydrated document timeout');
    check(true, 'HTTP document includes latest committed collaborative state');
    const row = await pool.query(
      'SELECT count(*)::int AS count FROM collab_state WHERE document_id=$1',
      [id],
    );
    check(row.rows[0].count === 1, 'durable Yjs snapshot retained');
    first.ws.close();
    second.ws.close();
    await sleep(200);
    check((await load(id)).meta.title === durable, 'last peer departure preserves document');
    const saved = await load(id);
    saved.meta.title = 'Synthetic explicit replacement';
    assert.equal((await request('/api/documents/' + id, 'PUT', { document: saved })).status, 200);
    check(
      (
        await pool.query('SELECT count(*)::int AS count FROM collab_state WHERE document_id=$1', [
          id,
        ])
      ).rows[0].count === 0,
      'explicit save outside room supersedes old snapshot',
    );
    const third = await socket(id),
      fourth = await socket(id);
    update(third, 'Synthetic restart durable');
    await until(
      async () => (await load(id)).meta.title === 'Synthetic restart durable',
      'second persistence timeout',
    );
    third.ws.close();
    fourth.ws.close();
    await sleep(200);
    const shared = await request('/api/documents/' + id + '/shares', 'POST', {});
    assert.equal(shared.status, 201);
    const share = await shared.json();
    check(
      (
        await request(
          '/api/documents/' + id + '?token=' + encodeURIComponent(share.token),
          'GET',
          undefined,
          false,
        )
      ).status === 200,
      'private native share grants anonymous read',
    );
    check(
      (await request('/api/documents/' + id + '?token=invalid', 'GET', undefined, false)).status ===
        404,
      'invalid share denied',
    );
    const pdf = await request('/api/documents/' + id + '/pdf', 'POST', {});
    assert.equal(pdf.status, 200, 'real PDF render');
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    check(
      Buffer.from(bytes).subarray(0, 5).toString() === '%PDF-' && bytes.length > 1000,
      'rootless Chromium renders native worksheet PDF',
    );
    const concurrent = await Promise.all([
      request('/api/documents/' + id + '/pdf', 'POST', {}),
      request('/api/documents/' + id + '/pdf', 'POST', {}),
    ]);
    check(
      concurrent
        .map((r) => r.status)
        .sort()
        .join(',') === '200,429',
      'one PDF slot rejects concurrent work without queue',
    );
    await Promise.all(concurrent.map((r) => r.arrayBuffer()));
    check(
      (await request('/api/health/ready')).status === 200,
      'API remains ready after PDF concurrency',
    );
    await until(
      async () =>
        (await pool.query("SELECT count(*)::int AS count FROM shares WHERE kind='render'")).rows[0]
          .count === 0,
      'render capability cleanup',
    );
    check(true, 'temporary render capabilities removed after PDF jobs');
    const play = await request('/api/documents/' + id + '/play-code', 'POST', {
      collectResults: true,
    });
    assert.equal(play.status, 201);
    const { code } = await play.json();
    check(
      (await request('/api/play/' + code, 'GET', undefined, false)).status === 200,
      'native child play code needs no account',
    );
    check(
      (
        await request(
          '/api/play/' + code + '/submission',
          'POST',
          { pseudonymId: 'synthetic-child', answers: {}, attempts: {} },
          false,
        )
      ).status === 201,
      'native pseudonymous child submission retained',
    );
    check(
      (await request('/api/documents/' + id + '/submissions', 'GET', undefined, false)).status ===
        401,
      'anonymous child access does not grant teacher results',
    );
    const image =
      '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="blue"/></svg>';
    const form = new FormData();
    form.set('name', 'Synthetic fixture');
    form.set('license.spdx', 'CC0-1.0');
    form.set('file', new Blob([image], { type: 'image/svg+xml' }), 'synthetic.svg');
    const upload = await fetch('http://app:3000/api/assets', {
      method: 'POST',
      headers: { cookie, origin, 'X-Abgen-Request': '1' },
      body: form,
    });
    check(
      upload.status === 201 || upload.status === 200,
      'native licensed asset upload persists bytes',
    );
    const { rows: files } = await pool.query('SELECT hash FROM assets');
    check(files.length > 0, 'asset metadata stored for restore');
    const failed = await socket(id),
      observer = await socket(id);
    let broadcast = false;
    observer.ws.on('message', (raw) => {
      if (raw[0] === 1) broadcast = true;
    });
    await pool.query(
      "CREATE FUNCTION contract_reject_collab() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Synthetic storage failure'; END $$",
    );
    await pool.query(
      'CREATE TRIGGER contract_reject_collab BEFORE INSERT OR UPDATE ON collab_state FOR EACH ROW EXECUTE FUNCTION contract_reject_collab()',
    );
    try {
      const closed = new Promise((resolve) => failed.ws.once('close', resolve));
      update(failed, 'Synthetic must not commit');
      await Promise.race([
        closed,
        sleep(8000).then(() => {
          throw new Error('failed write timeout');
        }),
      ]);
      check(
        !broadcast && (await load(id)).meta.title === 'Synthetic restart durable',
        'failed durable write closes sender without broadcast or data change',
      );
    } finally {
      await pool.query('DROP TRIGGER contract_reject_collab ON collab_state');
      await pool.query('DROP FUNCTION contract_reject_collab()');
      failed.ws.close();
      observer.ws.close();
    }
    await sleep(200);
    const malformed = await socket(id);
    const closed = new Promise((resolve) => malformed.ws.once('close', resolve));
    const vector = Y.encodeStateVector(malformed.doc);
    malformed.doc.getMap('meta').set('document', 'malformed');
    const invalid = Y.encodeStateAsUpdate(malformed.doc, vector);
    malformed.ws.send(Buffer.concat([Buffer.from([1]), Buffer.from(invalid)]));
    await Promise.race([
      closed,
      sleep(8000).then(() => {
        throw new Error('malformed update timeout');
      }),
    ]);
    check(
      (await load(id)).meta.title === 'Synthetic restart durable',
      'malformed collaborative body does not overwrite durable document',
    );
    const adminCookie = cookie;
    const teacherEmail = 'synthetic-' + require('node:crypto').randomUUID() + '@example.invalid';
    const teacherResponse = await request('/api/users', 'POST', {
      email: teacherEmail,
      displayName: 'Synthetic Teacher',
      password: fixture.password,
      role: 'teacher',
    });
    assert.equal(teacherResponse.status, 201);
    const teacher = (await teacherResponse.json()).user;
    const teacherLogin = await request(
      '/api/auth/login',
      'POST',
      { email: teacherEmail, password: fixture.password },
      false,
    );
    assert.equal(teacherLogin.status, 200);
    const teacherCookie = teacherLogin.headers.get('set-cookie').split(';')[0];
    cookie = teacherCookie;
    check((await request('/api/users')).status === 403, 'teacher cannot administer accounts');
    check(
      (await request('/api/documents/' + id)).status === 404,
      'teacher cannot read private document of another owner',
    );
    await denySocket(
      id,
      { Origin: origin, Cookie: cookie },
      'teacher cannot join private collaboration',
    );
    cookie = adminCookie;
    assert.equal(
      (await request('/api/documents/' + id + '/school', 'PUT', { shared: true })).status,
      200,
    );
    cookie = teacherCookie;
    const schoolPeer = await socket(id);
    check(
      readCollaborativeDocument(schoolPeer.doc).meta.title === 'Synthetic restart durable',
      'school share explicitly grants authenticated collaboration',
    );
    cookie = adminCookie;
    assert.equal(
      (await request('/api/users/' + teacher.id, 'PATCH', { active: false })).status,
      200,
    );
    cookie = teacherCookie;
    check(
      (await request('/api/auth/me')).status === 401,
      'deactivation immediately revokes copied HTTP session',
    );
    const revoked = new Promise((resolve) => schoolPeer.ws.once('close', resolve));
    schoolPeer.ws.send(Buffer.from([0, 0]));
    await Promise.race([
      revoked,
      sleep(5000).then(() => {
        throw new Error('revocation timeout');
      }),
    ]);
    check(true, 'existing collaborative socket rechecks deactivation on each frame');
    cookie = adminCookie;
    const role = await pool.query(
      'SELECT rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user',
    );
    check(
      !role.rows[0].rolsuper && !role.rows[0].rolcreatedb && !role.rows[0].rolcreaterole,
      'database role has no cluster administration',
    );
    console.log(
      'FIXTURE_PRIVATE=' +
        JSON.stringify({
          documentId: id,
          shareToken: share.token,
          playCode: code,
          assetHash: files[0].hash,
          teacherCookie,
        }),
    );
  } else if (fixture.phase === 'restart' || fixture.phase === 'restore') {
    const rows = await pool.query(
      'SELECT id FROM documents WHERE id IN (SELECT document_id FROM collab_state)',
    );
    check(rows.rows.length > 0, 'snapshot survives abrupt API restart');
    const id = rows.rows[0].id;
    check(
      (await load(id)).meta.title === 'Synthetic restart durable',
      'HTTP reload restores durable Yjs content after restart',
    );
    const client = await socket(id);
    check(
      readCollaborativeDocument(client.doc).meta.title === 'Synthetic restart durable',
      'new peer restores durable Yjs content after restart',
    );
    client.ws.close();
    if (fixture.phase === 'restore') {
      const saved = fixture.saved;
      check(
        (
          await request(
            '/api/documents/' + saved.documentId + '?token=' + saved.shareToken,
            'GET',
            undefined,
            false,
          )
        ).status === 200,
        'original private share remains valid after empty restore',
      );
      check(
        (await request('/api/play/' + saved.playCode, 'GET', undefined, false)).status === 200,
        'original native child play code remains valid after empty restore',
      );
      check(
        (
          await request(
            '/api/documents/' + saved.documentId + '/submissions',
            'GET',
            undefined,
            false,
          )
        ).status === 401,
        'anonymous restored child access cannot read teacher results',
      );
      const asset = await request('/api/assets/' + saved.assetHash, 'GET', undefined, false);
      const data = Buffer.from(await asset.arrayBuffer());
      check(
        require('node:crypto').createHash('sha256').update(data).digest('hex') === saved.assetHash,
        'restored native asset bytes match original content hash',
      );
      check(
        (await request('/api/auth/me', 'GET', undefined, false, { cookie: saved.teacherCookie }))
          .status === 401,
        'deactivated copied session remains revoked after restore',
      );
      const pdf = await request('/api/documents/' + saved.documentId + '/pdf', 'POST', {});
      check(
        pdf.status === 200 &&
          Buffer.from(await pdf.arrayBuffer())
            .subarray(0, 5)
            .toString() === '%PDF-',
        'real PDF renders restored collaborative document',
      );
    }
  }
} finally {
  await pool.end();
}
