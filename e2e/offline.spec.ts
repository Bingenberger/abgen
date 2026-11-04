import { expect, test } from '@playwright/test';
import { API_HEADERS, createDocumentViaApi, signIn, testDocument } from './helpers.js';

test('lädt den aufgeteilten Player nach einem Offline-Neustart und behält Antworten', async ({
  page,
  context,
}) => {
  await signIn(page);
  const id = await createDocumentViaApi(
    page,
    testDocument([
      {
        id: 'answer',
        type: 'solutionText',
        x: 0,
        y: 0,
        width: 50,
        height: 10,
        rotation: 0,
        locked: false,
        answer: 'Haus',
        distractors: [],
        frame: 'box',
        equalWidthOnPage: false,
      },
    ]),
  );
  const response = await page.request.post(`/api/documents/${id}/play-code`, {
    headers: API_HEADERS,
    data: {},
  });
  expect(response.status()).toBe(201);
  const { code } = (await response.json()) as { code: string };
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.goto(`/play/${code}`);
  await expect(page.getByTestId('player')).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.locator('.player-answer input').fill('Haus');
  // Alle geladenen Programmteile müssen im Cache liegen, bevor das Netz entfällt.
  await page.waitForFunction(async () => {
    const scripts = performance
      .getEntriesByType('resource')
      .filter((entry) => new URL(entry.name).pathname.endsWith('.js'));
    return (
      scripts.length > 0 &&
      (await Promise.all(scripts.map((entry) => caches.match(entry.name)))).every(Boolean)
    );
  });
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByTestId('player')).toBeVisible();
    await expect(page.locator('.player-answer input')).toHaveValue('Haus');
    await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Alles richtig');
  } finally {
    await context.setOffline(false);
  }
});
