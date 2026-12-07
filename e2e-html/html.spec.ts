import { readFile, writeFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import {
  expect,
  fakeImageServices,
  HTML_URL,
  insertExercise,
  openApp,
  openNewDocument,
  openPages,
  pasteText,
  runCommand,
  storedZip,
  test,
} from './helpers.js';

const save = async (page: Page) => {
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('save-state')).toHaveText('Gespeichert');
};

test.describe('HTML-Fassung über file://', () => {
  test('(a) startet ohne Anmeldung mit dem Hinweis auf die Sicherung', async ({ page }) => {
    await openApp(page);
    await expect(page.getByRole('region', { name: 'Sicherung' })).toContainText(
      'Deine Blätter liegen nur in diesem Browser.',
    );
    await expect(page.getByRole('button', { name: 'Abmelden' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Konten' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Schulbibliothek' })).toHaveCount(0);
  });

  test('(b) Text und Übung bleiben nach dem Neuladen erhalten', async ({ page }) => {
    await openNewDocument(page);
    await insertExercise(page, 'operations');
    await page.keyboard.press('Escape');
    await pasteText(page, 'Hallo Klasse');
    await expect(page.locator('.item-text')).toContainText(['Hallo Klasse']);
    await save(page);

    await page.reload();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item-task')).toHaveCount(1);
    await expect(page.locator('.item-text')).toContainText(['Hallo Klasse']);
  });

  test('(c) .ablatt mit zwei Seiten herunterladen und wieder einlesen', async ({ page }) => {
    await openNewDocument(page);
    await openPages(page);
    await page.getByRole('button', { name: 'Neue Seite' }).click();
    await expect(page.getByTestId('page-indicator')).toHaveText('Seite 2 / 2');
    await page.keyboard.press('Escape');
    await pasteText(page, 'Rückseite');
    await expect(page.locator('.sheet.is-active .item-text')).toHaveCount(1);

    const download = page.waitForEvent('download');
    await runCommand(page, 'Als Datei herunterladen (.ablatt)');
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.ablatt$/);
    const path = await file.path();

    await page.getByRole('button', { name: 'Zur Übersicht' }).click();
    await page.getByLabel('Arbeitsblatt einlesen').setInputFiles(path);
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.getByTestId('page-indicator')).toHaveText(/\/ 2$/);
    await expect(page.locator('.item-text')).toContainText(['Rückseite']);
  });

  test('(d) Sicherung aller Blätter in einem anderen Browser einlesen', async ({
    page,
    browser,
  }) => {
    await openNewDocument(page);
    await page.getByLabel('Titel').fill('Gesichertes Blatt');
    await save(page);
    await page.getByRole('button', { name: 'Zur Übersicht' }).click();

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Alle Blätter sichern' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^abgen-sicherung-\d{4}-\d{2}-\d{2}\.zip$/);
    const path = await file.path();

    const other = await browser.newContext();
    const fresh = await other.newPage();
    await fakeImageServices(fresh);
    await openApp(fresh);
    await expect(fresh.getByText('Gesichertes Blatt')).toHaveCount(0);
    await fresh.getByLabel('Sicherung einlesen').setInputFiles(path);
    await expect(fresh.getByRole('status')).toContainText('1 Blatt und 0 Vorlagen eingelesen.');
    await expect(fresh.getByText('Gesichertes Blatt')).toBeVisible();
    await other.close();
  });

  test('(e) Bildersuche mit Datenschutzhinweis; das Bild bleibt nach dem Neuladen', async ({
    page,
  }) => {
    await openNewDocument(page);
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Bilder' })
      .click();
    await page.locator('.palette-tile', { hasText: 'Bild suchen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Bild einfügen' });
    await expect(dialog).toContainText('verbindet sich dein Browser direkt');
    await dialog.getByRole('button', { name: 'Verstanden' }).click();
    await dialog.getByLabel('In ARASAAC suchen').fill('Hund');
    await dialog.getByRole('button', { name: 'Suchen' }).click();
    const tile = dialog.getByRole('button', { name: 'Hund' });
    await expect(tile.locator('img')).toHaveAttribute('src', /^https:\/\/static\.arasaac\.org\//);
    await tile.click();
    await expect(page.locator('.item-image')).toHaveCount(1);

    // Schulgalerie: Suche und Übernahme direkt aus dem Browser
    await page
      .getByRole('navigation', { name: 'Federmäppchen' })
      .getByRole('button', { name: 'Bilder' })
      .click();
    await page.locator('.palette-tile', { hasText: 'Bild suchen' }).click();
    await dialog.getByRole('tab', { name: 'Schulgalerie' }).click();
    await dialog.getByRole('button', { name: 'Suchen' }).click();
    const hat = dialog.getByRole('button', { name: 'Zylinderhut' });
    await expect(hat.locator('img')).toHaveAttribute(
      'src',
      /^https:\/\/bilder\.gsndk\.de\/media\//,
    );
    await hat.click();
    await expect(page.locator('.item-image')).toHaveCount(2);
    await save(page);

    await page.reload();
    await expect(page.getByTestId('zoom')).toBeVisible();
    const image = page.locator('.item-image img, .item-image image').first();
    await expect(image).toBeVisible();
    expect(
      await image.evaluate((node) => node.getAttribute('src') ?? node.getAttribute('href')),
    ).toMatch(/^blob:/);
  });

  test('(f) Drucken über den Druckdialog des Browsers', async ({ page }) => {
    await page.addInitScript(() => {
      const record = window as unknown as { printed: number[] };
      record.printed = [];
      window.print = () => {
        record.printed.push(document.querySelectorAll('#print-root .ab-sheet').length);
        setTimeout(() => window.dispatchEvent(new Event('afterprint')), 0);
      };
    });
    await openNewDocument(page);
    await page.getByRole('button', { name: 'Drucken', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Drucken' });
    await dialog.getByLabel('Arbeitsblatt und Lösungsblatt').check();
    await dialog.getByRole('button', { name: 'Drucken …' }).click();
    await expect(dialog).toContainText('Skalierung „100 %“');
    await dialog.getByRole('button', { name: 'Verstanden' }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { printed: number[] }).printed))
      .toEqual([2]);
    await expect(page.locator('#print-root')).toHaveCount(0);
  });

  test('(g) Tafelbild in neuem Tab; keine Funktionen, die einen Server brauchen', async ({
    page,
  }) => {
    await openNewDocument(page);
    await page.getByLabel('Titel').fill('Tafeltest');
    await save(page);

    await page.getByRole('button', { name: 'Menü', exact: true }).click();
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: /Fassungen/ })).toHaveCount(0);
    const [board] = await Promise.all([
      page.context().waitForEvent('page'),
      menu.getByRole('menuitem', { name: 'Tafelbild öffnen' }).click(),
    ]);
    await expect(board).toHaveURL(
      new RegExp(`^${HTML_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\?tafel=`),
    );
    await expect(board.getByTestId('tafelbild')).toBeVisible();
    await board.close();

    await page.locator('.editor-header').getByRole('button', { name: 'Teilen' }).click();
    const share = page.getByRole('dialog', { name: 'Teilen' });
    await expect(share.getByRole('link', { name: 'Tafelbild öffnen' })).toBeVisible();
    await expect(share.getByRole('button', { name: 'Neuen Link anlegen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /gemeinsam/i })).toHaveCount(0);
  });

  test('(i) Anleitung für KI-Assistenten: herunterladen und ihr Beispiel einlesen', async ({
    page,
  }, testInfo) => {
    await openNewDocument(page);
    const help = page.getByRole('dialog', { name: 'Hilfe' });
    await expect(async () => {
      await page.keyboard.press('F1');
      await expect(help).toBeVisible({ timeout: 1000 });
    }).toPass();
    const download = page.waitForEvent('download');
    await help.getByRole('button', { name: 'Anleitung herunterladen' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('abgen-ki-anleitung.md');
    const guide = await readFile(await file.path(), 'utf8');
    expect(guide.startsWith('# abgen: Arbeitsblätter als `.ablatt` bauen')).toBe(true);
    await help.getByRole('button', { name: 'Schließen' }).click();

    // Das erste Beispiel so einlesen, wie eine KI es abliefern würde.
    const fence = '```json ablatt-beispiel';
    const start = guide.indexOf(fence) + fence.length;
    const document = guide.slice(start, guide.indexOf('\n```', start));
    const path = testInfo.outputPath('beispiel.ablatt');
    await writeFile(
      path,
      storedZip({
        'manifest.json': JSON.stringify({
          format: 'ablatt',
          version: 1,
          title: 'Beispiel',
          createdAt: '2026-12-04T08:00:00.000Z',
          generator: 'KI-Assistent',
        }),
        'document.json': document,
      }),
    );
    await page.getByRole('button', { name: 'Zur Übersicht' }).click();
    await page.getByLabel('Arbeitsblatt einlesen').setInputFiles(path);
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.ab-syllable').first()).toBeVisible();
    await expect(page.locator('.ab-gap').first()).toBeVisible();
  });

  test('(j) Arbeitsblatt über einen Link öffnen (?oeffnen=)', async ({ page }) => {
    // Datei bauen: über den Export eines Blatts
    await openNewDocument(page);
    await pasteText(page, 'Aus dem Netz');
    await expect(page.locator('.item-text')).toHaveCount(1);
    const download = page.waitForEvent('download');
    await runCommand(page, 'Als Datei herunterladen (.ablatt)');
    const bytes = await readFile(await (await download).path());

    await page.route('https://material.example/**', (route) =>
      route.fulfill({ body: bytes, headers: { 'Access-Control-Allow-Origin': '*' } }),
    );
    page.once('dialog', (dialog) => {
      expect(dialog.message()).toContain('material.example');
      void dialog.accept();
    });
    await page.goto(
      `${HTML_URL}?oeffnen=${encodeURIComponent('https://material.example/hefte/Heft01.ablatt')}`,
    );
    await expect(page.getByTestId('zoom')).toBeVisible();
    await expect(page.locator('.item-text')).toContainText(['Aus dem Netz']);
    expect(page.url()).not.toContain('oeffnen');

    // Ohne Erlaubnis des Servers: verständliche Meldung, Übersicht bleibt
    await page.route('https://material.example/**', (route) => route.abort());
    page.once('dialog', (dialog) => void dialog.accept());
    await page.goto(
      `${HTML_URL}?oeffnen=${encodeURIComponent('https://material.example/fehlt.ablatt')}`,
    );
    await expect(page.getByRole('alert')).toContainText('ließ sich nicht laden');
    await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
  });

  test('(k) Ordner: anlegen, Blatt hineinlegen, bleibt nach dem Neuladen', async ({ page }) => {
    await openNewDocument(page);
    await page.getByLabel('Titel').fill('Im Ordner');
    await save(page);
    await runCommand(page, 'Zur Übersicht');

    const path = page.getByRole('navigation', { name: 'Ordnerpfad' });
    page.once('dialog', (dialog) => void dialog.accept('Deutsch'));
    await path.getByRole('button', { name: 'Neuer Ordner' }).click();
    await page.getByRole('button', { name: 'Im Ordner verschieben' }).click();
    const picker = page.getByRole('dialog', { name: '„Im Ordner“ verschieben' });
    await picker.getByLabel('Deutsch').check();
    await picker.getByRole('button', { name: 'Hierhin' }).click();
    await expect(page.getByRole('button', { name: 'Ordner Deutsch öffnen' })).toContainText('1');
    // Oben liegt kein Blatt mehr – trotzdem nicht der Leerzustand für Neulinge.
    await expect(page.getByText('Hier beginnt dein nächstes Arbeitsblatt')).toHaveCount(0);

    await page.reload();
    await page.getByRole('button', { name: 'Ordner Deutsch öffnen' }).click();
    await expect(
      page.locator('.document-grid').getByText('Im Ordner', { exact: true }),
    ).toBeVisible();
  });
});
