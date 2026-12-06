// Screen „Getränke“: Getränke verwalten, Trinktag-Grenze, Backup.
import { formatVolume, formatNumber, gramsOf, defaultDrink } from '../drinks.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';
import { saveFile } from './actions.js';
import { editDrink, saveDefault } from './defaults.js';

let lastImport = '';

export async function render(root, ctx) {
  const drinks = await ctx.store.listDrinks({ includeHidden: true });
  const h = ctx.settings.dayStartHour;
  const def = defaultDrink(drinks, ctx.settings);
  mount(root, html`
    <header><h1 class="title">Getränke</h1><p class="subtitle">Auswahl, Reihenfolge und Einstellungen</p></header>
    <section class="list" aria-label="Getränke">
      ${drinks.map((d, i) => html`
        <div class="row" data-testid="drink-row-${d.id}" style="${d.hidden ? 'opacity:.55' : ''}">
          <span style="display:flex;flex-direction:column;gap:2px;min-width:0">
            <span style="font-weight:600">${d.name}${d.hidden ? ' (ausgeblendet)' : ''}</span>
            <span class="row-side">${formatVolume(d.ml)} · ${formatNumber(d.abv)} % · ${Math.round(gramsOf(d))} g</span></span>
          <span style="display:flex;flex-shrink:0">
            <button type="button" class="icon-btn plain" data-testid="drink-up-${d.id}" data-move="-1" data-id="${d.id}" aria-label="${d.name} nach oben" ${i === 0 ? 'disabled' : ''}>${icon('up', { size: 20 })}</button>
            <button type="button" class="icon-btn plain" data-testid="drink-down-${d.id}" data-move="1" data-id="${d.id}" aria-label="${d.name} nach unten" ${i === drinks.length - 1 ? 'disabled' : ''}>${icon('down', { size: 20 })}</button>
            <button type="button" class="icon-btn plain" data-testid="drink-hide-${d.id}" data-hide="${d.id}" aria-label="${d.name} ${d.hidden ? 'einblenden' : 'ausblenden'}">${icon(d.hidden ? 'eyeOff' : 'eye', { size: 20 })}</button>
            <button type="button" class="icon-btn plain" data-testid="drink-edit-${d.id}" data-edit="${d.id}" aria-label="${d.name} bearbeiten">${icon('edit', { size: 20 })}</button>
          </span>
        </div>`)}
    </section>
    <button type="button" class="link" data-testid="drink-new">${icon('plus', { size: 18 })}Eigenes Getränk anlegen</button>

    <h2 class="h2">Standardgetränk</h2>
    <div class="field"><label for="default-drink">Auf dem großen Knopf</label>
      <select class="input" id="default-drink" data-testid="default-drink-select">
        ${drinks.filter((d) => !d.hidden || d.id === def.id).map((d) => html`<option value="${d.id}" ${d.id === def.id ? 'selected' : ''}>${d.name} ${formatVolume(d.ml)} · ${formatNumber(d.abv)} %</option>`)}
      </select>
      <p class="muted" style="margin:0;font-size:14px">Größe und Vol-% änderst du oben über den Stift beim Getränk.</p></div>

    <h2 class="h2">Trinktag</h2>
    <div class="field"><label for="daystart">Ein Tag endet um</label>
      <select class="input" id="daystart" data-testid="daystart-select">
        ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => html`<option value="${n}" ${n === h ? 'selected' : ''}>${String(n).padStart(2, '0')}:00 Uhr</option>`)}
      </select>
      <p class="muted" style="margin:0;font-size:14px">Getränke nach Mitternacht zählen bis zu dieser Uhrzeit noch zum Vorabend.</p></div>

    <h2 class="h2">Backup</h2>
    <p class="muted" style="margin:0;font-size:14px">Deine Daten liegen nur auf diesem Handy. Mach ab und zu ein Backup.</p>
    <div class="row2">
      <button type="button" class="btn outline" data-testid="backup-export">${icon('download', { size: 18 })}Sichern</button>
      <label class="btn" style="position:relative">${icon('upload', { size: 18 })}Laden
        <input type="file" accept=".json,application/json" data-testid="backup-import" class="sr-only"></label>
    </div>
    <p data-testid="import-result" role="status" style="margin:0;font-size:14px">${lastImport}</p>
    <button type="button" class="btn" data-testid="csv-export">${icon('download', { size: 18 })}Als CSV exportieren (Excel)</button>`);

  root.querySelector('#default-drink').onchange = (ev) => saveDefault(ctx, ev.target.value);
  const save = async (d) => { await ctx.store.saveDrink(d); await ctx.refresh(); };
  root.querySelectorAll('[data-move]').forEach((b) => {
    b.onclick = async () => {
      const i = drinks.findIndex((d) => d.id === b.dataset.id);
      const j = i + Number(b.dataset.move);
      if (j < 0 || j >= drinks.length) return;
      const list = drinks.slice();
      [list[i], list[j]] = [list[j], list[i]];
      for (const [order, d] of list.entries()) if (d.order !== order) await ctx.store.saveDrink({ ...d, order });
      await ctx.refresh();
    };
  });
  root.querySelectorAll('[data-hide]').forEach((b) => {
    b.onclick = () => { const d = drinks.find((x) => x.id === b.dataset.hide); save({ ...d, hidden: !d.hidden }); };
  });
  root.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => editDrink(ctx, drinks.find((x) => x.id === b.dataset.edit)); });
  root.querySelector('[data-testid="drink-new"]').onclick = () =>
    editDrink(ctx, null, Math.max(-1, ...drinks.map((d) => d.order)) + 1);
  root.querySelector('#daystart').onchange = async (ev) => {
    await ctx.store.saveSettings({ ...ctx.settings, dayStartHour: Number(ev.target.value) });
    await ctx.reloadSettings();
    await ctx.refresh();
  };
  root.querySelector('[data-testid="backup-export"]').onclick = async () => {
    const ok = await saveFile(`kraeuterliste-backup-${ctx.today()}.json`, await ctx.store.exportJSON(), 'application/json');
    root.querySelector('[data-testid="import-result"]').textContent = ok ? 'Backup gesichert.' : 'Backup wurde nicht gespeichert.';
  };
  root.querySelector('[data-testid="csv-export"]').onclick = async () =>
    saveFile(`kraeuterliste-export-${ctx.today()}.csv`, '﻿' + (await ctx.store.exportCSV()), 'text/csv');
  root.querySelector('[data-testid="backup-import"]').onchange = async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    try {
      const r = await ctx.store.importJSON(await file.text());
      lastImport = `Backup geladen: ${r.added} neu, ${r.skipped} schon vorhanden.`;
      await ctx.reloadSettings();
    } catch (e) {
      lastImport = e.message;
    }
    await ctx.refresh();
  };
}

