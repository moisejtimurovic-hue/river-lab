import { handValue } from '../core/blackjack.js';
import {
  icon, cardSlot, cardMarkup, miniLabel, toolIntro, panelTitle, exampleButton,
  percent, decimal, signed, emptyResult, computeState,
} from './common.js';

const moves = {
  hit: { title: 'Hit', label: 'Взять карту', text: 'Возьмите карту. После каждого добора модель заново сравнивает Hit и Stand с учётом оставшихся карт.' },
  stand: { title: 'Stand', label: 'Остановиться', text: 'Больше не берите карты: сравните очки с финальным результатом дилера.' },
  double: { title: 'Double Down', label: 'Удвоить ставку', text: 'Поставьте ещё одну единицу, возьмите ровно одну карту и остановитесь. Выигрыш и проигрыш удваиваются.' },
  split: { title: 'Split', label: 'Разделить пару', text: 'Разделите карты на две руки. Расчёт учитывает ставки и общий счёт двух рук против одного дилера.' },
  surrender: { title: 'Surrender', label: 'Сдаться', text: 'Закончите раунд с потерей половины исходной ставки после проверки дилера на блэкджек.' },
  natural: { title: 'Блэкджек', label: 'Натуральные 21', text: 'Сразу расчёт выплаты. При блэкджеке у дилера исходная ставка возвращается.' },
  bust: { title: 'Перебор', label: 'Рука проиграла', text: 'При переборе ставка проигрывает независимо от руки дилера.' },
};

const ruleCheck = (rules, key, label, detail, disabled) => `<label class="rule-check">
  <span><b>${label}</b><small>${detail}</small></span>
  <input type="checkbox" id="rule-${key}" data-setting="${key}" ${rules[key] ? ' checked' : ''}${disabled ? ' disabled' : ''}>
</label>`;
const ruleSelect = (key, label, entries, chosen) => `<label class="select-group"><span>${label}</span>
  <select id="rule-${key}" data-setting="${key}">${entries.map(([value, text]) => `<option value="${value}"${String(value) === String(chosen) ? ' selected' : ''}>${text}</option>`).join('')}</select></label>`;

