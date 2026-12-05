import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { makeServer } from './serve.mjs';

let server, browser, base;
const channel = process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' &&
  [process.env.ProgramFiles, process.env.LOCALAPPDATA].some(p => p && existsSync(join(p, 'Google', 'Chrome', 'Application', 'chrome.exe')))
  ? 'chrome' : undefined);

before(async () => {
  browser = await chromium.launch({ channel, args: ['--enable-unsafe-swiftshader'] });
  server = makeServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/`;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await browser?.close();
});

async function usingPage(exercise, settings = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...settings });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', item => { if (item.type() === 'error') errors.push(item.text()); });
  try {
    await exercise(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

const action = (page, name) => page.locator(`[data-action="${name}"]`);
const slot = (page, name) => page.locator(`[data-pick="${name}"]`);
const rank = (page, id) => page.locator(`dialog [data-card="${id}"]`);
const route = (page, name) => page.locator(`.main-nav a[href="#${name}"]`);
const result = (page, select) => page.locator(select).waitFor({ state: 'visible' });
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
async function choose(page, field, id) {
  await slot(page, field).click();
  await rank(page, id).click();
  await page.locator('dialog').waitFor({ state: 'hidden' });
}

test('desktop: animated Start enters Hold’em; active navigation and replay work', async () => {
  await usingPage(async page => {
    await page.goto(base);
    await result(page, '.hero-object.gl-active canvas');
    assert.equal(await page.locator('.btn.menu-toggle').isVisible(), false);
    const transform = await page.locator('.art-card-a').evaluate(el => getComputedStyle(el).transform);
    await page.waitForFunction(previous => getComputedStyle(document.querySelector('.art-card-a')).transform !== previous, transform);
    await page.locator('.hero-start').click();
    await page.locator('.intro.departing[inert]').waitFor({ state: 'attached' });
    await result(page, '.equity-spotlight strong');
    await page.locator('.intro.departing').waitFor({ state: 'detached' });
    assert.equal(await route(page, 'holdem').getAttribute('aria-current'), 'page');
    assert.equal(await page.locator('.equity-spotlight strong').textContent(), '49,1%');
    await action(page, 'select-player').nth(1).click();
    assert.equal(await page.locator('.equity-spotlight strong').textContent(), '50,9%');
    await page.locator('.replay-link').click();
    await result(page, '.hero-object.gl-active canvas');
    await page.locator('.skip-intro').click();
    await result(page, '.equity-spotlight');
    assert.equal(await page.locator('.departing').count(), 0);
    assert.equal(await noOverflow(page), true);
  }, { reducedMotion: 'no-preference' });
});

test('Hold’em picker: locked cards, replacing, keyboard dismissal, reset, add/remove, and both methods', async () => {
  await usingPage(async page => {
    await page.goto(`${base}#holdem`);
    await result(page, '.equity-spotlight');
    await slot(page, 'b3').click();
    assert.equal(await rank(page, 25).isDisabled(), true);
    assert.equal(await page.locator(':focus').getAttribute('data-card'), '12');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator(':focus').getAttribute('data-card'), '10');
    await rank(page, 12).click();
    assert.match(await slot(page, 'b3').getAttribute('aria-label'), /A пик/);
    assert.equal(await page.locator(':focus').getAttribute('data-pick'), 'b3');
    await action(page, 'compute').click();
    await result(page, '.result-meta');
    assert.match(await page.locator('.result-meta').textContent(), /44 исходов/);

    await slot(page, 'b3').click();
    assert.equal(await rank(page, 12).getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    assert.match(await slot(page, 'b3').getAttribute('aria-label'), /A пик/);
    await slot(page, 'b3').click();
    await page.locator('[data-picker-action="remove"]').click();
    assert.match(await slot(page, 'b3').getAttribute('aria-label'), /Выбрать/);
    await action(page, 'add-player').click();
    assert.equal(await page.locator('.player-row').count(), 3);
    await action(page, 'remove-player').filter({ has: page.locator('.icon') }).first().click();
    assert.equal(await page.locator('.player-row').count(), 2);

    await action(page, 'reset').click();
    assert.equal(await page.locator('.card-empty').count(), 9);
    await page.locator('#sim-count').selectOption('10000');
    await action(page, 'compute').click();
    await result(page, '.result-meta');
    assert.match(await page.locator('.result-meta').textContent(), /Монте-Карло/);
    await page.locator('.method-details summary').click();
    assert.match(await page.locator('.method-details').innerText(), /SEED: \d+/);
    await page.evaluate(() => {
      document.querySelector('[data-action="compute"]').click();
      document.querySelector('[data-action="cancel"]').click();
    });
    assert.match(await page.locator('#holdem-result').textContent(), /ещё не рассчитано/);
    await action(page, 'example').click();
    await result(page, '.equity-spotlight');
    assert.match(await page.locator('.result-meta').textContent(), /990 исходов/);
  });
});

