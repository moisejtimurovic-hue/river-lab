import { lessons, tracks, lessonById } from '../data/lessons.js';
import { cardMarkup, icon, miniLabel, percent, signed, toolIntro, delayTd } from './common.js';

const labelIndex = index => String(index + 1).padStart(2, '0');
const countDone = (collection, done) => collection.filter(({ id }) => done.has(id)).length;

export function learningView(subpage, state) {
  const lesson = lessonById(subpage);
  const track = lesson?.track ?? (subpage === 'blackjack' ? 'blackjack' : 'holdem');
  const collection = lessons.filter(l => l.track === track);
  const complete = countDone(lessons, state.done);
  const meter = `<div class="course-heading-meter"><span>${icon('target', 17)} Ваш прогресс</span><strong>${complete} / ${lessons.length}</strong></div>`;
  return `<section class="workspace learning shell" aria-labelledby="view-title">
    ${toolIntro('learning', lesson ? lesson.title : 'Обучение', lesson?.intro ?? 'Разбирайте математику шаг за шагом, проверяйте себя и переносите примеры в калькуляторы.', meter)}
    ${lesson ? lessonContent(lesson, collection, state) : courseContent(collection, track, state)}
  </section>`;
}

function courseContent(collection, track, state) {
  const detail = tracks.find(t => t.id === track);
  return `<nav class="track-links" aria-label="Учебные треки">${tracks.map(t => {
    const selected = t.id === track;
    const items = lessons.filter(l => l.track === t.id);
    return `<a href="#learning/${t.id}" class="track-link ${t.id}${selected ? ' current' : ''}"${selected ? ' aria-current="page"' : ''}>
      <span class="directory-icon ${t.id}">${icon(t.icon, 23)}</span>
      <span><b>${t.title}</b><small>${t.subtitle}</small></span><strong>${countDone(items, state.done)} / ${items.length}</strong>
    </a>`;
  }).join('')}</nav>
  <div class="panel course-panel">
    <div class="course-panel-head"><h2>${detail.title}</h2><span class="mono">${collection.length} УРОКОВ</span></div>
    <div class="lesson-list">${collection.map((l, index) => `<a class="lesson-item reveal-small" ${delayTd(index)} href="#learning/${l.id}">
      <span class="lesson-no">${state.done.has(l.id) ? icon('check', 19) : labelIndex(index)}</span>
      <span class="lesson-item-copy"><strong>${l.title}</strong><span>${l.intro}</span></span>
      <span class="lesson-time">${l.time} мин</span><span class="lesson-arrow">${icon('arrow', 20)}</span>
    </a>`).join('')}</div>
  </div>`;
}

function lessonContent(lesson, collection, state) {
  const index = collection.indexOf(lesson);
  const previous = collection[index - 1], next = collection[index + 1];
  return `<nav class="lesson-crumbs" aria-label="Путь урока"><a href="#learning/${lesson.track}">${icon('arrow', 16)} К треку</a>
    <span>${tracks.find(track => track.id === lesson.track).title} / ${labelIndex(index)} · ${lesson.time} мин</span></nav>
    <div class="work-grid lesson-grid">
      <article class="panel reading">
        ${lesson.blocks.map(([title, text]) => `<section><h2>${title}</h2><p>${text}</p></section>`).join('')}
        ${lesson.demo ? `<div class="lesson-demo">${miniLabel(lesson.demo.label)}
          <div class="card-row">${lesson.demo.cards.map(card => cardMarkup(card, lesson.track)).join('')}</div><p>${lesson.demo.text}</p></div>` : ''}
        ${lesson.interactive === 'pot' ? potLab(state) : ''}
        <div class="lesson-cta">
          <div><strong>Проверьте на картах</strong><p>Пример откроется с уже заполненной раздачей.</p></div>
          <a class="btn btn-primary" href="#${lesson.track}" data-action="scenario" data-scenario="${lesson.scenario}">Открыть пример ${icon('arrow', 19)}</a>
        </div>
      </article>
      <aside class="panel quiz-panel" aria-labelledby="quiz-title">
        <div class="quiz-head">${miniLabel('САМОПРОВЕРКА', icon('target', 16))}${state.done.has(lesson.id) ? '<span class="badge tone-blue">Пройдено</span>' : ''}</div>
        <div id="quiz-wrap">${quiz(lesson, state)}</div>
      </aside>
    </div>
    <div class="lesson-neighbors">
      ${previous ? `<a class="btn btn-outline" href="#learning/${previous.id}"><span class="flipped">${icon('arrow', 18)}</span> ${previous.title}</a>` : '<span></span>'}
      ${next ? `<a class="btn btn-outline" href="#learning/${next.id}">${next.title} ${icon('arrow', 18)}</a>` : `<a class="btn btn-outline" href="#learning/${lesson.track}">К списку уроков ${icon('arrow', 18)}</a>`}
    </div>`;
}

export function quiz(lesson, state) {
  const [question, options, right, explanation] = lesson.quiz;
  const answer = state.answers.get(lesson.id);
  return `<form data-quiz="${lesson.id}">
    <fieldset class="quiz-options">
      <legend id="quiz-title">${question}</legend>
      ${options.map((option, index) => `<label class="quiz-option ${answer?.submitted && right === index ? 'correct' : answer?.submitted && answer.value === index ? 'incorrect' : ''}">
        <input type="radio" name="answer" value="${index}"${answer?.value === index ? ' checked' : ''}${answer?.submitted ? ' disabled' : ''}>
        <span>${option}</span></label>`).join('')}
    </fieldset>
    ${answer?.submitted ? `<div class="quiz-feedback ${answer.value === right ? '' : 'try-again'}" id="quiz-feedback" tabindex="-1">
      <strong>${answer.value === right ? 'Верно!' : 'Не совсем'}</strong><p>${explanation}</p>
    </div>${answer.value !== right ? `<button type="button" class="btn btn-outline" data-action="quiz-reset">Попробовать ещё раз ${icon('reset', 17)}</button>` : ''}`
    : `<button type="submit" class="btn btn-primary" ${answer ? '' : 'disabled'}>Проверить ответ ${icon('arrow', 18)}</button>`}
  </form>`;
}

function potLab({ pot }) {
  return `<div class="lesson-demo pot-lab">
    ${miniLabel('МИНИ-ЛАБОРАТОРИЯ', icon('sliders', 16))}
    <p>Банк с чужой ставкой — 90 фишек. Меняйте цену колла и своё эквити.</p>
    <label for="pot-cost">Колл <output id="pot-cost-out" for="pot-cost">${pot.cost}</output></label>
    <input type="range" id="pot-cost" min="5" max="90" step="5" value="${pot.cost}">
    <label for="pot-equity">Ваше эквити <output id="pot-equity-out" for="pot-equity">${pot.equity}%</output></label>
    <input type="range" id="pot-equity" min="0" max="100" value="${pot.equity}">
    <p id="pot-result">${potResult(pot)}</p>
  </div>`;
}

export const potResult = ({ cost, equity }) =>
  `Порог: <strong>${percent(cost / (90 + cost))}</strong> · EV колла: <strong>${signed(equity / 100 * (90 + cost) - cost, 1)}</strong> фишек`;
