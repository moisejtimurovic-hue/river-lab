import { scenarios, blankHoldem, blankBlackjack } from './data/scenarios.js';
import { lessonById } from './data/lessons.js';
import { brand, icon, statusDot, routes, pokerPickerGrid, blackjackPickerGrid, escapes } from './ui/common.js';
import { introView, mountScene } from './ui/intro.js';
import { holdemView, holdemResult } from './ui/holdem.js';
import { blackjackView, blackjackResult } from './ui/blackjack.js';
import { learningView, potResult } from './ui/learning.js';

const main = document.getElementById('main');
const header = document.getElementById('site-header');
const footer = document.getElementById('site-footer');
const picker = document.getElementById('picker');
const announcer = document.getElementById('announcer');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const PRESS = { holdem: 'Рассчитать эквити', blackjack: 'Анализировать' };
const view = { route: null, subpage: null, animate: false, dispose: null, leaving: null, picker: null };

function readStorage(area, key) {
  try { return window[area].getItem(key); } catch { return null; }
}
function writeStorage(area, key, value) {
  try { window[area].setItem(key, value); } catch { /* Remain usable without storage. */ }
}
function loadProgress() {
  try {
    const list = JSON.parse(readStorage('localStorage', 'river-lab.progress.v1') || '[]');
    return new Set(Array.isArray(list) ? list.filter(id => lessonById(id)) : []);
  } catch { return new Set(); }
}

const freshState = (input) => ({ input, result: null, busy: false, progress: 0, error: null, worker: null, auto: true,
  selected: null, rulesOpen: false });
const games = { holdem: freshState(scenarios.holdem()), blackjack: freshState(scenarios.blackjack()) };
const study = { done: loadProgress(), answers: new Map(), pot: { cost: 30, equity: 35 } };

function routeFromHash() {
  const [route, subpage = null] = window.location.hash.slice(1).replace(/^\/+/, '').split('/');
  if (route === 'intro' || route === 'holdem' || route === 'blackjack') return [route, null];
  if (route === 'learning') return [route, subpage];
  return [readStorage('sessionStorage', 'river-lab.entered') ? 'holdem' : 'intro', null];
}

function chrome(route) {
  const navNames = { holdem: 'Холдем', blackjack: 'Блэкджек', learning: 'Обучение' };
  header.innerHTML = `<div class="header-inner shell">
    <a href="#intro" class="brand" aria-label="RiverLab. — заставка">${brand()}</a>
    <button type="button" class="btn btn-icon menu-toggle" id="menu-toggle" aria-expanded="false" aria-controls="main-navigation" aria-label="Открыть меню">${icon('menu', 22)}</button>
    <nav id="main-navigation" class="main-nav" aria-label="Главная навигация">
      ${routes.map(({ id, icon: graphic }) => `<a href="#${id}"${id === route ? ' aria-current="page"' : ''}>${icon(graphic, 16)} ${navNames[id]}</a>`).join('')}
      ${route === 'intro' ? '' : `<a class="nav-replay" href="#intro">${icon('reset', 16)} Заставка</a>`}
    </nav>
    <div class="header-status">${route === 'intro' ? statusDot('РЕЖИМ СИМУЛЯЦИИ') : `<a href="#intro" class="replay-link">${icon('reset', 16)} Заставка</a>`}</div>
  </div>`;
  footer.innerHTML = `<div class="footer-inner shell"><span class="footer-brand">${icon('brand', 22)} River Lab</span>
    <span>Инструменты для анализа и обучения. Без игры на деньги.</span><span class="mono footer-tag">HOLDEM <i></i> BLACKJACK</span></div>`;
}

function render(route, subpage) {
  if (route === 'intro') return introView();
  if (route === 'holdem') return holdemView(games.holdem);
  if (route === 'blackjack') return blackjackView(games.blackjack);
  return learningView(subpage, study);
}

