import { expect, test, type Page } from '@playwright/test';
import { clickPaletteTile, signInWithDocument, TEST_PNG, uploadTestImage } from './helpers.js';

/** Wortlisten-Werkstatt (Dezember 2026). */

async function openWorkshop(page: Page) {
  await clickPaletteTile(page, 'Wortlisten');
  const dialog = page.getByRole('dialog', { name: 'Wortlisten' });
  await expect(dialog).toBeVisible();
  return dialog;
}

const hits = (dialog: ReturnType<Page['getByRole']>) =>
  dialog.getByRole('region', { name: 'Treffer' }).getByRole('checkbox');
const hit = (dialog: ReturnType<Page['getByRole']>, word: string) =>
  dialog
    .getByRole('region', { name: 'Treffer' })
    .getByRole('checkbox', { name: word, exact: true });

test.describe('Wortlisten-Werkstatt', () => {
  test.beforeEach(async ({ page }) => {
    await signInWithDocument(page);
  });

  test('NRW gewählt, Filter kombinierbar, Quelle sichtbar', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await expect(dialog.getByLabel('Liste', { exact: true })).toHaveValue('nrw');
    await expect(dialog.getByText('533 Treffer')).toBeVisible();
    await expect(dialog.getByRole('link', { name: /QUA-LiS/ })).toBeVisible();

    await dialog.getByLabel('Enthält alle von').fill('ie');
    await expect(hits(dialog).first()).toBeVisible();
    for (const word of await hits(dialog).evaluateAll((boxes) =>
      boxes.map((box) => box.getAttribute('aria-label') ?? ''),
    ))
      expect(word.toLowerCase()).toContain('ie');

    await dialog.getByLabel('Großschreibung', { exact: true }).selectOption('only');
    await expect(hit(dialog, 'Dieb')).toBeVisible();
    await expect(hit(dialog, 'die')).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Filter zurücksetzen' }).click();
    await dialog.getByLabel('Nur aus diesen Buchstaben').fill('m a l e n');
    await expect(hit(dialog, 'malen')).toBeVisible();
    await expect(hit(dialog, 'Mama')).toBeVisible();
    await expect(hit(dialog, 'Maus')).toHaveCount(0);
  });

  test('Auswahl als eigene Liste speichern und wieder wählen', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Enthält alle von').fill('ie');
    await hit(dialog, 'Dieb').check();
    await hit(dialog, 'Brief').check();
    await expect(dialog.getByText('2 ausgewählt')).toBeVisible();

    await dialog.getByLabel('Name für die Auswahl').fill('ie-Wörter');
    await dialog.getByRole('button', { name: 'Als eigene Liste speichern' }).click();
    await dialog
      .getByLabel('Liste', { exact: true })
      .selectOption({ label: 'Eigene: ie-Wörter (2)' });
    await expect(dialog.getByText('2 Treffer')).toBeVisible();
  });

  test('neue eigene Liste aus eingefügten Wörtern', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByRole('button', { name: 'Neue Liste' }).click();
    await dialog.getByLabel('Name der Liste').fill('Tiere');
    await dialog.getByLabel('Wörter der Liste').fill('Hund, Katze\nMaus');
    await dialog.getByRole('button', { name: 'Liste anlegen' }).click();
    await expect(dialog.getByLabel('Liste', { exact: true })).toHaveValue('own:Tiere');
    await expect(dialog.getByText('3 Treffer')).toBeVisible();
  });

  test('Bundesländer wählbar, Kennzeichen der Liste filtern', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Liste', { exact: true }).selectOption('be');
    await expect(dialog.getByText('696 Treffer')).toBeVisible();
    await dialog.getByRole('checkbox', { name: 'Klasse 1/2' }).check();
    await expect(dialog.getByText('299 Treffer')).toBeVisible();
  });

  test('Bilder holen: je Wort ein Treffer, „kein Bild“, einzeln und alle aufs Blatt', async ({
    page,
  }) => {
    const asset = await uploadTestImage(page, 'Dieb');
    const asked: string[][] = [];
    await page.route('**/api/images/first', async (route) => {
      const { words } = route.request().postDataJSON() as { words: string[] };
      asked.push(words);
      await route.fulfill({
        json: {
          items: words.map((word) =>
            word === 'Brief'
              ? { word, source: null, image: null }
              : {
                  word,
                  source: 'bildwort',
                  image: {
                    id: word,
                    title: word,
                    thumb: `https://symbole.urff.app/files/${word}.png`,
                    full: `https://symbole.urff.app/files/${word}.svg`,
                  },
                },
          ),
        },
      });
    });
    await page.route('**/api/images/preview?*', (route) =>
      route.fulfill({ body: TEST_PNG, contentType: 'image/png' }),
    );
    let imports = 0;
    await page.route('**/api/images/import', async (route) => {
      imports += 1;
      await route.fulfill({ status: 201, json: { asset } });
    });

    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Enthält alle von').fill('ie');
    for (const word of ['Dieb', 'Brief', 'Ziege']) await hit(dialog, word).check();
    await dialog.getByRole('button', { name: 'Bilder holen' }).click();

    const pictures = dialog.getByRole('region', { name: 'Bilder zur Auswahl' });
    await expect(pictures.getByText('2 von 3 Wörtern mit Bild')).toBeVisible();
    await expect(pictures.getByRole('img', { name: 'Dieb' })).toHaveAttribute(
      'src',
      /^\/api\/images\/preview\?/,
    );
    await expect(pictures.getByText('kein Bild')).toBeVisible();
    expect(asked).toEqual([['Dieb', 'Brief', 'Ziege']]);

    await pictures.getByRole('button', { name: 'Dieb aufs Blatt' }).click();
    await expect(pictures.getByText('Ein Bild ist auf dem Blatt.')).toBeVisible();
    await pictures.getByRole('button', { name: 'Alle aufs Blatt' }).click();
    await expect(pictures.getByText('2 Bilder sind auf dem Blatt.')).toBeVisible();
    // „Dieb“ war schon übernommen: nur „Ziege“ wird neu geholt.
    expect(imports).toBe(2);

    // Zurück und wieder hin: gemerkte Treffer werden nicht neu gesucht.
    await pictures.getByRole('button', { name: '← Zurück zu den Wörtern' }).click();
    await dialog.getByRole('button', { name: 'Bilder holen' }).click();
    await expect(pictures.getByText('2 von 3 Wörtern mit Bild')).toBeVisible();
    expect(asked).toHaveLength(1);

    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await expect(page.locator('.item-image')).toHaveCount(3);
  });

  test('Übung erstellen: Wortsuche und Silbenrätsel mit den ausgewählten Wörtern', async ({
    page,
  }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Enthält alle von').fill('ie');
    for (const word of ['Dieb', 'Brief', 'Ziege']) await hit(dialog, word).check();
    await dialog.getByLabel('Übung erstellen').selectOption({ label: 'Wortsuche' });
    await expect(dialog).toBeHidden();
    await expect(page.locator('.item-wordSearch')).toHaveCount(1);
    await expect(page.locator('.ab-wordsearch-words')).toContainText('DIEB');
    await expect(page.locator('.ab-wordsearch-words')).toContainText('ZIEGE');

    // Die Auswahl bleibt für die nächste Übung erhalten.
    await clickPaletteTile(page, 'Wortlisten');
    await expect(dialog.getByText('3 ausgewählt')).toBeVisible();
    await dialog.getByLabel('Übung erstellen').selectOption({ label: 'Schüttelwörter' });
    await expect(page.locator('.item-letterCloud')).toHaveCount(3);
  });

  test('Übung erstellen: Lückenwörter mit den Buchstaben aus dem Filter', async ({ page }) => {
    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Enthält alle von').fill('ie');
    for (const word of ['Dieb', 'Brief']) await hit(dialog, word).check();
    await dialog.getByLabel('Übung erstellen').selectOption({ label: 'Lückenwörter' });
    await expect(dialog).toBeHidden();
    await expect(page.locator('.item-task .ab-gap-word')).toHaveCount(2);
    await expect(page.locator('.item-task [data-slot="w0.p0"]')).toHaveText('D');
    // Im Editor ist die Lösung sichtbar: die Lücke ist „ie“.
    await expect(page.locator('.item-task [data-slot="w0.p1"]')).toHaveText('ie');
  });

  test('Übung erstellen: Wort und Bild verbinden holt die Bilder und lässt Wörter ohne Bild weg', async ({
    page,
  }) => {
    const asset = await uploadTestImage(page, 'Dieb');
    await page.route('**/api/images/first', async (route) => {
      const { words } = route.request().postDataJSON() as { words: string[] };
      await route.fulfill({
        json: {
          items: words.map((word) =>
            word === 'Brief'
              ? { word, source: null, image: null }
              : {
                  word,
                  source: 'arasaac',
                  image: {
                    id: word,
                    title: word,
                    thumb: 'https://x/t.png',
                    full: 'https://x/f.png',
                  },
                },
          ),
        },
      });
    });
    await page.route('**/api/images/import', (route) =>
      route.fulfill({ status: 201, json: { asset } }),
    );

    const dialog = await openWorkshop(page);
    await dialog.getByLabel('Enthält alle von').fill('ie');
    for (const word of ['Dieb', 'Brief', 'Ziege']) await hit(dialog, word).check();
    await dialog.getByLabel('Übung erstellen').selectOption({ label: 'Wort und Bild verbinden' });
    await expect(dialog).toBeHidden();
    const field = page.locator('.item-task .ab-match');
    await expect(field.locator('image')).toHaveCount(2);
    await expect(field).toContainText('Ziege');
    await expect(field).not.toContainText('Brief');
  });
});
