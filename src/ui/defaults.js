// Standardgetränk für den großen Knopf wählen; Getränk bearbeiten (Größe, Vol-%).
import { defaultDrink, formatVolume, formatNumber, newId } from '../drinks.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';
import { drinkFields, readDrinkFields } from './picker.js';

export const defaultLabel = (d) => `${d.name} · ${formatVolume(d.ml).replace(" ", "\u00a0")} · ${formatNumber(d.abv)}\u00a0%`;

function sheet(testid, labelId) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  if (testid) dlg.dataset.testid = testid;
  dlg.setAttribute('aria-labelledby', labelId);
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  return dlg;
}
const head = (id, title) => html`<div class="grabber"></div>
  <div class="head"><h2 class="title" style="font-size:22px" id="${id}">${title}</h2>
  <button type="button" class="icon-btn plain" data-act="close" aria-label="Schließen">${icon('close')}</button></div>`;

export async function saveDefault(ctx, id) {
  await ctx.store.saveSettings({ ...ctx.settings, defaultDrinkId: id });
  await ctx.reloadSettings();
  await ctx.refresh();
}

/** Auswahl unter dem großen Knopf: welches Getränk ist Standard? */
export async function openDefaultPicker(ctx) {
  const drinks = await ctx.store.listDrinks();
  const cur = defaultDrink(await ctx.store.listDrinks({ includeHidden: true }), ctx.settings);
  const dlg = sheet('default-sheet', 'default-title');
  mount(dlg, html`<div class="sheet-inner">${head('default-title', 'Standardgetränk')}
    <p class="muted" style="margin:0;font-size:14px">Liegt auf dem großen Knopf, bis du wechselst.</p>
    <div class="choice-grid">${drinks.map((d) => html`
      <button type="button" class="choice" data-testid="default-${d.id}" data-id="${d.id}" aria-pressed="${String(d.id === cur.id)}">
        <span style="font-weight:600;font-size:16px">${d.name}</span><small>${formatVolume(d.ml)} · ${formatNumber(d.abv)} %</small></button>`)}</div>
    <button type="button" class="link" data-testid="default-edit">${icon('edit', { size: 18 })}${cur.name}: Größe und Vol-% ändern</button></div>`);
  dlg.querySelector('[data-act="close"]').onclick = () => dlg.close();
  dlg.querySelectorAll('[data-id]').forEach((b) => { b.onclick = async () => { dlg.close(); await saveDefault(ctx, b.dataset.id); }; });
  dlg.querySelector('[data-testid="default-edit"]').onclick = () => { dlg.close(); editDrink(ctx, cur); };
  dlg.showModal();
}

/** Getränk bearbeiten oder neu anlegen (ohne `drink`). */
export function editDrink(ctx, drink, order) {
  const dlg = sheet(null, 'drink-title');
  mount(dlg, html`<form class="sheet-inner" method="dialog" novalidate>${head('drink-title', drink ? 'Getränk bearbeiten' : 'Eigenes Getränk')}
    ${drinkFields(drink ?? {})}
    <p class="muted" style="margin:0;font-size:13px">Änderungen gelten für neue Einträge. Bisherige Einträge bleiben, wie sie sind.</p>
    <button type="submit" class="btn primary" data-testid="drink-save">Speichern</button>
  </form>`);
  dlg.querySelector('[data-act="close"]').onclick = () => dlg.close();
  const form = dlg.querySelector('form');
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const r = readDrinkFields(form);
    if (r.error) { form.querySelector('[data-testid="form-error"]').textContent = r.error; return; }
    await ctx.store.saveDrink(drink ? { ...drink, ...r } : { id: newId(), ...r, order, hidden: false, builtin: false });
    dlg.close();
    await ctx.refresh();
  };
  dlg.showModal();
}
