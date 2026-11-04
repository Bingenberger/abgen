// Local browser acceptance against the accepted standalone fixture.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire('/app/apps/server/package.json');
const { chromium, webkit } = require('playwright');
async function signedIn(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(fixture.origin);
  await page.getByLabel('E-Mail', { exact: true }).fill(fixture.email);
  await page.getByLabel('Passwort', { exact: true }).fill(fixture.password);
  assert.equal(
    await page.getByRole('button', { name: 'Neues Konto anlegen', exact: true }).count(),
    0,
    'closed registration absent in UI',
  );
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await page.locator('.document-card').first().waitFor();
  return { context, page };
}
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
try {
  const a = await signedIn(browser),
    b = await signedIn(browser);
  for (const client of [a, b]) {
    await client.page.locator('.document-card').first().click();
    await client.page.getByLabel('Gemeinsam bearbeiten', { exact: true }).check();
    await client.page.locator('.collab-bar[data-status="verbunden"]').waitFor();
  }
  const title = 'Synthetic browser collaboration';
  await a.page.getByLabel('Titel', { exact: true }).fill(title);
  await b.page.waitForFunction(
    (expected) => document.querySelector('input[aria-label="Titel"]')?.value === expected,
    title,
  );
  console.log(
    'PASS Chromium personal login and two real editor peers synchronize after server handshake',
  );
  await a.page.getByLabel('Titel', { exact: true }).fill('Synthetic restart durable');
  await b.page.waitForFunction(
    () =>
      document.querySelector('input[aria-label="Titel"]')?.value === 'Synthetic restart durable',
  );
  await a.page.waitForTimeout(2500);
  await a.context.close();
  await b.context.close();
  const c = await signedIn(browser);
  await c.page.locator('.document-card').first().click();
  await c.page.getByLabel('Gemeinsam bearbeiten', { exact: true }).check();
  await c.page.locator('.collab-bar[data-status="verbunden"]').waitFor();
  assert.equal(
    await c.page.getByLabel('Titel', { exact: true }).inputValue(),
    'Synthetic restart durable',
  );
  console.log('PASS new browser session loads committed document after previous peers depart');
  await c.context.close();
} finally {
  await browser.close();
}
const safari = await webkit.launch();
try {
  const client = await signedIn(safari);
  await client.page.locator('.document-card').first().click();
  await client.page.getByLabel('Gemeinsam bearbeiten', { exact: true }).check();
  await client.page.locator('.collab-bar[data-status="verbunden"]').waitFor();
  console.log('PASS WebKit personal login and native editor collaboration handshake');
  await client.context.close();
} finally {
  await safari.close();
}