test('Blackjack: finite-shoe limits, configurable options, and dynamic action distribution', async () => {
  await usingPage(async page => {
    await page.goto(`${base}#blackjack`);
    await result(page, '.bj-best');
    assert.equal(await page.locator('.bj-best strong').textContent(), 'Split');
    await page.locator('[data-move="stand"]').click();
    assert.equal(await page.locator('[data-move="stand"]').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('.bj-outcomes h3').textContent(), /Stand/);
    await page.locator('.rules summary').click();
    await page.locator('#rule-decks').selectOption('1');
    await page.locator('#rule-hitSoft17').selectOption('true');
    await page.locator('#rule-surrender').check();
    await page.locator('#rule-split').uncheck();
    assert.equal(await page.locator('#rule-doubleAfterSplit').isDisabled(), true);
    await action(page, 'compute').click();
    await result(page, '.bj-best');
    assert.equal(await page.locator('[data-move="split"]').count(), 0);
    assert.equal(await page.locator('[data-move="surrender"]').count(), 1);
    assert.match(await page.locator('.rules summary').textContent(), /1 колода · H17/);

    await choose(page, 'p0', 2);
    await choose(page, 'p1', 2);
    await choose(page, 'dealer', 2);
    await action(page, 'bj-add').click();
    await rank(page, 2).click();
    await action(page, 'bj-add').click();
    assert.equal(await rank(page, 2).isDisabled(), true);
    await page.locator('dialog [data-picker-action=close]').first().click();
    await choose(page, 'p0', 1);
    await choose(page, 'p1', 10);
    assert.match(await page.locator('.input-error').textContent(), /нельзя добирать/);
    assert.equal(await action(page, 'compute').isDisabled(), true);
    await slot(page, 'p2').click();
    await page.locator('[data-picker-action=remove]').click();
    assert.equal(await slot(page, 'p2').count(), 0);

    await action(page, 'reset').click();
    assert.equal(await action(page, 'compute').isDisabled(), true);
    await choose(page, 'p0', 1);
    await choose(page, 'p1', 12);
    await choose(page, 'dealer', 1);
    await action(page, 'compute').click();
    await result(page, '.bj-best');
    assert.equal(await page.locator('.bj-best strong').textContent(), 'Блэкджек');
  });
});

test('Learning: incorrect/correct feedback, persistent progress, calculator links, and Pot Odds slider', async () => {
  await usingPage(async page => {
    await page.goto(`${base}#learning/equity`);
    await page.getByRole('radio', { name: '30%', exact: true }).check();
    await page.getByRole('button', { name: 'Проверить ответ' }).click();
    assert.match(await page.locator('#quiz-feedback').textContent(), /Не совсем/);
    await action(page, 'quiz-reset').click();
    await page.getByRole('radio', { name: '35%', exact: true }).check();
    await page.getByRole('button', { name: 'Проверить ответ' }).click();
    assert.match(await page.locator('#quiz-feedback').textContent(), /Верно/);
    await page.reload();
    assert.match(await page.locator('.quiz-head').textContent(), /Пройдено/);
    assert.match(await page.locator('.course-heading-meter').textContent(), /1 \/ 10/);
    await page.locator('a[href="#learning/pot-odds"]').click();
    await page.locator('#pot-cost').press('ArrowRight');
    assert.match(await page.locator('#pot-result').textContent(), /28,0%/);
    await action(page, 'scenario').click();
    await result(page, '.equity-spotlight');
    assert.match(await slot(page, 'b3').getAttribute('aria-label'), /7 бубен/);
    await route(page, 'learning').click();
    await page.locator('.track-link.blackjack').click();
    await page.locator('a[href="#learning/blackjack-ev"]').click();
    await action(page, 'scenario').click();
    await result(page, '.bj-best');
    assert.equal(await page.locator('.bj-best strong').textContent(), 'Double Down');
  });
});

test('small touch viewport: readable fallback, reduced motion, mobile nav and card selection', async () => {
  await usingPage(async page => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl' ? null : get.call(this, type, ...args);
      };
    });
    await page.goto(base);
    await result(page, '.art-fallback');
    assert.equal(await page.locator('.gl-active').count(), 0);
    assert.equal(await page.locator('.art-fallback').evaluate(svg => getComputedStyle(svg).animationName), 'none');
    assert.equal(await noOverflow(page), true);
    await page.locator('.hero-start').tap();
    await result(page, '.equity-spotlight');
    assert.equal(await page.locator('.departing').count(), 0);
    await slot(page, 'b3').tap();
    await rank(page, 12).tap();
    assert.match(await slot(page, 'b3').getAttribute('aria-label'), /A пик/);
    assert.equal(await noOverflow(page), true);
    await page.locator('.menu-toggle').tap();
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
    await route(page, 'blackjack').tap();
    await result(page, '.bj-best');
    assert.equal(await noOverflow(page), true);
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');
    await page.locator('.menu-toggle').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');
  }, { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
});

test('tablet: every section fits the viewport; same-document history works', async () => {
  await usingPage(async page => {
    await page.goto(base);
    await page.locator('.intro-directory a[href="#blackjack"]').click();
    await result(page, '.bj-best');
    assert.equal(await noOverflow(page), true);
    await route(page, 'learning').click();
    await result(page, '.course-panel');
    assert.equal(await noOverflow(page), true);
    await page.locator('a[href="#learning/holdem-hands"]').click();
    await result(page, '.quiz-panel');
    assert.equal(await noOverflow(page), true);
    await page.goBack();
    await result(page, '.course-panel');
    await page.goBack();
    await result(page, '.bj-best');
    await page.goBack();
    await result(page, '.hero-start');
  }, { viewport: { width: 800, height: 1024 }, isMobile: true, hasTouch: true });
});

test('worker unavailable: show a readable error and allow resetting the scenario', async () => {
  await usingPage(async page => {
    await page.addInitScript(() => {
      window.Worker = class { constructor() { throw new Error('Worker disabled'); } };
    });
    await page.goto(`${base}#holdem`);
    await result(page, '.compute-state [role="alert"]');
    assert.match(await page.locator('.compute-state').innerText(), /Web Workers/);
    await action(page, 'reset').click();
    assert.equal(await page.locator('[role="alert"]').count(), 0);
    assert.equal(await page.locator('.card-empty').count(), 9);
  });
});
