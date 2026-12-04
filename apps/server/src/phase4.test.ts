import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { unzipSync, zipSync } from 'fflate';
import { exampleDocument, type WorksheetDocument } from '@abgen/model';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';
import { pdfFileName } from './routes/print.js';
import { exchangeFileName } from './routes/exchange.js';
import { printUrl } from './pdf/service.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });

let app: FastifyInstance;
let storage: Storage;
let cookie: string;
/** Anfragen, die der echte PDF-Dienst bekommen hätte. */
let renderCalls: { url: string; body: Record<string, unknown> }[];
let renderResponse: () => Response;

const auth = () => ({ cookies: { [SESSION_COOKIE]: cookie } });

/** Datei-Upload für `app.inject` – FormData reicht dort nicht. */
function upload(file: Uint8Array, name = 'blatt.ablatt') {
  const boundary = '----abgen-test-grenze';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\n` +
      'Content-Type: application/zip\r\n\r\n',
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([head, Buffer.from(file), tail]),
    headers: {
      'X-Abgen-Request': '1',
      'content-type': `multipart/form-data; boundary=${boundary}`,
    },
  };
}

/**
 * Zweites Konto anlegen: Die Instanz lässt nur das erste Konto selbst
 * registrieren, alle weiteren legt die Betreuung an (Vorgabe V5).
 */
async function addTeacher(email: string): Promise<string> {
  const created = await app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method: 'POST',
    url: '/api/users',
    payload: { email, displayName: email.split('@')[0] },
    ...auth(),
  });
  expect(created.statusCode, created.body).toBe(201);
  const { password } = created.json() as { password: string };
  const login = await app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password },
  });
  return login.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
}

async function createDocument(document: WorksheetDocument = exampleDocument()): Promise<string> {
  const response = await app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method: 'POST',
    url: '/api/documents',
    payload: { document },
    ...auth(),
  });
  expect(response.statusCode).toBe(201);
  return (response.json() as { id: string }).id;
}

beforeEach(async () => {
  storage = createMemoryStorage();
  renderCalls = [];
  renderResponse = () =>
    new Response(Buffer.from('%PDF-1.4 Testblatt'), {
      status: 200,
      headers: { 'Content-Type': 'application/pdf' },
    });
  app = await buildApp({
    config,
    storage,
    renderPdf: async (url, body) => {
      renderCalls.push({ url, body: body as Record<string, unknown> });
      return renderResponse();
    },
  });
  const registered = await initialAccount(app, storage, {
    email: 'druck@schule.example',
    password: 'Arbeitsblatt-2026',
    displayName: 'D',
  });
  cookie = registered.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
});

afterEach(async () => {
  await app.close();
  await storage.close();
});

describe('4.1/4.2 PDF-Druck', () => {
  it('schickt die Druckeinstellungen an den Dienst und liefert das PDF', async () => {
    const id = await createDocument();
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: { mode: 'both', variants: 3, reroll: true, jobSeed: 4711, bleed: true },
      ...auth(),
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(response.headers['content-disposition']).toContain('.pdf');
    expect(renderCalls).toHaveLength(1);
    expect(renderCalls[0]!.body).toMatchObject({
      documentId: id,
      mode: 'both',
      variants: 3,
      bleed: true,
    });
    expect(renderCalls[0]!.body.jobSeed).toBe(4711);
  });

  it('druckt ohne „neu würfeln“ das gespeicherte Blatt', async () => {
    const id = await createDocument();
    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: {},
      ...auth(),
    });
    expect(renderCalls[0]!.body.jobSeed).toBe(0);
    expect(renderCalls[0]!.body.mode).toBe('worksheet');
  });

  it('gibt dem Dienst einen Token, der danach wieder verfällt', async () => {
    const id = await createDocument();
    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: {},
      ...auth(),
    });
    const token = renderCalls[0]!.body.token as string;
    expect(token).toBeTypeOf('string');
    // Nach dem Druck ist der Token verbraucht.
    const loaded = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}?token=${token}`,
    });
    expect(loaded.statusCode).toBe(404);
  });

  it('meldet einen ausgefallenen PDF-Dienst verständlich', async () => {
    const id = await createDocument();
    renderResponse = () =>
      new Response(JSON.stringify({ message: 'Chromium antwortet nicht.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: {},
      ...auth(),
    });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ message: 'Chromium antwortet nicht.' });
  });

  it('lässt Fremde nicht drucken', async () => {
    const id = await createDocument();
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: {},
    });
    expect(response.statusCode).toBe(401);
  });

  it('baut die Adresse der Druckansicht nach Vorgabe 4.1', () => {
    const url = printUrl('http://web', {
      documentId: 'doc-1',
      mode: 'solution',
      variants: 2,
      variantIndex: 1,
      jobSeed: 0,
      bleed: false,
      token: 'abc',
    });
    expect(url).toBe('http://web/print/doc-1?mode=solution&variants=2&variant=1&token=abc');
  });

  it('reicht „zwei A5-Seiten auf A4“ an die Druckansicht weiter', () => {
    const base = {
      documentId: 'doc-1',
      mode: 'worksheet',
      variants: 1,
      jobSeed: 0,
      bleed: false,
      token: 't',
    } as const;
    expect(printUrl('http://web', { ...base, twoUp: 'duplicate' })).toContain('zweiAufA4=doppelt');
    expect(printUrl('http://web', { ...base, twoUp: 'sequential' })).toContain(
      'zweiAufA4=fortlaufend',
    );
    expect(printUrl('http://web', base)).not.toContain('zweiAufA4');
  });

  it('reicht Lerngruppen und das Abschalten der Sterne an die Druckansicht weiter', async () => {
    const id = await createDocument();
    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: { level: 'all', stars: false },
      ...auth(),
    });
    expect(renderCalls[0]!.body).toMatchObject({ level: 'all', stars: false });
    const base = {
      documentId: 'doc-1',
      mode: 'worksheet',
      variants: 1,
      jobSeed: 0,
      bleed: false,
      token: 't',
    } as const;
    const url = printUrl('http://web', { ...base, level: 'all', stars: false });
    expect(url).toContain('niveau=alle');
    expect(url).toContain('sterne=0');
    expect(printUrl('http://web', { ...base, level: 'basic' })).not.toContain('sterne');
  });

  it('lehnt „zwei auf A4“ für Blätter ab, die nicht A5 sind', async () => {
    const id = await createDocument();
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: { twoUp: 'duplicate' },
      ...auth(),
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: expect.stringContaining('A5') });
  });

  it('macht aus dem Titel einen brauchbaren Dateinamen', () => {
    expect(
      pdfFileName('Zahlenmauern bis 20', {
        mode: 'worksheet',
        variants: 1,
        reroll: false,
        bleed: false,
      }),
    ).toBe('Zahlenmauern-bis-20.pdf');
    expect(
      pdfFileName('Üben: 1/2', { mode: 'solution', variants: 1, reroll: false, bleed: false }),
    ).toBe('Üben-12-Loesungen.pdf');
    expect(
      pdfFileName('***', { mode: 'worksheet', variants: 1, reroll: false, bleed: false }),
    ).toBe('Arbeitsblatt.pdf');
  });
});

