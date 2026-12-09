
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { allocateGroups } from '../../src/tools/lose-und-gruppen/model';
const links: { titel: string; url: string }[] = JSON.parse(readFileSync(new URL('../../data/links.json', import.meta.url), 'utf8'));

type ToolName = 'Visueller Timer' | 'Auftragsanzeige' | 'Lose & Gruppen' | 'Linksammlung';

async function openTool(page: Page, name: ToolName) {
  const navigation = page.getByRole('navigation', { name: 'Werkzeuge' });
  if (await navigation.isVisible()) {
    await navigation.getByRole('button', { name, exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Werkzeuge öffnen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(name) }).click();
  }
}

async function edit(page: Page) {
  await page.getByRole('button', { name: 'Zur Bearbeitung' }).click();
}

async function addNames(page: Page, names: string[]) {
  await page.getByLabel('Namen hinzufügen, ein Name pro Zeile').fill(names.join('\n'));
  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
}

const names = Array.from({ length: 24 }, (_, i) => 'Mustername ' + (i + 1));
const atNine = new Date('2026-12-09T09:00:00+01:00');

function stageText(page: Page) {
  return page.locator('.assignment-projection .assignment-text').first();
}

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => ({
    horizontal: document.documentElement.scrollWidth - innerWidth,
    vertical: document.documentElement.scrollHeight - innerHeight,
  }))).toEqual({ horizontal: 0, vertical: 0 });
}

test('Unterrichtsbeginn, Mitternacht, Menüfokus und dauerhaftes Farbschema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-09T23:59:50+01:00') });
  await page.goto('./');
  const menu = page.getByRole('dialog');
  const opener = page.getByRole('button', { name: 'Werkzeuge öffnen' });
  await expect(page.locator('.clock-time')).toHaveText('23:59');
  await expect(page.locator('.clock-date')).toHaveText('Mittwoch, 9. Dezember 2026');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(menu).toBeHidden();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await opener.click();
  await page.mouse.click(12, 150);
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
  await page.clock.fastForward(11_000);
  await expect(page.locator('.clock-time')).toHaveText('00:00');
  await expect(page.locator('.clock-date')).toHaveText('Donnerstag, 10. Dezember 2026');
  await page.getByRole('button', { name: 'Dunkelmodus' }).click();
  await openTool(page, 'Lose & Gruppen');
  await addNames(page, ['Jördis']);
  await page.reload();
  await expect(page.locator('.clock-time')).toHaveText('00:00');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(menu).toBeHidden();
  await openTool(page, 'Lose & Gruppen');
  await expect(page.locator('.roster-row')).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['tafelzeit-farbschema']);
});

