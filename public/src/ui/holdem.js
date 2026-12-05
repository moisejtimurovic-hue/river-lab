import {
  icon, cardSlot, miniLabel, toolIntro, panelTitle, exampleButton,
  percent, decimal, statusDot, emptyResult, computeState,
} from './common.js';

const playerName = index => index === 0 ? 'Вы' : `Соперник ${index}`;

export function holdemView(state) {
  const { board, players, trials } = state.input;
  const selected = [...board, ...players.flat()].filter(card => card !== null).length;
  const occupied = board.filter(card => card !== null).length;
  const street = occupied === 0 ? 'Префлоп' : board.slice(0, 3).includes(null) ||
    (board[3] == null && board[4] != null) ? 'Частичный борд' : ['Флоп', 'Тёрн', 'Ривер'][occupied - 3];
  const aside = `${exampleButton('holdem')}<button type="button" class="btn btn-quiet reset-btn" data-action="reset">${icon('reset', 17)} Сбросить</button>`;
  const boardGroup = (title, start, length) => `<div class="board-group"><span class="slot-label">${title}</span>
    <div class="card-row">${board.slice(start, start + length).map((value, i) => cardSlot(`b${start + i}`, value,
      `${title}${length > 1 ? ` ${i + 1}` : ''}`, 'holdem')).join('')}</div></div>`;
  return `<section class="workspace shell" aria-labelledby="view-title">
    ${toolIntro('holdem', 'Texas Hold’em', 'Вычислите долю банка каждой руки. Неизвестные карты движок доберёт из оставшейся колоды.', aside)}
    <div class="work-grid">
      <div class="panel table-panel">
        ${panelTitle('Карты раздачи', 'Нажмите на слот, чтобы выбрать или заменить карту.', `<span class="badge tone-blue">${street}</span>`)}
        <div class="board-zone">
          <div class="board-title"><span>${icon('holdem', 16)} Общие карты</span><span class="mono">${occupied} / 5</span></div>
          <div class="board-groups">${boardGroup('Флоп', 0, 3)}${boardGroup('Тёрн', 3, 1)}${boardGroup('Ривер', 4, 1)}</div>
        </div>
        <div class="players-zone">
          <div class="table-label"><span>Участники</span><span class="mono">${decimal(players.length)} / 10</span></div>
          <div class="player-list">${players.map((hand, index) => `<div class="player-row">
            <div class="player-name"><span class="player-avatar ${index === 0 ? 'is-hero' : ''}">${index === 0 ? icon('brand', 20) : `P${index + 1}`}</span>
            <div><strong>${playerName(index)}</strong><span>${hand.every(card => card === null) ? 'Случайная рука' : hand.includes(null) ? 'Одна карта известна' : 'Обе карты известны'}</span></div></div>
            <div class="card-row mini-row">${hand.map((value, i) => cardSlot(`h${index}-${i}`, value,
              `${playerName(index)}, карта ${i + 1}`, 'holdem', 'случайная')).join('')}</div>
            ${index > 0 && players.length > 2 ? `<button type="button" class="btn btn-icon remove-player" data-action="remove-player" data-index="${index}" aria-label="Удалить: ${playerName(index)}" title="Удалить участника">${icon('close', 16)}</button>` : '<span class="remove-spacer"></span>'}
          </div>`).join('')}</div>
          <button type="button" class="btn btn-quiet add-player" data-action="add-player"${players.length >= 10 ? ' disabled' : ''}>${icon('plus', 18)} Добавить соперника</button>
        </div>
        <div class="compute-bar">
          <label class="select-group"><span>Объём симуляции</span><select id="sim-count" data-setting="trials">
            ${[10_000, 35_000, 100_000, 250_000].map(n => `<option value="${n}"${trials === n ? ' selected' : ''}>${decimal(n)} раздач</option>`).join('')}
          </select></label>
          <button type="button" class="btn btn-primary calculate-btn" data-action="compute"${state.busy ? ' disabled' : ''}>${icon('chart', 19)} Рассчитать эквити ${icon('arrow', 19)}</button>
        </div>
      </div>
      <aside class="panel result-panel" aria-label="Эквити игроков">
        ${panelTitle('Результаты', 'Шансы на шоудауне · все игроки в раздаче.', '<span class="panel-icon">' + icon('chart', 20) + '</span>')}
        <div id="holdem-result">${holdemResult(state)}</div>
        <div class="panel-foot">${icon('info', 16)} <span>${selected ? `Известно карт: ${selected} из ${board.length + players.length * 2}.` : 'Нет закреплённых карт.'} Ставки и фолды не моделируются.</span></div>
      </aside>
    </div>
    <div class="workspace-note">
      <div class="note-icon">${icon('learning', 20)}</div><div><strong>Почему эквити не равно шансу победы?</strong><p>При делении банка в эквити засчитывается только ваша доля.</p></div>
      <a class="inline-link" href="#learning/equity">Урок об эквити ${icon('up-right', 17)}</a>
    </div>
  </section>`;
}

