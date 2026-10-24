import { expect, type Page } from '@playwright/test';

/** mm → px bei 96 dpi (Zoom 100 %). */
export const PX_PER_MM = 96 / 25.4;

let counter = 0;

export function freshEmail(): string {
  counter += 1;
  return `test-${Date.now()}-${counter}@schule.example`;
}

export const TEST_PASSWORD = 'Arbeitsblatt-2026';

/** Konto anlegen und anmelden; der Cookie gilt auch im Browserkontext. */
export async function signIn(page: Page, email = freshEmail()): Promise<string> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  const response = await page.request.post('/api/auth/register', {
    data: { email, password: TEST_PASSWORD, displayName: 'Testlehrkraft' },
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

/** Feld über das Menü einfügen. */
export async function insertField(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Einfügen', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Feld einfügen' }).click();
}

/** Lage und Größe der Auswahl aus dem Eigenschaften-Panel lesen (mm). */
export async function readShape(page: Page) {
  const value = async (label: string) =>
    Number.parseFloat(
      ((await page.getByLabel(`${label} in mm`).inputValue()) || '0').replace(',', '.'),
    );
  return {
    x: await value('X'),
    y: await value('Y'),
    width: await value('Breite'),
    height: await value('Höhe'),
  };
}

export async function setShape(page: Page, label: string, mm: number): Promise<void> {
  const field = page.getByLabel(`${label} in mm`);
  await field.fill(String(mm).replace('.', ','));
  await field.blur();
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