function mount() {
  const [route, subpage] = routeFromHash();
  if (view.route === route && view.subpage === subpage) { view.animate = false; return; }
  if (picker.open) picker.close();
  if (view.leaving) view.leaving();
  const prior = view.route;
  if (prior === null && route === 'intro' && !window.location.hash) history.replaceState(null, '', '#intro');
  const departing = main.querySelector('.intro');
  const transitioning = view.animate && prior === 'intro' && route !== 'intro' && !reduced.matches && departing;
  view.animate = false;
  view.route = route; view.subpage = subpage;
  document.body.classList.toggle('is-intro', route === 'intro');
  chrome(route);
  const pageTitle = route === 'learning' && lessonById(subpage)?.title || routes.find(item => item.id === route)?.title;
  document.title = pageTitle ? `${pageTitle} · River Lab` : 'River Lab — математика за столом';
  if (route !== 'intro') writeStorage('sessionStorage', 'river-lab.entered', '1');

  if (transitioning) {
    const offset = window.scrollY;
    const stopScene = view.dispose;
    view.dispose = null;
    departing.inert = true;
    departing.setAttribute('aria-label', 'Заставка');
    departing.removeAttribute('aria-labelledby');
    departing.querySelector('#view-title').removeAttribute('id');
    departing.classList.add('departing');
    departing.style.top = `-${offset}px`;
    main.insertAdjacentHTML('afterbegin', render(route, subpage));
    document.body.classList.add('is-opening');
    const done = () => {
      window.clearTimeout(timer);
      departing.remove();
      stopScene?.();
      document.body.classList.remove('is-opening');
      view.leaving = null;
    };
    const timer = window.setTimeout(done, 760);
    view.leaving = done;
  } else {
    view.dispose?.(); view.dispose = null;
    main.innerHTML = render(route, subpage);
    if (route === 'intro') view.dispose = mountScene(main.querySelector('.intro'));
  }
  if (prior !== null) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    focusHeading();
  }
  if (games[route]?.auto) run(route);
}

function focusHeading() {
  main.querySelector('#view-title')?.focus({ preventScroll: true });
}

function repopulate({ selector, scroll = false } = {}) {
  const departing = main.querySelector('.departing');
  const contents = render(view.route, view.subpage);
  if (departing) {
    main.firstElementChild.remove();
    main.insertAdjacentHTML('afterbegin', contents);
  } else main.innerHTML = contents;
  const target = selector && [selector].flat().map(part => main.querySelector(part)).find(Boolean);
  if (target) target.focus({ preventScroll: !scroll });
}

function setMenu(open) {
  const button = document.getElementById('menu-toggle');
  header.classList.toggle('menu-open', open);
  button.setAttribute('aria-expanded', String(open));
  button.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  button.innerHTML = icon(open ? 'close' : 'menu', 22);
}

const showResult = game => document.getElementById(`${game}-result`);
function patchResult(game, preserveDetails = false) {
  if (view.route !== game) return;
  const state = games[game];
  const node = showResult(game);
  const open = preserveDetails && node.querySelector('details[open]');
  node.innerHTML = (game === 'holdem' ? holdemResult : blackjackResult)(state);
  if (open) node.querySelector('details')?.setAttribute('open', '');
  node.setAttribute('tabindex', '-1');
  const calc = main.querySelector('[data-action="compute"]');
  calc.disabled = state.busy || calc.hasAttribute('data-invalid');
  calc.innerHTML = `${icon('chart', 19)} ${state.busy ? 'Считаем…' : PRESS[game]} ${icon('arrow', 19)}`;
}

function clearRun(game) {
  const state = games[game];
  state.worker?.terminate();
  Object.assign(state, { worker: null, busy: false, progress: 0, result: null, error: null, auto: false, selected: null });
}

function updateGame(game, edit, selector) {
  clearRun(game);
  edit(games[game].input);
  if (view.route === game) repopulate({ selector });
}

