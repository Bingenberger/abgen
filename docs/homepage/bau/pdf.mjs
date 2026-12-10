/* global document */
// Handbuch-PDF aus handbuch/druck.html: Playwright druckt zweimal – im ersten Durchgang werden die
// Seitenzahlen der Kapitel ermittelt (pdftotext) und ins Inhaltsverzeichnis geschrieben.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const FUSS = `<div style="width:100%;font-family:sans-serif;font-size:8pt;color:#6f6572;padding:0 18mm;display:flex;justify-content:space-between">
<span>abgen – Handbuch</span><span><span class="pageNumber"></span></span></div>`;

const DRUCK = {
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: FUSS,
  margin: { top: '16mm', bottom: '18mm', left: '0', right: '0' },
};

const normal = (t) => t.replace(/\s+/g, ' ').trim();

/** Seite (1-basiert), auf der jedes Kapitel beginnt: erste Zeile der Seite = Anfang des Titels. */
export function kapitelSeiten(seitenTexte, kapitel, abSeite = 0) {
  const ergebnis = {};
  for (const k of kapitel) {
    for (let i = abSeite; i < seitenTexte.length; i++) {
      const erste = normal(seitenTexte[i].split('\n').find((z) => z.trim()) ?? '');
      if (
        erste &&
        normal(k.titel).startsWith(erste) &&
        erste.length >= Math.min(8, k.titel.length)
      ) {
        ergebnis[k.slug] = i + 1;
        abSeite = i + 1;
        break;
      }
    }
  }
  return ergebnis;
}

export async function erzeugePdf(druckHtml, zielPdf, kapitel) {
  const browser = await chromium.launch();
  try {
    const seite = await browser.newPage();
    await seite.goto(pathToFileURL(druckHtml).href, { waitUntil: 'load' });
    await seite.evaluate(() => document.fonts.ready);
    const probe = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'handbuch-')), 'probe.pdf');
    await seite.pdf({ ...DRUCK, path: probe });
    const texte = execFileSync('pdftotext', ['-layout', probe, '-'], { encoding: 'utf8' }).split(
      '\f',
    );
    // Titelblatt und Inhaltsverzeichnis überspringen: Kapitel beginnen frühestens auf Seite 3.
    const seiten = kapitelSeiten(texte, kapitel, 2);
    const fehlend = kapitel.filter((k) => !seiten[k.slug]).map((k) => k.titel);
    if (fehlend.length) throw new Error(`PDF: Kapitelanfang nicht gefunden: ${fehlend.join(', ')}`);
    await seite.evaluate((s) => {
      for (const span of document.querySelectorAll('.seitenzahl'))
        span.textContent = String(s[span.dataset.kapitel]);
    }, seiten);
    fs.mkdirSync(path.dirname(zielPdf), { recursive: true });
    await seite.pdf({ ...DRUCK, path: zielPdf });
    return { seiten: texte.length - 1 };
  } finally {
    await browser.close();
  }
}
