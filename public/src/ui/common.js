import { pickerBjRanks, bjFace, cardName, ranks, suitOf, suits } from '../core/cards.js';

export const icon = (name, size = 18) => `<svg xmlns="http://www.w3.org/2000/svg" class="icon" width="${size}" height="${size}" viewBox="0 0 ${name === 'brand' ? 32 : 24} ${name === 'brand' ? 32 : 24}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
export const decimal = (n, digits = 0) => new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
}).format(n);
export const percent = (n, digits = 1) => `${decimal(n * 100, digits)}%`;
export const signed = (n, digits = 3) => `${Math.abs(n) < 0.5 * 10 ** -digits ? '' : n < 0 ? '−' : '+'}${decimal(Math.abs(n), digits)}`;
export const escapes = text => String(text).replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
export const delayTd = n => `style="--i:${n}"`;

export const routes = [
  { id: 'holdem', index: '01', title: 'Texas Hold’em', desc: 'Калькулятор эквити', icon: 'holdem', family: 'ПОКЕР' },
  { id: 'blackjack', index: '02', title: 'Blackjack', desc: 'Анализ решений', icon: 'blackjack', family: 'БЛЭКДЖЕК' },
  { id: 'learning', index: '03', title: 'Обучение', desc: 'Теория и практика', icon: 'learning', family: 'УЧЕБНЫЙ ТРЕК' },
];

export const brand = () => `<span class="brand-mark">${icon('brand', 25)}</span><span class="brand-word">River<span>Lab</span><i>.</i></span>`;
export const statusDot = (text, cls = '') => `<span class="status-dot ${cls}"><i aria-hidden="true"></i>${text}</span>`;
export const miniLabel = (text, motif = '') => `<span class="eyebrow">${motif}${text}</span>`;
export const plus = '<span class="crosshair" aria-hidden="true"></span>';

export function toolIntro(id, title, desc, aside) {
  const meta = routes.find(item => item.id === id);
  return `<header class="tool-heading">
    <div>${miniLabel(`${meta.index} <span class="mini-slash">/</span> ${meta.family}`, icon(meta.icon, 16))}
      <h1 id="view-title" tabindex="-1">${title}</h1><p>${desc}</p></div>
    ${aside ? `<div class="tool-heading-aside">${aside}</div>` : ''}
  </header>`;
}

export const panelTitle = (title, detail, aside = '') => `<div class="panel-head">
  <div><h2>${title}</h2>${detail ? `<p>${detail}</p>` : ''}</div>${aside}
</div>`;

export function cardMarkup(value, game = 'holdem', { back = false } = {}) {
  if (back) return `<span class="card-face card-back" role="img" aria-label="Закрытая карта"><span>${icon('brand', 23)}</span></span>`;
  if (value === null || value === undefined) return `<span class="card-face card-empty" aria-hidden="true">${icon('plus', 19)}</span>`;
  const poker = game === 'holdem';
  const rank = poker ? ranks[value % 13] : bjFace(value);
  const suit = poker ? suits[suitOf(value)] : null;
  const pip = suit ? suit.symbol : '◈';
  const name = poker ? cardName(value) : `Карта ${rank}`;
  return `<span class="card-face ${suit?.tone === 'red' ? 'card-red' : ''} ${poker ? '' : 'card-rank'}" role="img" aria-label="${name}">
    <span class="card-corner">${rank}<small data-glyph="${pip}" aria-hidden="true"></small></span>
    <span class="card-pip" data-glyph="${poker ? pip : rank}" aria-hidden="true"></span>
    <span class="card-corner reverse" aria-hidden="true"><span data-glyph="${rank}"></span><small data-glyph="${pip}"></small></span>
  </span>`;
}

export function cardSlot(slot, value, label, game, emptyHint = 'Выбрать', attrs = '') {
  const name = value == null ? emptyHint : game === 'holdem' ? cardName(value) : bjFace(value);
  return `<button type="button" class="card-slot" data-pick="${slot}" ${attrs}
    aria-label="${label}: ${name}" aria-haspopup="dialog">${cardMarkup(value, game)}</button>`;
}

export function pokerPickerGrid(disabled, current) {
  return `<div class="suit-sections">${suits.map((suit, s) => `<fieldset class="suit-row ${suit.tone}">
    <legend><span aria-hidden="true">${suit.symbol}</span> ${suit.label}</legend>
    <div class="rank-grid">${ranks.map((_, r) => 12 - r).map(r => {
      const id = s * 13 + r;
      return `<button type="button" class="rank-tile" data-card="${id}" aria-label="${cardName(id)}"
        ${current === id ? ' aria-pressed="true"' : ' aria-pressed="false"'}${disabled.has(id) ? ' disabled' : ''}>
        <b>${ranks[r]}</b><span aria-hidden="true">${suit.symbol}</span></button>`;
    }).join('')}</div>
  </fieldset>`).join('')}</div>`;
}

export function blackjackPickerGrid(blocked, current) {
  return `<div class="rank-grid bj-rank-grid">${pickerBjRanks.map(id => `<button type="button" class="rank-tile"
    data-card="${id}" aria-label="Карта ${bjFace(id)}" aria-pressed="${current === id}"${blocked.has(id) ? ' disabled' : ''}>
    <b>${bjFace(id)}</b><span aria-hidden="true">◈</span></button>`).join('')}</div>`;
}

export function emptyResult(label, copy) {
  return `<div class="empty-result">
    <div class="result-target" aria-hidden="true"><span></span>${icon('chart', 27)}<i></i></div>
    <h3>${label}</h3><p>${copy}</p>
  </div>`;
}

export function computeState({ busy, progress, error }, prefix) {
  if (busy) return `<div class="empty-result compute-state" aria-busy="true">
    <div class="result-target computing" aria-hidden="true">${icon('target', 27)}</div>
    <h3>Идёт расчёт</h3><p>Математика выполняется в фоне.</p>
    <progress id="${prefix}-progress" max="1" value="${progress}" aria-label="Прогресс расчёта"></progress>
    <button type="button" class="btn btn-quiet" data-action="cancel">Отменить расчёт</button>
  </div>`;
  if (error) return `<div class="empty-result compute-state">
    <div class="result-target" aria-hidden="true">${icon('info', 25)}</div>
    <h3>Расчёт не завершён</h3><p role="alert">${escapes(error)}</p>
  </div>`;
  return '';
}

export function exampleButton(game) {
  return `<button type="button" class="btn btn-outline" data-action="example" data-scenario="${game}">${icon('play', 16)} Загрузить пример</button>`;
}
