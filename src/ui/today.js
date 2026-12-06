// Screen „Heute“: schnell eintragen.
import { formatVolume, formatNumber, gramsOf, defaultDrink, SMOKES, isSmoke } from '../drinks.js';
import { daySummary, drinkLabel, splitEntries, smokeCounts } from '../stats.js';
import { html, mount, timeOf } from './dom.js';
import { icon } from './icons.js';
import { openPicker } from './picker.js';
import { addAndAnnounce, addSmokeAndAnnounce } from './actions.js';
import { openDefaultPicker, defaultLabel } from './defaults.js';

const DAY = 24 * 3600 * 1000;
const dot = (color, size = 12) => html`<span class="smoke-dot" style="background:${color};width:${size}px;height:${size}px"></span>`;

export async function render(root, ctx) {
  const day = ctx.today();
  const big = defaultDrink(await ctx.store.listDrinks({ includeHidden: true }), ctx.settings);
  const recent = await ctx.store.listEntries(Date.now() - 2 * DAY);
  const all = daySummary(recent, day, ctx.settings.dayStartHour);
  const { drinks, smokes } = splitEntries(all.entries);
  const s = daySummary(drinks, day, ctx.settings.dayStartHour);
  const sc = smokeCounts(smokes);
  const [y, m, d] = day.split('-').map(Number);
  const dateText = new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const tally = [...drinks].reverse().map((e, i) => html`<span class="${[e.ml < 30 ? 'small' : '', (i + 1) % 5 === 0 ? 'gap' : ''].join(' ')}"></span>`);

  mount(root, html`
    <header class="head">
      <div><h1 class="title">Kräuterliste</h1><p class="subtitle">${dateText}</p></div>
      <a class="icon-btn" href="#jahr" aria-label="Jahresauswertung">${icon('chart')}</a>
    </header>

    <section class="card" aria-label="Heute">
      <div class="today-top">
        <div>
          <p class="label">Heute</p>
          <div><span class="big-num num" data-testid="today-count">${s.count}</span><span class="today-unit">${s.count === 1 ? 'Getränk' : 'Getränke'}</span></div>
        </div>
        <div class="today-meta" data-testid="today-volume">
          <span>${formatVolume(s.ml)}</span>
          <span>${formatNumber(Math.round(s.grams), 0)} g Alkohol</span>
        </div>
      </div>
      <div class="tally" aria-hidden="true">${tally}</div>
      <p class="today-smokes" data-testid="today-smokes">${SMOKES.map((x, i) => html`${i ? ' · ' : ''}<span>${dot(x.color)} ${sc[x.id]} ${x.name}</span>`)}</p>
    </section>

    <button type="button" class="btn-big" data-testid="add-default">${icon('shot', { size: 44, width: 1.8 })}<span>+ ${big.name} ${formatVolume(big.ml)}</span></button>
    <button type="button" class="style-chip" data-testid="default-button" aria-label="Standardgetränk ändern, aktuell ${defaultLabel(big)}">
      <span>Standard: <b>${defaultLabel(big)}</b></span><span class="style-chip-act">ändern ${icon('down', { size: 16 })}</span></button>
    <div class="row2">${SMOKES.map((x) => html`
      <button type="button" class="btn smoke" style="--smoke:${x.color}" data-testid="add-smoke-${x.id}">${dot(x.color, 16)}+ ${x.name}</button>`)}</div>
    <button type="button" class="btn" data-testid="open-picker">${icon('plus', { size: 18 })}Anderes Getränk…</button>

    <section>
      <h2 class="label">Heute eingetragen</h2>
      <div class="list" data-testid="today-list">
        ${all.entries.length ? all.entries.map((e) => html`
          <div class="row"><span class="row-main"><span class="row-time">${timeOf(e.ts)}</span>${isSmoke(e) ? html`${dot(SMOKES.find((x) => x.id === e.smokeId)?.color ?? '#999')} ` : ''}${drinkLabel(e)}</span>
          <span class="row-side">${isSmoke(e) ? 'Zigarette' : `${Math.round(gramsOf(e))} g`}</span></div>`)
        : html`<p class="empty">Noch nichts eingetragen.</p>`}
      </div>
    </section>`);

  root.querySelector('[data-testid="add-default"]').onclick = () => addAndAnnounce(ctx, big);
  root.querySelector('[data-testid="default-button"]').onclick = () => openDefaultPicker(ctx);
  root.querySelector('[data-testid="open-picker"]').onclick = () => openPicker(ctx);
  for (const x of SMOKES) root.querySelector(`[data-testid="add-smoke-${x.id}"]`).onclick = () => addSmokeAndAnnounce(ctx, x);
}