function run(game, manual = false) {
  const state = games[game];
  clearRun(game);
  state.busy = true;
  patchResult(game);
  if (view.route === game && manual) announcer.textContent = 'Начат расчёт.';
  const region = showResult(game);
  if (manual && region) {
    const focus = matchMedia('(max-width: 910px)').matches || document.activeElement === document.body;
    if (focus) region.focus({ preventScroll: true });
    if (matchMedia('(max-width: 910px)').matches) region.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  function finish(update) {
    state.worker?.terminate();
    Object.assign(state, { worker: null, busy: false, ...update });
    patchResult(game);
    if (view.route === game) announcer.textContent = update.error ? 'Не удалось завершить расчёт.' : 'Расчёт завершён.';
  }
  try {
    const worker = new Worker(new URL('./compute.worker.js', import.meta.url), { type: 'module' });
    state.worker = worker;
    worker.onmessage = ({ data }) => {
      if (state.worker !== worker) return;
      if (data.type === 'progress') {
        state.progress = data.progress;
        if (view.route === game) {
          const progress = document.getElementById(`${game}-progress`);
          if (progress) progress.value = data.progress;
        }
      } else if (data.type === 'result') finish({ result: data.result });
      else finish({ error: data.message || 'Не удалось выполнить расчёт.' });
    };
    worker.onerror = () => {
      if (state.worker === worker) finish({ error: 'Не удалось загрузить вычислительный модуль. Откройте сайт по HTTP и попробуйте снова.' });
    };
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    worker.postMessage({ game, input: { ...state.input, seed } });
  } catch {
    finish({ error: 'Браузер не запустил вычисление в фоне. Проверьте поддержку Web Workers.' });
  }
}

function loadScenario(game, scenario, focus = false) {
  const create = scenarios[scenario];
  if (typeof create !== 'function') return;
  clearRun(game);
  games[game].input = create();
  games[game].rulesOpen = false;
  games[game].auto = true;
  if (view.route === game) {
    repopulate({ selector: focus ? '[data-action="example"]' : '' });
    run(game);
  }
}

function pickerData(game, slot) {
  const input = games[game].input;
  if (game === 'holdem') {
    const group = slot[0] === 'b' ? input.board : input.players[Number(slot.slice(1).split('-')[0])];
    const index = Number(slot[0] === 'b' ? slot.slice(1) : slot.split('-')[1]);
    const current = group[index];
    const blocked = new Set([...input.board, ...input.players.flat()]);
    blocked.delete(current);
    return { current, blocked, set: value => { group[index] = value; } };
  }
  const dealer = slot === 'dealer';
  const index = slot === 'new' ? input.hand.length : Number(slot.slice(1));
  const current = dealer ? input.dealer : input.hand[index];
  const count = new Uint8Array(14);
  for (const rank of [...input.hand, input.dealer]) if (rank !== null) count[rank]++;
  if (current != null) count[current]--;
  return {
    current, blocked: new Set([...count.keys()].filter(rank => count[rank] >= 4 * input.rules.decks)),
    set: value => {
      if (dealer) input.dealer = value;
      else if (value === null && input.hand.length > 2) input.hand.splice(index, 1);
      else input.hand[index] = value;
    },
  };
}

function openPicker(trigger, slot) {
  const game = view.route;
  const { current, blocked } = pickerData(game, slot);
  const title = trigger.getAttribute('aria-label').split(':')[0];
  view.picker = { game, slot };
  picker.innerHTML = `<div class="dialog-content">
    <div class="panel-head"><div><p class="dialog-intro">${escapes(title)}</p><h2 id="picker-title">Выберите карту</h2></div>
    <button type="button" class="btn btn-icon" data-picker-action="close" aria-label="Закрыть выбор" autofocus>${icon('close', 21)}</button></div>
    <p class="picker-hint">${game === 'holdem' ? 'Карты, уже занятые в раздаче, недоступны.' : 'Выберите достоинство. Число доступных карт зависит от количества колод.'}</p>
    ${game === 'holdem' ? pokerPickerGrid(blocked, current) : blackjackPickerGrid(blocked, current)}
    <div class="dialog-actions">${current != null ?
      `<button class="btn btn-quiet" type="button" data-picker-action="remove">${icon('minus', 17)} Убрать карту</button>` : '<span></span>'}
      <button class="btn btn-outline" type="button" data-picker-action="close">Отмена</button>
    </div>
  </div>`;
  picker.showModal();
  document.body.classList.add('has-dialog');
  (picker.querySelector('[data-card][aria-pressed="true"]') ?? picker.querySelector('[data-card]:enabled'))?.focus();
}

function editCard(value) {
  if (!view.picker) return;
  const { game, slot } = view.picker;
  const target = pickerData(game, slot);
  if (value !== null && target.blocked.has(value)) return;
  const token = slot === 'new' ? `p${games.blackjack.input.hand.length}` : slot;
  picker.close();
  const selector = value === null
    ? [`[data-pick="${token}"]`, '[data-action="bj-add"]', '[data-pick="p1"]']
    : `[data-pick="${token}"]`;
  updateGame(game, target.set.bind(null, value), selector);
}

function onClick(event) {
  const hit = event.target.closest('button, a');
  if (!hit || hit.disabled) return;
  if (hit.id === 'menu-toggle') {
    setMenu(!header.classList.contains('menu-open'));
    return;
  }
  if (hit.closest('.main-nav')) {
    if (header.classList.contains('menu-open')) {
      setMenu(false);
      document.getElementById('menu-toggle').focus({ preventScroll: true });
    }
  }
  if (hit.matches('.skip-to')) {
    event.preventDefault();
    main.focus();
    return;
  }
  if (hit.dataset.pick) {
    openPicker(hit, hit.dataset.pick);
    return;
  }
  if (picker.contains(hit)) {
    if (hit.dataset.card !== undefined) editCard(Number(hit.dataset.card));
    if (hit.dataset.pickerAction === 'remove') editCard(null);
    if (hit.dataset.pickerAction === 'close') picker.close();
    return;
  }
  const { action, scenario, move, index } = hit.dataset;
  const game = view.route;
  if (action === 'start') {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    view.animate = true;
  } else if (action === 'scenario') {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    loadScenario(hit.hash.slice(1), scenario);
  } else if (action === 'example') loadScenario(game, scenario, true);
  else if (action === 'reset' && games[game]) {
    clearRun(game);
    games[game].input = game === 'holdem' ? blankHoldem() : blankBlackjack();
    games[game].rulesOpen = false;
    repopulate({ selector: '[data-action="reset"]' });
  } else if (action === 'compute' && games[game]) run(game, true);
  else if (action === 'cancel' && games[game]) {
    clearRun(game); patchResult(game); showResult(game).focus({ preventScroll: true });
    announcer.textContent = 'Расчёт отменён.';
  }
  else if (action === 'add-player') updateGame('holdem', input => {
    if (input.players.length < 10) input.players.push([null, null]);
  }, `[data-pick="h${games.holdem.input.players.length}-0"]`);
  else if (action === 'remove-player') updateGame('holdem', input => {
    if (input.players.length > 2 && Number(index) > 0) input.players.splice(Number(index), 1);
  }, '[data-action="add-player"]');
  else if (action === 'bj-add') openPicker(hit, 'new');
  else if (action === 'select-player') {
    games.holdem.selected = Number(index);
    patchResult('holdem', true);
    main.querySelector(`[data-action="select-player"][data-index="${index}"]`)?.focus({ preventScroll: true });
  } else if (action === 'select-move') {
    games.blackjack.selected = move;
    patchResult('blackjack', true);
    main.querySelector(`[data-move="${move}"]`)?.focus({ preventScroll: true });
  } else if (action === 'quiz-reset') {
    study.answers.delete(view.subpage);
    repopulate({ selector: '[name="answer"]' });
  }
}

document.addEventListener('click', onClick);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header.classList.contains('menu-open')) {
    setMenu(false);
    document.getElementById('menu-toggle').focus();
  }
});
picker.addEventListener('click', (event) => {
  if (event.target === picker) picker.close();
});
picker.addEventListener('keydown', event => {
  const { target, key } = event;
  if (!target.matches('[data-card]') || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) return;
  event.preventDefault();
  const rect = target.getBoundingClientRect();
  const vertical = key === 'ArrowUp' || key === 'ArrowDown';
  const direction = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
  let next, shortest = Infinity;
  for (const cell of picker.querySelectorAll('[data-card]:enabled')) {
    const pos = cell.getBoundingClientRect();
    const dy = pos.top - rect.top, dx = pos.left - rect.left;
    if (!vertical && Math.abs(dy) >= 1) continue;
    const distance = direction * (vertical ? dy : dx);
    if (distance < 1) continue;
    const score = vertical ? distance * 100 + Math.abs(dx) : distance;
    if (score < shortest) { shortest = score; next = cell; }
  }
  next?.focus();
});
picker.addEventListener('close', () => {
  if (picker.open) return;
  view.picker = null;
  document.body.classList.remove('has-dialog');
});
main.addEventListener('toggle', ({ target }) => {
  if (target.isConnected && target.matches('details.rules')) games.blackjack.rulesOpen = target.open;
}, true);
main.addEventListener('change', ({ target }) => {
  const field = target.dataset.setting;
  if (field && view.route === 'holdem') updateGame('holdem', input => { input.trials = Number(target.value); }, '#sim-count');
  if (field && view.route === 'blackjack') {
    games.blackjack.rulesOpen = true;
    updateGame('blackjack', input => {
      input.rules[field] = target.type === 'checkbox' ? target.checked :
        field === 'hitSoft17' ? target.value === 'true' : Number(target.value);
    }, `#${target.id}`);
  }
  if (target.matches('[name="answer"]') && view.route === 'learning') {
    study.answers.set(view.subpage, { value: Number(target.value), submitted: false });
    target.form.querySelector('[type="submit"]').disabled = false;
  }
});
main.addEventListener('submit', event => {
  const id = event.target.dataset.quiz;
  if (!id) return;
  event.preventDefault();
  const lesson = lessonById(id);
  const answer = study.answers.get(id);
  if (!lesson || !answer || answer.submitted) return;
  answer.submitted = true;
  if (lesson.quiz[2] === answer.value) {
    study.done.add(id);
    writeStorage('localStorage', 'river-lab.progress.v1', JSON.stringify([...study.done]));
  }
  repopulate({ selector: '#quiz-feedback', scroll: true });
});
main.addEventListener('input', ({ target }) => {
  if (target.id === 'pot-cost') {
    study.pot.cost = Number(target.value);
    document.getElementById('pot-cost-out').textContent = target.value;
  } else if (target.id === 'pot-equity') {
    study.pot.equity = Number(target.value);
    document.getElementById('pot-equity-out').textContent = `${target.value}%`;
  } else return;
  document.getElementById('pot-result').innerHTML = potResult(study.pot);
});
window.addEventListener('hashchange', mount);
mount();
