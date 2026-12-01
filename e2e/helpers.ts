import { expect, type Page, type Locator } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from './global-setup.js';

/** mm → px bei 96 dpi (Zoom 100 %). */
export const PX_PER_MM = 96 / 25.4;

let counter = 0;

export function freshEmail(): string {
  counter += 1;
  // Prozess-ID und Zufall: Parallele Worker dürfen nie dieselbe Adresse erzeugen.
  const unique = `${Date.now()}-${process.pid}-${counter}-${Math.random().toString(36).slice(2, 8)}`;
  return `test-${unique}@schule.example`;
}

export const TEST_PASSWORD = 'Arbeitsblatt-2026';

/** Der Server nimmt schreibende API-Anfragen nur mit diesem Header an (wie der Webclient). */
export const API_HEADERS = { 'X-Abgen-Request': '1' };

/** Konto anlegen und anmelden; der Cookie gilt auch im Browserkontext. */
export async function signIn(page: Page, email = freshEmail()): Promise<string> {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    // Die Bedientests lesen Werte aus „Alle Einstellungen“: Leiste offen lassen
    // (eine gemerkte Vorliebe; die Voreinstellung prüft oberflaeche.spec.ts).
    localStorage.setItem('abgen.ui', JSON.stringify({ settingsOpen: true }));
  });
  const response = await page.request.post('/api/auth/register', {
    headers: API_HEADERS,
    data: { email, password: TEST_PASSWORD, displayName: `Testlehrkraft ${email.split('@')[0]}` },
  });
  expect(response.status(), await response.text()).toBe(201);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
  return email;
}

/** Neues Arbeitsblatt anlegen und im Editor öffnen. */
export async function openNewDocument(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Neues Arbeitsblatt' }).click();
  await expect(page.getByTestId('zoom')).toBeVisible();
}

export async function signInWithDocument(page: Page): Promise<void> {
  await signIn(page);
  await openNewDocument(page);
}

const CATALOG_DEFAULTS: Record<string, { title: string; value: string }> = {
  Form: { title: 'Formen einfügen', value: 'rect' },
  Karofeld: { title: 'Raster einfügen', value: 'squares' },
};

/** Kachel im Federmäppchen über die Suche finden und anklicken. */
export async function clickPaletteTile(page: Page, label: string): Promise<void> {
  const tray = page.locator('.palette-tray');
  if (!(await tray.isVisible())) {
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Schreiben' })
      .click();
  }
  await tray.getByRole('textbox', { name: 'Felder suchen' }).fill(label);
  await tray.getByRole('button', { name: label, exact: true }).first().click();
}

/** „Alle Einstellungen“ öffnen und einen Reiter wählen (z. B. „Lage“). */
export async function settingsTab(page: Page, tab: string): Promise<Locator> {
  const panel = await settings(page);
  await panel.getByRole('tab', { name: tab, exact: true }).click();
  return panel;
}

/** „Alle Einstellungen“ öffnen (falls zu) und die Eigenschaften zurückgeben. */
export async function settings(page: Page): Promise<Locator> {
  const panel = page.locator('.properties');
  if (!(await panel.isVisible()))
    await page.getByRole('button', { name: 'Alle Einstellungen …' }).click();
  await expect(panel).toBeVisible();
  return panel;
}

