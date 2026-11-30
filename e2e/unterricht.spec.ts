import { expect, test } from '@playwright/test';
import {
  createDocument,
  emptyRichText,
  solutionTargets,
  type TaskItem,
} from '../packages/model/src/index.js';
import { generateTask } from '../packages/generators/src/index.js';
import { defaultTaskConfig, defaultTaskSize, TASK_KINDS } from '../apps/web/src/state/factories.js';
import { API_HEADERS, createDocumentViaApi, signIn, uploadTestImage } from './helpers.js';

test('Umgewandelte beschriebene Lineaturen sitzen beim Laden und Zoomen auf der Grundlinie', async ({
  page,
}) => {
  await signIn(page);
  // Altes Format (Schemaversion 1): Lineatur mit eigenem Text.
  const document = createDocument({ seed: 4711 }) as unknown as Record<string, unknown> & {
    pages: { items: unknown[] }[];
  };
  document.schemaVersion = 1;
  document.pages[0]!.items = ['Mama', ''].map((text, index) => ({
    id: index === 0 ? 'filled' : 'empty',
    type: 'linedText' as const,
    x: 0,
    y: 20 + index * 65,
    width: 170,
    height: 48,
    rotation: 0,
    locked: false,
    grade: 1 as const,
    lineHeightPercent: 100,
    ratio: '1:2:1' as const,
    highlightMainRow: false,
    content: emptyRichText(text),
    effects: [],
  }));
  const id = await createDocumentViaApi(page, document);
  await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
  await page.goto('/');
  await expect(page.getByTestId('zoom')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Der Text liegt jetzt in einem eigenen Textfeld über der Lineatur.
  await expect(page.locator('[data-item-id="filled-text"]')).toContainText('Mama');
  await expect(page.locator('[data-item-id="empty-text"]')).toHaveCount(0);
  const distance = () =>
    page.evaluate(() => {
      const paragraph = document.querySelector('[data-item-id="filled-text"] .ab-paragraph')!;
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      paragraph.prepend(probe);
      const baseline = document
        .querySelector('[data-item-id="filled"] svg line[y1="9"]')!
        .getBoundingClientRect().top;
      const error = Math.abs(probe.getBoundingClientRect().top - baseline);
      probe.remove();
      return error;
    });
  await expect.poll(distance).toBeLessThan(2);
  await expect(page.locator('.ab-lined-text')).toHaveCount(0);
  await page.getByRole('button', { name: 'Vergrößern', exact: true }).click();
  await page.getByRole('button', { name: 'Vergrößern', exact: true }).click();
  await expect.poll(distance).toBeLessThan(2);
});

test('Unterrichtsvorlagen sind ohne Überlagerung und Beschnitt druckbar', async ({
  page,
}, testInfo) => {
  await signIn(page);
  for (const templateId of [
    'mathe-uebungsblatt',
    'zehneruebergang-20',
    'uhrzeiten-lesen',
    'lesen-regen',
  ]) {
    const response = await page.request.post('/api/documents/from-template', {
      headers: API_HEADERS,
      data: { templateId },
    });
    expect(response.status()).toBe(201);
    const { id } = (await response.json()) as { id: string };
    await page.goto(`/?druck=${id}&mode=both`);
    await expect(page.getByTestId('druckansicht')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    const problems = await page.locator('.ab-sheet').evaluateAll((sheets) =>
      sheets.flatMap((sheet) => {
        const header = sheet.querySelector('.ab-frame-header')?.getBoundingClientRect();
        return [...sheet.querySelectorAll<HTMLElement>('[data-item-id]')].flatMap((item, index) => {
          const box = item.getBoundingClientRect();
          const errors = [];
          if (header && box.top < header.bottom) errors.push('Kopfzeile überlagert');
          if (
            [...item.querySelectorAll<HTMLElement>('.ab-field')].some(
              (field) =>
                field.scrollHeight > field.clientHeight + 2 ||
                field.scrollWidth > field.clientWidth + 2,
            )
          )
            errors.push(
              `Feld ${index + 1}: Inhalt abgeschnitten (${[...item.querySelectorAll<HTMLElement>('.ab-field')].map((field) => `${field.clientWidth}/${field.scrollWidth} x ${field.clientHeight}/${field.scrollHeight}`).join(', ')})`,
            );
          return errors;
        });
      }),
    );
    await page.screenshot({ path: testInfo.outputPath(`${templateId}.png`), fullPage: true });
    expect(problems, templateId).toEqual([]);
    if (templateId === 'mathe-uebungsblatt') {
      const pdf = await page.request.post(`/api/documents/${id}/pdf`, {
        headers: API_HEADERS,
        data: { mode: 'both', variants: 2, reroll: true, jobSeed: 4711, bleed: false },
      });
      expect(pdf.status()).toBe(200);
      expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
    }
  }
});

test('Editor, Bildauswahl und Druckvorschau bleiben bedienbar', async ({ page }) => {
  await signIn(page);
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const response = await page.request.post('/api/documents/from-template', {
    headers: API_HEADERS,
    data: { templateId: 'mathe-uebungsblatt' },
  });
  const { id } = (await response.json()) as { id: string };
  await page.evaluate((value) => localStorage.setItem('abgen.lastDocument', value), id);
  await page.goto('/');
  await expect(page.getByTestId('zoom')).toBeVisible();
  await page.getByRole('button', { name: 'Drucken', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Drucken', exact: true })).toBeVisible();
  await expect(page.getByText('Bitte vor dem Drucken prüfen:', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'Schließen', exact: true }).click();
  const asset = await uploadTestImage(page);
  const document = createDocument({ seed: 4711 });
  document.assets[String(asset.id)] = asset as unknown as (typeof document.assets)[string];
  document.pages[0]!.items = [
    {
      id: 'bild',
      type: 'solutionImage',
      correctAssetId: String(asset.id),
      distractorAssetIds: [],
      x: 0,
      y: 20,
      width: 35,
      height: 35,
      rotation: 0,
      locked: false,
    },
  ];
  const imageId = await createDocumentViaApi(page, document);
  const { code } = (await (
    await page.request.post(`/api/documents/${imageId}/play-code`, {
      headers: API_HEADERS,
      data: { collectResults: false },
    })
  ).json()) as { code: string };
  await page.goto(`/play/${code}`);
  await page.getByRole('button', { name: /Bild wählen:/ }).click();
  await page
    .getByRole('dialog', { name: 'Bild auswählen', exact: true })
    .getByRole('button', { name: 'Testbild', exact: true })
    .click();
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByText('Alles richtig!', { exact: true })).toBeVisible();
});

test('Alle 31 Standardformate haben erreichbare digitale Antworten und sind richtig lösbar', async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  await signIn(page);
  const errors: string[] = [];
  const layoutProblems: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const { kind, label } of TASK_KINDS) {
    const document = createDocument({ seed: 4711, title: label });
    const item: TaskItem = {
      id: `audit-${kind}`,
      type: 'task',
      kind,
      mode: 'generated',
      config: defaultTaskConfig(kind),
      generator: { version: `${kind}@1.0.0`, reseed: 0 },
      resolved: [],
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      x: 0,
      y: 14,
      ...defaultTaskSize(kind),
      rotation: 0,
      locked: false,
    };
    item.resolved = generateTask(document, item).cells;
    document.pages[0]!.items = [item];
    const id = await createDocumentViaApi(page, document);
    const { code } = (await (
      await page.request.post(`/api/documents/${id}/play-code`, {
        headers: API_HEADERS,
        data: { collectResults: false },
      })
    ).json()) as { code: string };
    await page.goto(`/play/${code}`);
    await expect(page.getByTestId('player')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const targets = solutionTargets(document);
    await expect(page.locator('.player-answer'), label).toHaveCount(targets.length);
    const clipped = await page
      .locator('.player-sheet .ab-field')
      .evaluateAll((fields) =>
        fields
          .filter(
            (field) =>
              field.scrollHeight > field.clientHeight + 2 ||
              field.scrollWidth > field.clientWidth + 2,
          )
          .map(
            (field) =>
              `${field.className}: ${field.clientWidth}/${field.scrollWidth} x ${field.clientHeight}/${field.scrollHeight}`,
          ),
      );
    layoutProblems.push(...clipped.map((problem) => `${label}: ${problem}`));
    if (['money', 'phonicsTable', 'clock', 'multipleChoice'].includes(kind))
      await page.screenshot({ path: testInfo.outputPath(`${kind}.png`), fullPage: true });
    for (const target of targets) {
      const control = page.getByLabel(`Lösung ${target.slot ?? target.itemId}`, { exact: true });
      const value =
        target.format === 'payment'
          ? item.resolved
              .filter(
                (c) =>
                  c.slot.startsWith(`${target.slot!.split('.')[0]}.c`) && /\.c\d+$/.test(c.slot),
              )
              .map((c) => `${Number(c.value)} ct`)
              .join(' + ')
          : String(target.expected);
      if (target.options) await control.selectOption(value);
      else await control.fill(value);
    }
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await expect(page.locator('.player-message').first(), label).toContainText(
      targets.length ? 'Alles richtig!' : 'nichts zu prüfen',
    );
  }
  expect(errors).toEqual([]);
  expect(layoutProblems).toEqual([]);
});

test('Mehrseitiges Blatt, Kinderwechsel und Offline-Abgabe bleiben eindeutig', async ({
  page,
  context,
}) => {
  await signIn(page);
  const document = createDocument({ seed: 4711 });
  const solution = (id: string, answer: string) => ({
    id,
    type: 'solutionText' as const,
    x: 0,
    y: 20,
    width: 40,
    height: 10,
    rotation: 0,
    locked: false,
    answer,
    distractors: [],
    frame: 'box' as const,
    equalWidthOnPage: false,
  });
  document.pages[0]!.items = [solution('antwort-eins', '3')];
  document.pages.push({ id: 'zweite-seite', items: [solution('antwort-zwei', '4')], guides: [] });
  const id = await createDocumentViaApi(page, document);
  const { code } = (await (
    await page.request.post(`/api/documents/${id}/play-code`, {
      headers: API_HEADERS,
      data: { collectResults: true },
    })
  ).json()) as { code: string };
  await page.goto(`/play/${code}`);
  await page.getByLabel('Dein Kürzel').fill('Hase-7');
  await page.getByLabel('Lösung antwort-eins').fill('3');
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByText('Bei der Lehrkraft angekommen.', { exact: true })).toBeVisible();
  let result = await (await page.request.get(`/api/documents/${id}/submissions`)).json();
  expect(result.submissions[0].completed).toBe(false);
  await page.getByRole('button', { name: 'Noch einmal', exact: true }).click();
  await expect(page.getByText('Alles richtig!', { exact: true })).toHaveCount(0);
  await page.getByLabel('Lösung antwort-eins').fill('3');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Nächste Seite', exact: true }).click();
  await page.getByLabel('Lösung antwort-zwei').fill('4');
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByText(/Lokal gespeichert/)).toBeVisible();
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Bei der Lehrkraft angekommen.', { exact: true })).toBeVisible();
  result = await (await page.request.get(`/api/documents/${id}/submissions`)).json();
  expect(result.submissions[0].completed).toBe(true);
  expect(result.submissions[0].answers['antwort-zwei']).toBe('4');
  await page.getByRole('button', { name: 'Nächstes Kind', exact: true }).click();
  await page.getByLabel('Dein Kürzel').fill('Igel-2');
  await expect(page.getByLabel('Lösung antwort-eins')).toHaveValue('');
});