export function blackjackView(state) {
  const { hand, dealer, rules } = state.input;
  const known = hand.filter(rank => rank !== null);
  const value = handValue(known);
  const ready = hand.length >= 2 && !hand.includes(null) && dealer !== null;
  const count = new Uint8Array(14);
  for (const rank of [...known, dealer]) if (rank !== null) count[rank]++;
  const tableError = count.some(n => n > 4 * rules.decks) ? 'Для выбранного числа колод таких карт слишком много. Измените карты или число колод.'
    : !hand.includes(null) && hand.slice(2).some((_, i) => handValue(hand.slice(0, i + 2)).total >= 21)
      ? 'После 21 очка или перебора нельзя добирать. Уберите или замените карту.' : '';
  const add = !hand.includes(null) && hand.length < 21 && value.total < 21;
  const aside = `${exampleButton('blackjack')}<button type="button" class="btn btn-quiet reset-btn" data-action="reset">${icon('reset', 17)} Сбросить</button>`;
  const decksText = `${rules.decks} ${rules.decks === 1 ? 'колода' : rules.decks < 5 ? 'колоды' : 'колод'}`;
  return `<section class="workspace shell" aria-labelledby="view-title">
    ${toolIntro('blackjack', 'Blackjack', 'Сравните решения по математическому ожиданию с учётом своей руки и правил стола.', aside)}
    <div class="work-grid">
      <div class="panel table-panel bj-panel">
        ${panelTitle('Ситуация за столом', 'Выбирайте достоинства карт: масти не влияют на счёт.', '<span class="badge tone-lilac">1 игрок</span>')}
        <div class="board-zone bj-deal">
          <div class="bj-hand"><div class="board-title"><span>Ваша рука</span>
            ${known.length ? `<span class="badge ${value.bust ? 'tone-error' : 'tone-blue'}">${value.total} ${value.bust ? '· перебор' : value.soft ? '· soft' : '· hard'}</span>` : ''}</div>
            <div class="card-row bj-cards">${hand.map((rank, i) => cardSlot(`p${i}`, rank, `Карта игрока ${i + 1}`, 'blackjack')).join('')}
            ${add ? `<button type="button" class="card-slot add-card" data-action="bj-add" aria-label="Добавить карту игрока" aria-haspopup="dialog">${cardMarkup(null, 'blackjack')}</button>` : ''}</div>
            <span class="board-hint">Нажмите на карту, чтобы изменить или убрать её.</span>
          </div>
          <div class="bj-hand bj-dealer"><div class="board-title"><span>Дилер</span></div>
            <div class="card-row">${cardSlot('dealer', dealer, 'Открытая карта дилера', 'blackjack')}${cardMarkup(null, 'blackjack', { back: true })}</div>
            <span class="board-hint">Одна карта открыта.</span>
          </div>
        </div>
        <details class="rules" ${state.rulesOpen ? 'open' : ''}>
          <summary><span class="rules-icon">${icon('sliders', 19)}</span><span><strong>Правила стола</strong><small>${decksText} · ${rules.hitSoft17 ? 'H17' : 'S17'} · ${rules.payout === 1.5 ? '3:2' : '6:5'}</small></span>${icon('chevron', 18)}</summary>
          <div class="rules-config">
            <div class="rule-selects">
              ${ruleSelect('decks', 'Колоды', [1, 2, 4, 6, 8].map(n => [n, `${n}`]), rules.decks)}
              ${ruleSelect('hitSoft17', 'Soft 17 дилера', [[false, 'Stand (S17)'], [true, 'Hit (H17)']], rules.hitSoft17)}
              ${ruleSelect('payout', 'Выплата BJ', [[1.5, '3:2'], [1.2, '6:5']], rules.payout)}
            </div>
            ${ruleCheck(rules, 'double', 'Double Down', 'На первых двух картах')}
            ${ruleCheck(rules, 'split', 'Split', 'Один сплит одинаковых достоинств')}
            ${ruleCheck(rules, 'doubleAfterSplit', 'Double после Split', 'Кроме разделённых тузов', !rules.double || !rules.split)}
            ${ruleCheck(rules, 'surrender', 'Late Surrender', 'Отказ за половину ставки после проверки')}
            <p>Модель: американская закрытая карта и проверка на блэкджек с A или 10. На каждый разделённый туз выдаётся одна карта. Страховка не моделируется.</p>
          </div>
        </details>
        <div class="compute-bar">
          <span class="compute-hint${tableError ? ' input-error' : ''}"${tableError ? ' role="alert"' : ''}>${tableError || (ready ? 'Ситуация задана' : 'Нужны рука игрока и карта дилера')}</span>
          <button type="button" class="btn btn-primary calculate-btn" data-action="compute"${!ready || tableError ? ' data-invalid' : ''}
            ${state.busy || !ready || tableError ? 'disabled' : ''}>${icon('chart', 19)} Анализировать ${icon('arrow', 19)}</button>
        </div>
      </div>
      <aside class="panel result-panel" aria-label="Анализ решений">
        ${panelTitle('Анализ решений', 'EV в единицах исходной ставки.', '<span class="panel-icon lilac">' + icon('blackjack', 20) + '</span>')}
        <div id="blackjack-result">${blackjackResult(state)}</div>
        <div class="panel-foot">${icon('info', 16)} <span>Колода полная за вычетом видимых карт. Результат не гарантирует выигрыш в отдельной раздаче.</span></div>
      </aside>
    </div>
    <div class="workspace-note">
      <div class="note-icon">${icon('learning', 20)}</div><div><strong>Лучшее решение может иметь отрицательный EV</strong><p>Важен средний результат, а не только вероятность победы.</p></div>
      <a class="inline-link" href="#learning/blackjack-ev">Урок о матожидании ${icon('up-right', 17)}</a>
    </div>
  </section>`;
}