test('Arbeitsphase mit laufendem Timer, Auftrag, Pause, Gong und Ablauf', async ({ page }) => {
  await page.addInitScript(() => {
    (window as Window & { gongCount?: number }).gongCount = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      (window as Window & { gongCount: number }).gongCount++;
      return start.apply(this, args);
    };
  });
  await page.clock.install({ time: atNine });
  await page.clock.pauseAt(new Date(atNine.getTime() + 1_000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await openTool(page, 'Visueller Timer');
  const tone = page.getByRole('button', { name: 'Timer-Gong' });
  await expect(tone).toHaveAttribute('aria-pressed', 'false');
  const sample = page.waitForResponse((response) => response.url().endsWith('.wav'));
  await tone.click();
  expect((await sample).ok()).toBe(true);
  await page.getByRole('button', { name: '5 Min.', exact: true }).click();
  await page.getByRole('button', { name: 'Starten', exact: true }).click();
  await page.clock.fastForward(15_000);
  await openTool(page, 'Auftragsanzeige');
  const task = 'Lies den Text.\n\nMarkiere zwei Fragen.\nVergleicht eure Ergebnisse.';
  await page.getByLabel('Überschrift').fill('Forscherstunde');
  await page.getByLabel('Arbeitsauftrag').fill(task);
  await page.getByRole('radio', { name: 'Partnerarbeit' }).check();
  await expect(page.locator('.assignment-preview .assignment-text')).toHaveText(task);
  await page.getByRole('button', { name: 'Auftrag anzeigen' }).click();
  expect(await stageText(page).textContent()).toBe(task);
  await expect(page.locator('.assignment-projection .social-badge')).toHaveText('Partnerarbeit');
  const timerPill = page.getByRole('button', { name: 'Laufender Timer – Zum Timer wechseln' });
  await expect(timerPill).toHaveText('04:45');
  await page.clock.fastForward(30_000);
  await expect(timerPill).toHaveText('04:15');
  await timerPill.click();
  const timer = page.getByRole('timer');
  await expect(timer).toHaveText('04:15');
  await page.getByRole('button', { name: 'Pausieren' }).click();
  await page.clock.fastForward(60_000);
  await expect(timer).toHaveText('04:15');
  await openTool(page, 'Auftragsanzeige');
  await expect(page.getByLabel('Arbeitsauftrag')).toHaveValue(task);
  await openTool(page, 'Visueller Timer');
  await page.getByRole('button', { name: 'Fortsetzen' }).click();
  await page.clock.fastForward(256_000);
  await expect(timer).toHaveText('00:00');
  await expect(page.getByText('Zeit ist um').filter({ visible: true })).toBeVisible();
  const gongCount = () => page.evaluate(() => (window as Window & { gongCount: number }).gongCount);
  await expect.poll(gongCount).toBe(1);
  await page.clock.fastForward(60_000);
  expect(await gongCount()).toBe(1);
  await page.getByRole('button', { name: 'Zurücksetzen' }).click();
  await expect(timer).toHaveText('05:00');
  await page.getByLabel('Minuten', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Sekunden erhöhen' }).click();
  await expect(timer).toHaveText('02:01');
});

test('Langer Auftrag ist seitenweise vollständig und bleibt bei Größenänderung lesbar', async ({ page }) => {
  await page.goto('./');
  await openTool(page, 'Auftragsanzeige');
  const text = 'Beobachte sorgfältig und halte die wichtigsten Ergebnisse fest. '.repeat(65) + 'ÄÖü'.repeat(220);
  await page.getByLabel('Arbeitsauftrag').fill(text);
  await page.getByRole('button', { name: 'Auftrag anzeigen' }).click();
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByText(/^Seite 1 von \d+$/)).toBeVisible();
  const fragments: string[] = [];
  const next = page.getByRole('button', { name: 'Nächste Seite' });
  while (true) {
    fragments.push((await stageText(page).textContent())!);
    expect(await stageText(page).evaluate((element) => {
      const area = element.parentElement!;
      return element.getBoundingClientRect().height <= area.getBoundingClientRect().height &&
        area.scrollWidth <= area.clientWidth + 1 &&
        parseFloat(getComputedStyle(element).fontSize) >= 24;
    })).toBe(true);
    expect(fragments.length).toBeLessThan(80);
    if (await next.getAttribute('aria-disabled') === 'true') break;
    await page.keyboard.press('ArrowRight');
  }
  expect(fragments.join('')).toBe(text);
  await page.keyboard.press('ArrowLeft');
  await expect(stageText(page)).toHaveText(fragments.at(-2)!);
  await page.setViewportSize({ width: 1440, height: 810 });
  await expectNoOverflow(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Auftrag anzeigen' })).toBeFocused();
  await expect(page.getByLabel('Arbeitsauftrag')).toHaveValue(text);
});

test('UTF-8-Import, Vorschau, Ergänzen, Ersetzen, Export und Ziehen nach Anwesenheit', async ({ page }) => {
  await page.goto('./');
  await openTool(page, 'Lose & Gruppen');
  await addNames(page, ['Fina']);
  const content = '\uFEFF  Jördis \r\n\r\nLio\r\n Lio \nÖzge\n';
  const file = { name: 'musterklasse.txt', mimeType: 'text/plain', buffer: Buffer.from(content) };
  await page.locator('#roster-file').setInputFiles(file);
  const dialog = page.getByRole('dialog', { name: 'Namensliste importieren' });
  await expect(dialog.locator('li')).toHaveText(['Jördis', 'Lio', 'Lio', 'Özge']);
  await dialog.getByRole('button', { name: 'Ergänzen' }).click();
  await expect(page.locator('.roster-row')).toHaveCount(5);
  await page.locator('#roster-file').setInputFiles(file);
  await dialog.getByRole('button', { name: 'Ersetzen' }).click();
  await expect(page.locator('.roster-row')).toHaveCount(4);
  await page.getByRole('button', { name: 'Abwesend: Jördis' }).click();
  await expect(page.getByRole('button', { name: 'Abwesend: Jördis' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Name 4').fill('Özge Ünal');
  await page.getByLabel('Name 4').press('Tab');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportieren' }).click();
  expect(await readFile((await (await download).path())!, 'utf8')).toBe('Jördis\nLio\nLio\nÖzge Ünal\n');
  await page.getByRole('checkbox', { name: 'Ohne Wiederholung bis Rundenende' }).check();
  await page.getByLabel('Anzahl der Namen').fill('3');
  await page.getByRole('button', { name: 'Jetzt ziehen' }).click();
  expect((await page.locator('.result-slot.revealed').allTextContents()).sort()).toEqual(['Lio', 'Lio', 'Özge Ünal']);
  await edit(page);
  await expect(page.getByText('0 von 3 noch im Los')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jetzt ziehen' })).toBeDisabled();
  await page.getByRole('button', { name: 'Neue Runde starten' }).click();
  await expect(page.getByText('3 von 3 noch im Los')).toBeVisible();
});

test('Gruppen für 23 von 24 Kindern bleiben beim Überspringen und Werkzeugwechsel identisch', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    let calls = 0;
    Math.random = () => calls++ < 22 ? .48 : .12;
  });
  await page.clock.install({ time: atNine });
  await page.goto('./');
  await openTool(page, 'Lose & Gruppen');
  await addNames(page, names);
  await page.getByRole('button', { name: 'Abwesend: Mustername 24', exact: true }).click();
  await page.getByRole('button', { name: 'Gruppen bilden' }).click();
  const sizes = [4, 4, 4, 4, 4, 3];
  expect(await page.locator('.size-row input').evaluateAll((fields) =>
    fields.map((field) => (field as HTMLInputElement).valueAsNumber))).toEqual(sizes);
  await expect(page.getByText('Alle 23 Kinder verteilt')).toBeVisible();
  await page.getByLabel('Gruppe 6', { exact: true }).fill('1');
  await expect(page.getByText('Noch 2 Plätze fehlen')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gruppen auslosen' })).toBeDisabled();
  await page.getByRole('button', { name: 'Vorschlag übernehmen' }).click();
  const expected = allocateGroups(names.map((name, id) => ({ id, name, present: id < 23 })), sizes, () => .48);
  await page.getByRole('button', { name: 'Gruppen auslosen' }).click();
  await expect(page.locator('.result-card')).toHaveCount(6);
  await page.clock.runFor(500);
  await expect(page.locator('.result-slot.revealed').first()).toHaveText(expected[0][0].name);
  await page.getByRole('button', { name: 'Animation überspringen' }).click();
  async function distribution() {
    return await page.locator('.result-card').evaluateAll((cards) =>
      cards.map((card) => [...card.querySelectorAll('.result-slot.revealed')].map((item) => item.textContent)));
  }
  const exact = expected.map((group) => group.map((person) => person.name));
  expect(await distribution()).toEqual(exact);
  await expectNoOverflow(page);
  await edit(page);
  await expect(page.getByRole('button', { name: 'Erneut auslosen' })).toBeVisible();
  await page.getByRole('button', { name: 'Zur Uhr', exact: true }).click();
  await openTool(page, 'Lose & Gruppen');
  await page.getByRole('button', { name: 'Ergebnis anzeigen' }).click();
  expect(await distribution()).toEqual(exact);
  await expect(page.getByRole('button', { name: 'Animation überspringen' })).toBeHidden();
});

test('Viele Gruppen sind bei reduzierter Bewegung sofort und vollständig blätterbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await openTool(page, 'Lose & Gruppen');
  await addNames(page, names);
  await page.getByRole('button', { name: 'Gruppen bilden' }).click();
  await page.getByLabel('Standardgruppengröße').selectOption('2');
  await page.getByRole('button', { name: 'Gruppen auslosen' }).click();
  await expect(page.getByRole('button', { name: 'Animation überspringen' })).toBeHidden();
  await expect(page.getByText(/^Seite 1 von \d+$/)).toBeVisible();
  const next = page.getByRole('button', { name: 'Nächste Seite' });
  const entries = [];
  while (true) {
    entries.push(...await page.locator('.result-slot.revealed').allTextContents());
    expect(entries.length).toBeLessThan(25);
    await expectNoOverflow(page);
    if (await next.getAttribute('aria-disabled') === 'true') break;
    await next.click();
  }
  expect(entries.sort()).toEqual([...names].sort());
});

test('Linkkarten erscheinen in Dateireihenfolge und öffnen per Tab und Enter einen neuen Tab', async ({ page, context }) => {
  const configured = links.at(-1)!;
  await context.route(configured.url, (route) => route.fulfill({ contentType: 'text/html', body: '<title>Linkziel</title>' }));
  await page.goto('./');
  await openTool(page, 'Linksammlung');
  await expect(page.locator('.link-card h2')).toHaveText(links.map((link) => link.titel));
  const card = page.locator('.link-card').last();
  await expect(card).toHaveAttribute('target', '_blank');
  await expect(card).toHaveAttribute('rel', 'noopener noreferrer');
  await page.locator('.link-card').first().focus();
  for (let index = 1; index < links.length; index++) await page.keyboard.press('Tab');
  await expect(card).toBeFocused();
  const newTab = page.waitForEvent('popup');
  await page.keyboard.press('Enter');
  const popup = await newTab;
  await expect(popup).toHaveURL(configured.url);
  await expect(popup).toHaveTitle('Linkziel');
  await expect(page.getByRole('heading', { name: 'Linksammlung' })).toBeVisible();
});

for (const viewport of [{ width: 1024, height: 768 }, { width: 1440, height: 810 }]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test('Projektionslayout und lokale Ressourcen ' + viewport.width + '×' + viewport.height + ' ' + colorScheme, async ({ page }) => {
      const errors: string[] = [];
      const resources = new Set<string>();
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('requestfailed', (request) => errors.push(request.url()));
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url());
        if (response.ok()) resources.add(new URL(response.url()).pathname);
      });
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('./');
      await page.evaluate(() => document.fonts.ready);
      await expectNoOverflow(page);
      await openTool(page, 'Visueller Timer');
      await expectNoOverflow(page);
      await page.getByRole('button', { name: 'Timer anzeigen' }).click();
      await expect(page.getByRole('timer')).toBeVisible();
      await expect(page.getByLabel('Minuten', { exact: true })).toBeHidden();
      await expectNoOverflow(page);
      await edit(page);
      await openTool(page, 'Auftragsanzeige');
      await expectNoOverflow(page);
      await page.getByLabel('Überschrift').fill('Lesestunde');
      await page.getByLabel('Arbeitsauftrag').fill('Lies das erste Kapitel.\nSchreibe drei Sätze dazu.');
      await page.getByRole('button', { name: 'Auftrag anzeigen' }).click();
      await expect(stageText(page)).toBeVisible();
      await expectNoOverflow(page);
      await edit(page);
      await openTool(page, 'Lose & Gruppen');
      await addNames(page, names);
      await page.getByRole('button', { name: 'Gruppen bilden' }).click();
      await expectNoOverflow(page);
      await page.getByRole('button', { name: 'Gruppen auslosen' }).click();
      await expect(page.locator('.result-card').first()).toBeVisible();
      await expectNoOverflow(page);
      await edit(page);
      await openTool(page, 'Linksammlung');
      await expectNoOverflow(page);
      expect([...resources].some((url) => url.startsWith('/Lehrertafel/assets/') && url.endsWith('.woff2'))).toBe(true);
      expect([...resources].some((url) => url.startsWith('/Lehrertafel/assets/') && url.endsWith('.js'))).toBe(true);
      expect([...resources].some((url) => url.startsWith('/Lehrertafel/assets/') && url.endsWith('.css'))).toBe(true);
      expect(errors).toEqual([]);
    });
  }
}

test('Vollbild mit Fallback und Escape', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Vollbild gesperrt'));
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Vollbild', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Vollbild beenden' })).toBeVisible();
  await expect(page.locator('.shell')).toHaveClass(/fullscreen-fallback/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Vollbild', exact: true })).toBeVisible();
});