/** Befehl über das ☰-Menü der Kopfzeile ausführen (Name ohne Tastenkürzel). */
export async function runCommand(page: Page, label: string): Promise<void> {
  const name = label.replace(/ …$/, '');
  // Befehle, die nicht mehr im ☰-Menü stehen, über ihren sichtbaren Platz auslösen.
  const elsewhere: Record<string, () => Promise<void>> = {
    Drucken: () => page.getByRole('button', { name: 'Drucken', exact: true }).click(),
    'Zur Übersicht': () => page.getByRole('button', { name: 'Zur Übersicht' }).click(),
    'Teilen und Austauschen': () =>
      page.locator('.editor-header').getByRole('button', { name: 'Teilen' }).click(),
    'Silbentrennung korrigieren': async () => {
      await page.getByRole('button', { name: /^Prüfen/ }).click();
      await page
        .getByRole('dialog', { name: 'Prüfen' })
        .getByRole('button', { name: 'Silbentrennung korrigieren …' })
        .click();
    },
    'Blatt neu würfeln': () =>
      page.locator('.editor-header').getByRole('button', { name: 'Aufgaben neu würfeln' }).click(),
    Seiteneinrichtung: async () => {
      await openPages(page, 'Blatt');
      await page.getByRole('button', { name: 'eigene …' }).click();
    },
    Seitenrahmen: async () => {
      await openPages(page, 'Blatt');
      await page.getByRole('button', { name: /^Seitenrahmen/ }).click();
    },
    'Links ausrichten': () =>
      page
        .getByRole('region', { name: 'Feld-Karte' })
        .getByRole('button', { name: 'Links ausrichten' })
        .click(),
    'An Lineatur einrasten ein / aus': () =>
      page
        .getByRole('group', { name: 'Hilfen' })
        .getByRole('button', { name: 'An Lineatur einrasten' })
        .click(),
  };
  const alternative = elsewhere[name];
  if (alternative) {
    await alternative();
    return;
  }
  await page.getByRole('button', { name: 'Menü', exact: true }).click();
  await page
    .getByRole('menu')
    .getByRole('menuitem')
    .filter({
      has: page.getByText(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( …)?$`)),
    })
    .click();
}

/** Thema „Seiten“ öffnen (oder angeheftet nutzen) und einen Reiter wählen. */
export async function openPages(
  page: Page,
  tab: 'Seiten' | 'Ebenen' | 'Blatt' = 'Seiten',
): Promise<void> {
  const panel = page.locator('.palette-tray[data-theme="seiten"], .pinned-pages');
  if (!(await panel.first().isVisible())) {
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Seiten' })
      .click();
  }
  await expect(panel.first()).toBeVisible();
  await panel.first().getByRole('tab', { name: tab, exact: true }).click();
}

/** Hinweis zur aktuellen bzw. ersten Seite über das Menü ihrer Miniatur öffnen. */
export async function openPageNote(page: Page, pageNumber = 1): Promise<void> {
  await openPages(page, 'Seiten');
  await page.getByRole('button', { name: `Seite ${pageNumber}: weitere Aktionen` }).click();
  await page.getByRole('menuitem', { name: 'Hinweis zur Seite …' }).click();
}

/** Layoutlinien im Reiter „Blatt“ aufklappen. */
export async function openGuides(page: Page): Promise<void> {
  await openPages(page, 'Blatt');
  const details = page.locator('.guides-details');
  if (!(await details.getAttribute('open'))) await details.locator('summary').click();
}

/** Feld über das Federmäppchen anlegen (Kataloge mit ihrer Standardvariante). */
export async function insertTool(page: Page, label: string, variant?: string): Promise<void> {
  if (label === 'Aufgabe') {
    await insertExercise(page, variant ?? 'operations');
    return;
  }
  // „Bild“ heißt im Federmäppchen „Hochladen“ (Thema Bilder).
  await clickPaletteTile(page, label === 'Bild' ? 'Hochladen' : label);
  const catalog = CATALOG_DEFAULTS[label];
  if (catalog)
    await page
      .getByRole('dialog', { name: catalog.title, exact: true })
      .locator(`[data-catalog-value="${variant ?? catalog.value}"]`)
      .click();
}

/** Übung über ihre Kachel unter „Üben“ einfügen (Reiter der Reihe nach durchsehen). */
export async function insertExercise(page: Page, kind: string): Promise<void> {
  const tray = page.locator('.palette-tray[data-theme="ueben"]');
  if (!(await tray.isVisible()))
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Üben' })
      .click();
  const tile = tray.locator(`.palette-tile[data-task-kind="${kind}"]`);
  for (const tab of await tray.getByRole('tablist', { name: 'Themen' }).getByRole('tab').all()) {
    await tab.click();
    if (await tile.count()) break;
  }
  await tile.click();
}

/** Form einfügen – das einfachste Feld für die Bedienungstests. */
export async function insertField(page: Page): Promise<void> {
  await insertTool(page, 'Form');
}

/** Lage und Größe der Auswahl aus dem Eigenschaften-Panel lesen (mm). */
/**
 * In „Alle Einstellungen“ kurz auf einen Reiter wechseln, etwas tun und danach
 * auf den vorherigen Reiter zurückkehren (Lage liegt in einem eigenen Reiter).
 */
export async function withSettingsTab<T>(
  page: Page,
  tab: string,
  action: () => Promise<T>,
): Promise<T> {
  const panel = page.locator('.properties');
  const target = panel.getByRole('tab', { name: tab, exact: true });
  if (!(await target.count())) return action();
  const previous = await panel.locator('[role="tab"][aria-selected="true"]').textContent();
  if (previous !== tab) await target.click();
  const result = await action();
  if (previous && previous !== tab && (await panel.getByRole('tab', { name: previous }).count()))
    await panel.getByRole('tab', { name: previous, exact: true }).click();
  return result;
}

export async function readShape(page: Page) {
  return withSettingsTab(page, 'Lage', () => readShapeHere(page));
}

async function readShapeHere(page: Page) {
  // Die Maße stehen im Eigenschaften-Panel; Dialoge haben gleich benannte Felder.
  const value = async (label: string) =>
    Number.parseFloat(
      (
        (await page.locator('.properties').getByLabel(`${label} in mm`).inputValue()) || '0'
      ).replace(',', '.'),
    );
  return {
    x: await value('X'),
    y: await value('Y'),
    width: await value('Breite'),
    height: await value('Höhe'),
  };
}

export async function setShape(page: Page, label: string, mm: number): Promise<void> {
  await withSettingsTab(page, 'Lage', async () => {
    const field = page.locator('.properties').getByLabel(`${label} in mm`, { exact: true });
    await field.fill(String(mm).replace('.', ','));
    await field.blur();
  });
}

/** Ein Feld am Mittelpunkt greifen und um (dx, dy) mm ziehen. */
export async function dragBy(
  page: Page,
  index: number,
  dx: number,
  dy: number,
  steps = 8,
): Promise<void> {
  const item = page.locator('.sheet.is-active .item').nth(index);
  const box = await item.boundingBox();
  if (!box) throw new Error('Feld nicht sichtbar');
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx * PX_PER_MM, from.y + dy * PX_PER_MM, { steps });
  await page.mouse.up();
}

/**
 * Dokument mit `count` Feldern über die API anlegen und öffnen – für den
 * Leistungstest aus Phase 1.1.
 */
export async function openDocumentWithItems(page: Page, count: number): Promise<void> {
  const id = await page.evaluate(async (fields) => {
    const items = Array.from({ length: fields }, (_, index) => ({
      id: `it-${index.toString().padStart(3, '0')}`,
      type: 'shape',
      kind: 'rect',
      x: (index % 6) * 29,
      y: Math.floor(index / 6) * 29,
      width: 25,
      height: 25,
      rotation: 0,
      locked: false,
      stroke: { color: '#4a5265', weight: 0.4 },
      fill: { kind: 'solid', color: '#e8ecf4' },
      params: {},
    }));
    const now = new Date().toISOString();
    const document_ = {
      schemaVersion: 1,
      id: 'doc-perf',
      seed: 1,
      meta: {
        title: `${fields} Felder`,
        tags: ['Test'],
        authorId: 'u-1',
        createdAt: now,
        updatedAt: now,
      },
      language: { syllableOverrides: {} },
      setup: {
        output: 'paper',
        size: { width: 210, height: 297 },
        orientation: 'portrait',
        margins: { top: 15, right: 15, bottom: 15, left: 15 },
        duplex: false,
        lineWeight: 1,
        solutionColor: 'solution',
        placeValueColors: null,
        locale: 'de-DE',
        handDrawn: false,
        grid: { step: 5, visible: false },
      },
      styles: {
        defaultFont: { family: 'playwrite-de-grund' },
        defaultFontSize: 16,
        textColor: '#1a1a1a',
      },
      frames: {},
      assets: {},
      groups: {},
      pages: [{ id: 'p-1', items, guides: [] }],
    };
    const response = await fetch('/api/documents', {
      method: 'POST',
      headers: { 'X-Abgen-Request': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ document: document_ }),
    });
    const body = (await response.json()) as { id: string };
    return body.id;
  }, count);

  await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
  await page.goto('/');
  await expect(page.getByTestId('zoom')).toBeVisible();
}

/**
 * Wartet, bis das Eigenschaften-Panel den Wert zeigt. Playwright wiederholt die
 * Prüfung, bis die Oberfläche nachgezogen ist – anders als ein einmaliges
 * Auslesen mit {@link readShape}.
 */
export async function expectValue(
  page: Page,
  label: 'X' | 'Y' | 'Breite' | 'Höhe' | 'Drehung',
  value: number,
  { tolerance = 0 }: { tolerance?: number } = {},
): Promise<void> {
  const unit = label === 'Drehung' ? '°' : 'mm';
  await withSettingsTab(page, 'Lage', async () => {
    const field = page.locator('.properties').getByLabel(`${label} in ${unit}`, { exact: true });
    if (tolerance === 0) {
      await expect(field).toHaveValue(String(Math.round(value * 10) / 10).replace('.', ','));
      return;
    }
    await expect
      .poll(async () => Math.abs(Number((await field.inputValue()).replace(',', '.')) - value), {
        message: `${label} ≈ ${value} ${unit} (± ${tolerance})`,
      })
      .toBeLessThanOrEqual(tolerance);
  });
}

/**
 * Toleranz für Werte, die durch Ziehen mit dem Zeiger entstehen: Mobiles WebKit
 * (iPad) rundet Mauskoordinaten auf ganze CSS-Pixel (1 px ≈ 0,26 mm).
 */
export const POINTER = { tolerance: 0.3 } as const;

/** Anmeldeformular auf „Konto anlegen“ bringen (je nach Instanzzustand). */
export async function openRegisterForm(page: Page): Promise<void> {
  const form = page.locator('form[aria-label]');
  await expect(form).toBeVisible();
  if ((await form.getAttribute('aria-label')) !== 'Konto anlegen') {
    // Der Umschalter fehlt, wenn die Instanz noch kein Konto hat.
    await page
      .getByRole('button', { name: 'Neues Konto anlegen' })
      .click({ timeout: 4000 })
      .catch(() => undefined);
  }
  await expect(page.locator('form[aria-label="Konto anlegen"]')).toBeVisible();
}

/** Anmeldeformular auf „Anmelden“ bringen. */
export async function openLoginForm(page: Page): Promise<void> {
  const form = page.locator('form[aria-label]');
  await expect(form).toBeVisible();
  if ((await form.getAttribute('aria-label')) !== 'Anmelden') {
    await page
      .getByRole('button', { name: 'Ich habe schon ein Konto' })
      .click({ timeout: 4000 })
      .catch(() => undefined);
  }
  await expect(page.locator('form[aria-label="Anmelden"]')).toBeVisible();
}

/** Grundgerüst eines Dokuments für Tests der Druckansicht. */
export function testDocument(items: unknown[], overrides: Record<string, unknown> = {}) {
  const now = '2026-10-24T08:00:00.000Z';
  return {
    schemaVersion: 1,
    id: 'doc-test',
    seed: 4711,
    meta: {
      title: 'Prüfblatt',
      tags: ['Test'],
      authorId: 'u-1',
      createdAt: now,
      updatedAt: now,
    },
    language: { syllableOverrides: {} },
    setup: {
      output: 'paper',
      size: { width: 210, height: 297 },
      orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      duplex: false,
      lineWeight: 1,
      solutionColor: 'solution',
      placeValueColors: null,
      locale: 'de-DE',
      handDrawn: false,
      grid: { step: 5, visible: false },
    },
    styles: {
      defaultFont: { family: 'andika' },
      defaultFontSize: 14,
      textColor: '#1a1a1a',
    },
    frames: {},
    assets: {},
    groups: {},
    pages: [{ id: 'p-1', items, guides: [] }],
    ...overrides,
  };
}

/** Dokument über die API anlegen und die ID zurückgeben. */
export async function createDocumentViaApi(page: Page, document: unknown): Promise<string> {
  const response = await page.request.post('/api/documents', {
    headers: API_HEADERS,
    data: { document },
  });
  expect(response.status(), await response.text()).toBe(201);
  const body = (await response.json()) as { id: string };
  return body.id;
}

/** Druckansicht eines Dokuments öffnen und auf gezeichnete Schriften warten. */
export async function openPrintView(
  page: Page,
  documentId: string,
  variant: 'worksheet' | 'solution' = 'worksheet',
): Promise<void> {
  await page.goto(`/?druck=${documentId}${variant === 'solution' ? '&variante=loesung' : ''}`);
  await expect(page.getByTestId('druckansicht')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Zeilennummern und Messungen brauchen einen Frame.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
}

/** Minimale PNG-Datei (4 × 4 Pixel, blau) für Bildtests. */
/** Gültiges PNG, 8 × 4 Pixel, zweifarbig (für Prüfungen, die das Bild wirklich lesen). */
export const PHOTO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAAE0lEQVR4nGM4UWEDRxpIiIF6EgCXTSWBtbu0VAAAAABJRU5ErkJggg==',
  'base64',
);

export const TEST_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACESFdYAAAAFUlEQVR4nGNkYPjPgAQYGZAAVgYAHkAC/mPLaFAAAAAASUVORK5CYII=',
  'base64',
);

/** Bild mit Lizenzangaben hochladen und das Asset zurückgeben. */
export async function uploadTestImage(page: Page, name = 'Testbild') {
  const response = await page.request.post('/api/assets', {
    headers: API_HEADERS,
    multipart: {
      name,
      'license.spdx': 'CC0-1.0',
      'license.author': 'Testlehrkraft',
      'license.attributionRequired': 'false',
      file: { name: 'test.png', mimeType: 'image/png', buffer: TEST_PNG },
    },
  });
  expect([200, 201], await response.text()).toContain(response.status());
  const body = (await response.json()) as { asset: Record<string, unknown> };
  return body.asset;
}

/** Mit E-Mail und Passwort anmelden (Formular eindeutig angesprochen). */
export async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await openLoginForm(page);
  const form = page.locator('form[aria-label="Anmelden"]');
  await form.getByLabel('E-Mail').fill(email);
  await form.getByLabel('Passwort', { exact: true }).fill(password);
  await form.getByRole('button', { name: 'Anmelden', exact: true }).click();
}

/** Als Instanzbetreuung anmelden (Konten, Vorgabe V5). */
export async function signInAsAdmin(page: Page): Promise<string> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  const response = await page.request.post('/api/auth/login', {
    headers: API_HEADERS,
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.status(), await response.text()).toBe(200);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
  return ADMIN_EMAIL;
}

/** Feld über die Werkzeugleiste einfügen (nutzt deren Einstellungen). */
export async function insertFromToolbar(
  page: Page,
  label: string,
  variant?: string,
): Promise<void> {
  await insertTool(page, label, variant);
}

/** Visible properties use radio tiles; long lists still use a native select. */
export async function chooseProperty(
  scope: Page | Locator,
  label: string,
  value: string,
): Promise<void> {
  const choices = scope.getByRole('radiogroup', { name: label, exact: true });
  if (await choices.count()) await choices.locator(`[data-choice-value="${value}"]`).click();
  else await scope.getByLabel(label, { exact: true }).selectOption(value);
}

/** „Gesperrt“ in „Alle Einstellungen“ (Reiter „Lage“) umschalten. */
export async function toggleLocked(page: Page): Promise<void> {
  await withSettingsTab(page, 'Lage', () =>
    page.locator('.properties').getByText('Gesperrt', { exact: true }).click(),
  );
}

/** Teile eines Feldes, die über den Feldrand hinausragen (leer = alles im Feld). */
export async function fieldOverflow(page: Page): Promise<string[]> {
  return page
    .locator('.item')
    .first()
    .evaluate((item) => {
      const box = item.getBoundingClientRect();
      const tolerance = 2; // ≈ 0,5 mm bei 100 %
      const out: string[] = [];
      for (const element of item.querySelectorAll('.ab-field *')) {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const style = getComputedStyle(element);
        if (style.visibility === 'hidden') continue;
        // Nummern vor Listeneinträgen stehen außerhalb und würden abgeschnitten.
        if (
          element.tagName === 'LI' &&
          style.listStyleType !== 'none' &&
          style.listStylePosition === 'outside'
        )
          out.push('li-Nummer außerhalb');
        // Inline-Text: die Zeilenhöhe ist größer als die Glyphen – nur waagerecht prüfen.
        const inline = style.display === 'inline';
        if (
          rect.left < box.left - tolerance ||
          (!inline && rect.top < box.top - tolerance) ||
          rect.right > box.right + tolerance ||
          (!inline && rect.bottom > box.bottom + tolerance)
        )
          out.push(
            `${element.tagName.toLowerCase()}.${String(element.getAttribute('class') ?? '')}`,
          );
      }
      return [...new Set(out)];
    });
}
