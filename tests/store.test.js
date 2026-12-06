import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/store.js';
import { SMOKES } from '../src/drinks.js';

let k = 0;
const fresh = () => openStore(`test-${k++}`);

test('Erststart legt Vorgaben und Einstellungen an', async () => {
  const s = await fresh();
  assert.equal((await s.listDrinks()).length, 10);
  assert.equal((await s.getSettings()).dayStartHour, 5);
  // zweites Öffnen legt nichts doppelt an
  const again = await openStore(`test-${k - 1}`);
  assert.equal((await again.listDrinks()).length, 10);
});

test('Eintrag kopiert Werte; spätere Änderung am Getränk ändert ihn nicht', async () => {
  const s = await fresh();
  const bier = (await s.listDrinks()).find((d) => d.id === 'bier05');
  const e = await s.addEntry(bier, 1000);
  assert.deepEqual([e.name, e.ml, e.abv, e.drinkId, e.ts], ['Bier', 500, 5, 'bier05', 1000]);
  await s.saveDrink({ ...bier, abv: 6 });
  assert.equal((await s.listEntries())[0].abv, 5);
});

test('löschen und wiederherstellen', async () => {
  const s = await fresh();
  const bier = (await s.listDrinks()).find((d) => d.id === 'bier05');
  const e = await s.addEntry(bier);
  await s.deleteEntry(e.id);
  assert.equal((await s.listEntries()).length, 0);
  await s.restoreEntry(e);
  assert.equal((await s.listEntries())[0].id, e.id);
});

test('updateEntry ändert Zeit', async () => {
  const s = await fresh();
  const bier = (await s.listDrinks()).find((d) => d.id === 'bier05');
  const e = await s.addEntry(bier, 1000);
  await s.updateEntry({ ...e, ts: 2000 });
  assert.equal((await s.listEntries())[0].ts, 2000);
});

test('listEntries mit Bereich, aufsteigend', async () => {
  const s = await fresh();
  const bier = (await s.listDrinks()).find((d) => d.id === 'bier05');
  for (const ts of [300, 100, 200, 400]) await s.addEntry(bier, ts);
  assert.deepEqual((await s.listEntries(150, 350)).map((e) => e.ts), [200, 300]);
  assert.deepEqual((await s.listEntries()).map((e) => e.ts), [100, 200, 300, 400]);
});

test('versteckte Getränke', async () => {
  const s = await fresh();
  const sekt = (await s.listDrinks()).find((d) => d.id === 'sekt');
  await s.saveDrink({ ...sekt, hidden: true });
  assert.ok(!(await s.listDrinks()).some((d) => d.id === 'sekt'));
  assert.ok((await s.listDrinks({ includeHidden: true })).some((d) => d.id === 'sekt'));
});

test('Export/Import, doppelter Import ohne Duplikate', async () => {
  const a = await fresh();
  const bier = (await a.listDrinks()).find((d) => d.id === 'bier05');
  await a.addEntry(bier, 100); await a.addEntry(bier, 200);
  await a.saveSettings({ dayStartHour: 3 });
  const json = await a.exportJSON();
  const b = await fresh();
  assert.deepEqual(await b.importJSON(json), { added: 2, skipped: 0 });
  assert.equal((await b.listEntries()).length, 2);
  assert.deepEqual(await b.importJSON(json), { added: 0, skipped: 2 });
  assert.equal((await b.listEntries()).length, 2);
  assert.equal((await b.getSettings()).dayStartHour, 3);
});

test('ungültiger Import ändert nichts', async () => {
  const s = await fresh();
  const bier = (await s.listDrinks()).find((d) => d.id === 'bier05');
  await s.addEntry(bier, 100);
  await assert.rejects(() => s.importJSON('{kaputt'), /Backup/);
  await assert.rejects(() => s.importJSON('{"app":"anders"}'), /Backup/);
  await assert.rejects(() => s.importJSON('{"app":"kraeuterliste","version":1,"entries":[{"id":"x"}],"drinks":[]}'), /Backup/);
  assert.equal((await s.listEntries()).length, 1);
});

test('CSV-Export', async () => {
  const s = await fresh();
  const bier = (await s.listDrinks()).find((d) => d.id === 'bier05');
  await s.addEntry(bier, new Date(2026, 11, 4, 1, 30).getTime());
  const lines = (await s.exportCSV()).trim().split('\n');
  assert.equal(lines[0], 'Datum;Uhrzeit;Tag;Art;Name;ml;Vol-%;Gramm');
  assert.equal(lines[1], '2026-12-04;01:30;2026-12-03;Getränk;Bier;500;5;19,7');
  await s.addSmoke(SMOKES[1], new Date(2026, 11, 4, 9, 5).getTime());
  assert.equal((await s.exportCSV()).trim().split('\n')[2], '2026-12-04;09:05;2026-12-04;Zigarette;Grüne;;;');
});

test('Zigarette eintragen: eigener Eintrag ohne Alkohol', async () => {
  const s = await fresh();
  const e = await s.addSmoke(SMOKES[0], 1000);
  assert.deepEqual([e.kind, e.smokeId, e.name, e.ml, e.abv, e.ts], ['smoke', 'braun', 'Braune', 0, 0, 1000]);
  assert.equal((await s.listEntries())[0].id, e.id);
});

test('Standardgetränk in Einstellungen; Backup mit Zigaretten', async () => {
  const a = await fresh();
  assert.equal((await a.getSettings()).defaultDrinkId, 'kraeuter');
  await a.saveSettings({ ...(await a.getSettings()), defaultDrinkId: 'wein' });
  await a.addSmoke(SMOKES[1], 500);
  const json = await a.exportJSON();
  assert.equal(JSON.parse(json).app, 'kraeuterliste');
  const b = await fresh();
  assert.deepEqual(await b.importJSON(json), { added: 1, skipped: 0 });
  assert.equal((await b.listEntries())[0].smokeId, 'gruen');
  assert.equal((await b.getSettings()).defaultDrinkId, 'wein');
  await assert.rejects(() => b.importJSON(JSON.stringify({ app: 'kraeuterliste', version: 1, drinks: [],
    entries: [{ id: 'z', ts: 1, kind: 'smoke', smokeId: 'lila', name: 'X', ml: 0, abv: 0 }] })), /Backup/);
  await assert.rejects(() => b.importJSON(JSON.stringify({ app: 'strichliste', version: 1, drinks: [], entries: [] })), /Backup/);
});