describe('4.3 Vorlagen', () => {
  it('listet die mitgelieferten Startvorlagen', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/templates',
      ...auth(),
    });
    expect(response.statusCode).toBe(200);
    const { templates } = response.json() as { templates: { id: string; builtIn: boolean }[] };
    expect(templates.filter((template) => template.builtIn)).toHaveLength(9);
    expect(templates.map((template) => template.id)).toContain('mathe-uebungsblatt');
  });

  it('legt ein Blatt aus einer Startvorlage mit fertigen Aufgaben an', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/documents/from-template',
      payload: { templateId: 'mathe-uebungsblatt', title: 'Üben bis 20' },
      ...auth(),
    });
    expect(response.statusCode).toBe(201);
    const { id } = response.json() as { id: string };
    const loaded = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
      ...auth(),
    });
    const document = (loaded.json() as { document: WorksheetDocument }).document;
    expect(document.meta.title).toBe('Üben bis 20');
    const tasks = document.pages[0]!.items.filter((item) => item.type === 'task');
    expect(tasks).toHaveLength(3);
    for (const task of tasks) {
      expect(task.type === 'task' && task.resolved.length).toBeGreaterThan(0);
    }
  });

  it('zwei Blätter aus derselben Vorlage haben andere Zahlen', async () => {
    const ids = await Promise.all(
      [1, 2].map(async () => {
        const response = await app.inject({
          headers: { 'X-Abgen-Request': '1' },
          method: 'POST',
          url: '/api/documents/from-template',
          payload: { templateId: 'mathe-uebungsblatt' },
          ...auth(),
        });
        return (response.json() as { id: string }).id;
      }),
    );
    const [first, second] = await Promise.all(
      ids.map(async (id) => {
        const loaded = await app.inject({
          headers: { 'X-Abgen-Request': '1' },
          method: 'GET',
          url: `/api/documents/${id}`,
          ...auth(),
        });
        return JSON.stringify(
          (loaded.json() as { document: WorksheetDocument }).document.pages[0]!.items.filter(
            (item) => item.type === 'task',
          ),
        );
      }),
    );
    expect(first).not.toBe(second);
  });

  it('speichert ein Blatt als eigene Vorlage und legt daraus ein Blatt an', async () => {
    const created = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/templates',
      payload: {
        title: 'Mein Kopfrechenblatt',
        category: 'Mathematik',
        scope: 'school',
        document: exampleDocument(),
      },
      ...auth(),
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json() as { id: string };

    const list = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/templates',
      ...auth(),
    });
    const { templates } = list.json() as { templates: { id: string; title: string }[] };
    expect(templates.find((template) => template.id === id)?.title).toBe('Mein Kopfrechenblatt');

    const document = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/documents/from-template',
      payload: { templateId: id },
      ...auth(),
    });
    expect(document.statusCode).toBe(201);
  });

  it('liefert das Blatt einer Vorlage zum Einfügen in ein bestehendes Blatt', async () => {
    const created = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/templates',
      payload: { title: 'Privat', category: 'Mathematik', document: exampleDocument() },
      ...auth(),
    });
    const { id } = created.json() as { id: string };

    const own = await app.inject({
      method: 'GET',
      url: `/api/templates/${id}/document`,
      ...auth(),
    });
    expect(own.statusCode, own.body).toBe(200);
    const body = own.json() as { document: WorksheetDocument };
    expect(body.document.pages.length).toBeGreaterThan(0);
    expect(body.document.id).not.toBe(exampleDocument().id);

    const builtIn = await app.inject({
      method: 'GET',
      url: '/api/templates/mathe-uebungsblatt/document',
      ...auth(),
    });
    expect(builtIn.statusCode).toBe(200);

    const other = await addTeacher('fremd@schule.example');
    const foreign = await app.inject({
      method: 'GET',
      url: `/api/templates/${id}/document`,
      cookies: { [SESSION_COOKIE]: other },
    });
    expect(foreign.statusCode).toBe(404);

    const unknown = await app.inject({
      method: 'GET',
      url: '/api/templates/gibts-nicht/document',
      ...auth(),
    });
    expect(unknown.statusCode).toBe(404);
    const anonymous = await app.inject({ method: 'GET', url: `/api/templates/${id}/document` });
    expect(anonymous.statusCode).toBe(401);
  });

  it('merkt sich Favoriten und die Standardvorlage', async () => {
    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'PUT',
      url: '/api/templates/bingo/favorite',
      payload: { favorite: true },
      ...auth(),
    });
    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'PUT',
      url: '/api/templates/default',
      payload: { templateId: 'lineaturblatt' },
      ...auth(),
    });

    const list = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/templates',
      ...auth(),
    });
    const body = list.json() as {
      templates: { id: string; favorite: boolean; isDefault: boolean }[];
      defaultTemplateId: string | null;
    };
    expect(body.defaultTemplateId).toBe('lineaturblatt');
    expect(body.templates.find((template) => template.id === 'bingo')?.favorite).toBe(true);
    expect(body.templates.find((template) => template.id === 'lineaturblatt')?.isDefault).toBe(
      true,
    );
  });

  it('löscht eine eigene Vorlage', async () => {
    const created = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/templates',
      payload: { title: 'Weg damit', document: exampleDocument() },
      ...auth(),
    });
    const { id } = created.json() as { id: string };
    const removed = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'DELETE',
      url: `/api/templates/${id}`,
      ...auth(),
    });
    expect(removed.statusCode).toBe(200);
    const list = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/templates',
      ...auth(),
    });
    const { templates } = list.json() as { templates: { id: string }[] };
    expect(templates.some((template) => template.id === id)).toBe(false);
  });
});