export function holdemResult(state) {
  const pending = computeState(state, 'holdem');
  if (pending) return pending;
  const result = state.result;
  if (!result) return emptyResult('Эквити ещё не рассчитано', 'Выберите известные карты и запустите расчёт. Пустые слоты будут заполнены случайно.');
  const active = state.selected ?? 0;
  const hero = result.players[active], exact = result.method === 'exact';
  return `<div class="result-contents reveal-small">
    <div class="result-meta">${statusDot(exact ? 'Точный перебор' : 'Монте-Карло', 'badge')}<span class="mono">${decimal(result.samples)} ${exact ? 'исходов' : 'симуляций'}</span></div>
    <div class="equity-spotlight">
      <div class="equity-ring" aria-hidden="true" style="--share:${Math.max(0, Math.min(100, hero.equity * 100))}%"><span>${icon('holdem', 27)}</span></div>
      <div>${miniLabel(active === 0 ? 'ВАШЕ ЭКВИТИ' : `ЭКВИТИ / ${playerName(active)}`)}<strong>${percent(hero.equity)}</strong>
      <p>${exact ? 'Доля банка при полном переборе' : hero.margin === null ? 'В выборке доля не менялась' : `≈ ±${decimal(hero.margin * 100, 2)} п. п. (95%)`}</p></div>
    </div>
    <div class="outcome-bars">
      <div class="outcome-bar" aria-hidden="true"><i class="win" style="--fraction:${hero.win}"></i><i class="tie" style="--fraction:${hero.tie}"></i><i class="loss" style="--fraction:${hero.loss}"></i></div>
      <div class="outcome-legend">
        <div><span class="win">Победа</span><strong>${percent(hero.win)}</strong></div>
        <div><span class="tie">Делёж</span><strong>${percent(hero.tie)}</strong></div>
        <div><span class="loss">Поражение</span><strong>${percent(hero.loss)}</strong></div>
      </div>
    </div>
    <table class="equity-table">
      <caption class="sr-only">Результат по игрокам</caption>
      <thead><tr><th scope="col">Игрок</th><th scope="col">Equity</th><th scope="col">Победа</th><th scope="col">Делёж</th></tr></thead>
      <tbody>${result.players.map((row, index) => `<tr${active === index ? ' class="selected-equity"' : ''}>
        <th scope="row"><button type="button" class="equity-player" data-action="select-player" data-index="${index}" aria-pressed="${active === index}">
          ${playerName(index)} ${icon('chevron', 13)}</button></th><td class="hi">${percent(row.equity)}</td><td>${percent(row.win)}</td><td>${percent(row.tie)}</td>
      </tr>`).join('')}</tbody>
    </table>
    <details class="method-details">
      <summary>Как читать результат ${icon('chevron', 16)}</summary>
      <div><p><b>Equity</b> — ожидаемая доля банка: победа даёт 100%, а делёж с двумя другими игроками — ⅓. В колонке «Делёж» — вероятность закончить раздачу среди нескольких победителей. Нажмите на имя игрока, чтобы показать его диаграмму.</p>
      <p>Неизвестные карты равновероятны и выдаются без возвращения. Пространство: ${decimal(BigInt(result.combinations))} вариантов.${exact ? '' : ` Погрешность рассчитана по выборке; SEED: ${result.seed}.`}</p></div>
    </details>
  </div>`;
}
