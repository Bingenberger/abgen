import { expect, test } from '@playwright/test';
import { createDocument, emptyRichText } from '../packages/model/src/index.js';
import { API_HEADERS, createDocumentViaApi, signIn } from './helpers.js';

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

test('Editor und Druckvorschau bleiben bedienbar', async ({ page }) => {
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
});