describe('4.4 Austausch und Freigabe', () => {
  it('schreibt ein .ablatt mit Manifest und Dokument', async () => {
    const id = await createDocument();
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}/export`,
      ...auth(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('application/zip');
    expect(response.headers['content-disposition']).toContain('.ablatt');

    const entries = unzipSync(new Uint8Array(response.rawPayload));
    expect(Object.keys(entries)).toEqual(
      expect.arrayContaining(['manifest.json', 'document.json']),
    );
    const manifest = JSON.parse(new TextDecoder().decode(entries['manifest.json']!)) as {
      format: string;
      version: number;
    };
    expect(manifest).toMatchObject({ format: 'ablatt', version: 1 });
  });

  it('liest ein .ablatt wieder ein', async () => {
    const id = await createDocument();
    const exported = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}/export`,
      ...auth(),
    });

    const imported = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/documents/import',
      ...upload(new Uint8Array(exported.rawPayload)),
      ...auth(),
    });
    expect(imported.statusCode).toBe(201);

    const list = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents',
      ...auth(),
    });
    const { documents } = list.json() as { documents: { id: string }[] };
    expect(documents).toHaveLength(2);
  });

  it('erzeugt beim Einlesen Übungen, die nur Vorgaben haben (KI-Dateien)', async () => {
    const base = exampleDocument();
    const task = (config: Record<string, unknown>) => ({
      id: 'ki-aufgabe',
      x: 20,
      y: 40,
      width: 170,
      height: 60,
      rotation: 0,
      locked: false,
      type: 'task',
      kind: 'operations',
      mode: 'generated',
      config,
      generator: { version: 'operations@1.0.0', reseed: 0 },
      resolved: [],
    });
    const send = (config: Record<string, unknown>) =>
      app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'POST',
        url: '/api/documents/import',
        ...upload(
          zipSync({
            'document.json': new TextEncoder().encode(
              JSON.stringify({
                ...base,
                assets: {},
                pages: [{ ...base.pages[0]!, items: [task(config)] }],
              }),
            ),
          }),
        ),
        ...auth(),
      });

    const imported = await send({
      range: { min: 0, max: 20 },
      taskType: 'result',
      operations: ['add'],
    });
    expect(imported.statusCode).toBe(201);
    const { id } = imported.json() as { id: string };
    const stored = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
      ...auth(),
    });
    const { document } = stored.json() as { document: WorksheetDocument };
    const item = document.pages[0]!.items[0] as { resolved: unknown[] };
    expect(item.resolved.length).toBeGreaterThan(0);

    const rejected = await send({ range: { min: 0, max: 20 }, taskType: 'result' });
    expect(rejected.statusCode).toBe(422);
    expect(rejected.json()).toMatchObject({
      error: 'Arbeitsblatt ist ungültig',
      problems: [
        {
          path: 'pages[0].items[0].resolved',
          message: 'Aus den Vorgaben (config) ließ sich keine Aufgabe erzeugen',
        },
      ],
    });
  });

  it('weist eine beschädigte Datei verständlich ab', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/documents/import',
      ...upload(new TextEncoder().encode('kein zip')),
      ...auth(),
    });
    expect(response.statusCode).toBe(415);
    expect((response.json() as { message: string }).message).toContain('.ablatt');
  });

  it('weist ein Archiv ohne Arbeitsblatt ab', async () => {
    const zip = zipSync({ 'manifest.json': new TextEncoder().encode('{}') });
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/documents/import',
      ...upload(zip),
      ...auth(),
    });
    expect(response.statusCode).toBe(422);
  });

  it('gibt ein Blatt per Link frei: Lesen und Drucken ohne Anmeldung', async () => {
    const id = await createDocument();
    const created = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/shares`,
      payload: {},
      ...auth(),
    });
    expect(created.statusCode).toBe(201);
    const { token, url } = created.json() as { token: string; url: string };
    expect(url).toContain(token);

    const read = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}?token=${token}`,
    });
    expect(read.statusCode).toBe(200);

    const pdf = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/pdf`,
      payload: { token },
    });
    expect(pdf.statusCode).toBe(200);

    // Ohne Token bleibt das Blatt fremd.
    const denied = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
    });
    expect(denied.statusCode).toBe(401);
  });

  it('nimmt eine Freigabe wieder zurück', async () => {
    const id = await createDocument();
    const created = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/shares`,
      payload: {},
      ...auth(),
    });
    const { token, tokenHash } = created.json() as { token: string; tokenHash: string };

    const removed = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'DELETE',
      url: `/api/documents/${id}/shares/${tokenHash}`,
      ...auth(),
    });
    expect(removed.statusCode).toBe(200);

    const read = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}?token=${token}`,
    });
    expect(read.statusCode).toBe(404);
  });

  it('macht aus dem Titel einen Dateinamen für den Austausch', () => {
    expect(exchangeFileName('Silben üben')).toBe('Silben-üben.ablatt');
  });
});

describe('Ohne digitales Arbeitsblatt', () => {
  it('bietet weder Spielcodes noch Abgaben an', async () => {
    const id = await createDocument();
    for (const [method, url] of [
      ['POST', `/api/documents/${id}/play-code`],
      ['GET', `/api/documents/${id}/play-codes`],
      ['GET', `/api/documents/${id}/submissions`],
      ['GET', '/api/play/ABCDEF'],
      ['POST', '/api/play/ABCDEF/submission'],
      ['DELETE', '/api/play-codes/ABCDEF'],
    ] as const) {
      const response = await app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method,
        url,
        payload: {},
        ...auth(),
      });
      expect(response.statusCode, `${method} ${url}`).toBe(404);
    }
  });
});

describe('8.3/8.4 Inhalte und Schulbibliothek', () => {
  it('filtert die Textbibliothek und nennt die Facetten', async () => {
    const get = (query: string) =>
      app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'GET',
        url: `/api/library/texts${query}`,
        ...auth(),
      });
    const texts = await get('?topic=tiere&grade=3&length=lang&type=sachtext&focus=praesens');
    expect(texts.statusCode).toBe(200);
    const body = texts.json() as {
      texts: { topic: string; grade: number; variants: Record<string, string> }[];
      facets: { topics: { id: string; label: string; count: number }[] };
    };
    expect(body.texts.length).toBeGreaterThan(0);
    for (const entry of body.texts) {
      expect(entry.topic).toBe('tiere');
      expect(entry.grade).toBe(3);
      expect(entry.variants.lang).toBeTruthy();
    }
    expect(body.facets.topics.find((topic) => topic.id === 'schule')!.label).toBe('Schule');
    expect((await get('?contains=ameise')).json().texts.length).toBeGreaterThan(0);
    expect((await get('?length=xxl')).statusCode).toBe(400);
    expect((await get('?grade=7')).statusCode).toBe(400);
  });

  it('die Bildbibliothek gibt es nicht mehr', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/library/images',
      ...auth(),
    });
    expect(response.statusCode).toBe(404);
  });

  it('lässt Bibliotheken nur angemeldet lesen', async () => {
    expect(
      (
        await app.inject({
          headers: { 'X-Abgen-Request': '1' },
          method: 'GET',
          url: '/api/library/texts',
        })
      ).statusCode,
    ).toBe(401);
  });

  it('gibt ein Blatt für die Schule frei und kopiert es', async () => {
    const id = await createDocument();
    const shared = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'PUT',
      url: `/api/documents/${id}/school`,
      payload: { shared: true },
      ...auth(),
    });
    expect(shared.statusCode).toBe(200);

    // Eine zweite Lehrkraft sieht das Blatt in der Schulbibliothek.
    const auth2 = { cookies: { [SESSION_COOKIE]: await addTeacher('zweite@schule.example') } };

    const library = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents/school',
      ...auth2,
    });
    const { documents } = library.json() as { documents: { id: string; ownerName: string }[] };
    expect(documents.map((entry) => entry.id)).toContain(id);
    expect(documents[0]!.ownerName).toBeTruthy();

    const copy = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/copy`,
      ...auth2,
    });
    expect(copy.statusCode).toBe(201);
    expect((copy.json() as { title: string }).title).toContain('(Kopie)');

    // Eigene Liste der zweiten Lehrkraft enthält nur die Kopie.
    const own = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents',
      ...auth2,
    });
    expect((own.json() as { documents: unknown[] }).documents).toHaveLength(1);
  });

  it('kopiert nichts Fremdes ohne Freigabe', async () => {
    const id = await createDocument();
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/copy`,
      cookies: { [SESSION_COOKIE]: await addTeacher('dritte@schule.example') },
    });
    expect(response.statusCode).toBe(403);
  });
});
