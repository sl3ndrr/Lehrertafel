
import assert from 'node:assert/strict';
import test from 'node:test';
import { Countdown, formatRemaining } from '../src/tools/timer/model.ts';
import { allocateGroups, NameBag, parseNames, suggestSizes, validSizes, type Person } from '../src/tools/lose-und-gruppen/model.ts';
import { paginateText } from '../src/tools/auftragsanzeige/pagination.ts';
import { validateLinks } from '../scripts/validate-links.mjs';

test('Timer hat eine feste Endzeit und meldet das Ende einmal', () => {
  let now = 15_000;
  const timer = new Countdown(() => now);
  timer.start();
  now += 60_001;
  assert.equal(formatRemaining(timer.remaining), '04:00');
  timer.pause();
  now += 360_000;
  assert.equal(timer.remaining, 239_999);
  timer.start();
  now += 240_001;
  assert.equal(timer.tick(), true);
  assert.equal(timer.tick(), false);
  assert.equal(timer.phase, 'finished');
  assert.equal(formatRemaining(timer.remaining), '00:00');
  timer.reset();
  assert.equal(formatRemaining(timer.remaining), '05:00');
});

test('UTF-8-Textliste behält doppelte Namen und ignoriert Leerzeilen', () => {
  assert.deepEqual(parseNames('\uFEFF  Jördis \r\n\r\nLio\r Lio\nÖzge  \n'), ['Jördis', 'Lio', 'Lio', 'Özge']);
});

const roster: Person[] = Array.from({ length: 24 }, (_, index) => ({
  id: index + 1,
  name: index < 2 ? 'Lio' : 'Kind ' + (index + 1),
  present: index !== 23,
}));

test('23 anwesende Personen erscheinen genau einmal in bestätigten Gruppengrößen', () => {
  const suggested = suggestSizes(23, 4);
  assert.deepEqual(suggested, [4, 4, 4, 4, 4, 3]);
  const invalid = [[4, 4], [23, 0], [24, -1], [1.5, 21.5], [Infinity], [NaN]];
  for (const sizes of invalid) assert.equal(validSizes(sizes, 23), false);
  const groups = allocateGroups(roster, suggested, () => .48);
  assert.deepEqual(groups.map((group) => group.length), suggested);
  assert.deepEqual(groups.flat().map((person) => person.id).sort((a, b) => a - b), roster.slice(0, -1).map((person) => person.id));
  assert.equal(groups.flat().filter((person) => person.name === 'Lio').length, 2);
});

test('Runden schließen abwesende und bereits gezogene IDs aus', () => {
  const bag = new NameBag();
  const first = bag.draw(roster, 12, true);
  assert.equal(bag.available(roster, true).length, 11);
  const second = bag.draw(roster, 11, true);
  assert.equal(new Set([...first, ...second].map(({ id }) => id)).size, 23);
  assert.equal([...first, ...second].some(({ id }) => id === 24), false);
  assert.equal(bag.draw(roster, 1, true).length, 0);
  bag.reset();
  assert.equal(bag.available(roster, true).length, 23);
});

test('Seiten teilen an Textgrenzen und erhalten alle Zeichen', () => {
  const f = (text: string) => text.length <= 31;
  assert.equal(paginateText('Erster Abschnitt.\n\nZweiter Abschnitt. Dritter Abschnitt.', f)[0].text, 'Erster Abschnitt.\n\n');
  const long = 'Ein Absatz ohne Umbruch '.repeat(60) + '👩🏽‍🏫'.repeat(30);
  const pages = paginateText(long, f);
  assert.equal(pages.map((page) => page.text).join(''), long);
  assert.ok(pages.every((page) => f(page.text)));
  assert.equal(pages.at(-1)?.text.split('👩🏽‍🏫').filter(Boolean).length, 0);
});

test('Linkprüfung meldet Eintrag und Feld und akzeptiert HTTP und HTTPS', () => {
  const valid = { titel: 'Musterlink', emoji: '🌿', beschreibung: 'Ein Satz.', url: 'https://example.org/' };
  assert.deepEqual(validateLinks([valid, { ...valid, url: 'http://example.org/' }]).length, 2);
  assert.throws(() => validateLinks([valid, { ...valid, url: '/Material' }]), /Eintrag 2.*Musterlink.*Feld „url“/);
  assert.throws(() => validateLinks([{ ...valid, url: 'https:///Material' }]), /Feld „url“/);
  assert.throws(() => validateLinks([{ ...valid, beschreibung: 'Ein\r\nSatz' }]), /Feld „beschreibung“/);
  assert.throws(() => validateLinks([{ ...valid, emoji: ' ' }]), /Feld „emoji“/);
  assert.throws(() => validateLinks([{ ...valid, extra: true }]), /Feld „extra“/);
});