export function blackjackResult(state) {
  const pending = computeState(state, 'blackjack');
  if (pending) return pending;
  const result = state.result;
  if (!result) return emptyResult('Сравнение ещё не выполнено', 'Укажите карты и правила стола, затем запустите анализ.');
  const best = result.actions.find(row => row.id === result.best);
  const active = result.actions.find(row => row.id === state.selected) ?? best;
  const terminal = ['bust', 'natural'].includes(best.id);
  const ranking = [...result.actions].sort((a, b) => b.ev - a.ev);
  const next = ranking[1];
  return `<div class="result-contents reveal-small">
    <div class="bj-best">
      <div>${miniLabel(terminal ? 'ИСХОД РУКИ' : result.close ? 'ЛИДЕР ПО ОЦЕНКЕ EV' : 'ЛУЧШИЙ ХОД ПО EV')}
        <strong>${moves[best.id].title}</strong><p>${moves[best.id].label}</p></div>
      <div><b class="${best.ev < 0 ? 'neg' : ''}">${signed(best.ev)}</b><span>EV / ставка</span></div>
    </div>
    ${result.actions.length > 1 ? `<div class="action-table" role="group" aria-label="Показать исходы для действия">
      ${ranking.map(row => `<button class="action-row" type="button" data-action="select-move" data-move="${row.id}" aria-pressed="${row.id === active.id}">
        <span><b>${moves[row.id].title}</b><small>${moves[row.id].label}</small></span>
        <span>${signed(row.ev)} ${icon('chevron', 14)}</span></button>`).join('')}
    </div>` : ''}
    <div class="outcome-bars bj-outcomes">
      <h3>Исходы · ${moves[active.id].title}</h3>
      <div class="outcome-bar" aria-hidden="true"><i class="win" style="--fraction:${active.win}"></i><i class="tie" style="--fraction:${active.tie}"></i><i class="loss" style="--fraction:${active.loss}"></i></div>
      <div class="outcome-legend">
        <div><span class="win">${active.id === 'split' ? 'Плюс' : 'Выигрыш'}</span><strong>${percent(active.win)}</strong></div>
        <div><span class="tie">${active.id === 'split' ? 'Ноль' : 'Ничья'}</span><strong>${percent(active.tie)}</strong></div>
        <div><span class="loss">${active.id === 'split' ? 'Минус' : 'Проигрыш'}</span><strong>${percent(active.loss)}</strong></div>
      </div>
      <p>${moves[active.id].text} ${active.method === 'hybrid' ? `Вероятности оценены по ${decimal(active.samples)} симуляциям. EV для этой стратегии рассчитан отдельно, без выборки.` : ''}</p>
      ${next && active.id === best.id ? `<p>${result.close ? 'Разница в EV меньше 0,0005 исходной ставки.' : `Преимущество над ${moves[next.id].title}: ${signed(best.ev - next.ev)} ставки по EV.`}</p>` : ''}
      ${result.conditional ? `<p class="peek-note">Анализ после проверки: у дилера нет блэкджека. Если не учитывать проверку, его вероятность для заданных карт — ${percent(result.naturalChance)}.</p>` : ''}
    </div>
    <details class="method-details">
      <summary>Исходы по ставкам и модель ${icon('chevron', 16)}</summary>
      <div>
        <p>${active.outcomes.map(o => `${signed(o.net, Number.isInteger(o.net) ? 0 : 1)}: ${percent(o.probability)}`).join(' · ')}</p>
        ${active.samplingMargin == null ? '' : `<p>EV по выборке: <b>${signed(active.simulationEv)}</b> ± ${decimal(active.samplingMargin, 3)} (95%). В списке действий показан EV по точной модели стратегии сплита.</p>`}
        ${result.dealer ? `<p><b>Финал дилера</b> без известных последующих доборов: ${result.dealer.map((chance, i) => `${i < 5 ? i + 17 : 'перебор'} — ${percent(chance)}`).join(' · ')}.</p>` : ''}
        <p>Stand, Hit и Double — точный расчёт с конечной колодой. Для Split EV точен при фиксированной стратегии: каждая рука играет по своей сумме и не использует доборы второй руки.${result.seed == null ? '' : ` SEED: ${result.seed}.`}</p>
      </div>
    </details>
  </div>`;
}
