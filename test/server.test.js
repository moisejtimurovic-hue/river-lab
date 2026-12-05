import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { makeServer } from '../scripts/serve.mjs';
import { lessons } from '../public/src/data/lessons.js';
import { scenarios } from '../public/src/data/scenarios.js';
import { analyzeBlackjack } from '../public/src/core/blackjack.js';
import { equity } from '../public/src/core/holdem.js';

test('static server serves the app and worker with the right MIME type', async t => {
  const server = makeServer().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const root = await fetch(base);
  assert.equal(root.status, 200);
  assert.match(root.headers.get('content-type'), /^text\/html/);
  assert.match(await root.text(), /River Lab/);
  const worker = await fetch(`${base}/src/compute.worker.js`);
  assert.equal(worker.status, 200);
  assert.match(worker.headers.get('content-type'), /^text\/javascript/);
  const font = await fetch(`${base}/assets/fonts/manrope-latin.woff2`, { method: 'HEAD' });
  assert.equal(font.headers.get('content-type'), 'font/woff2');
  assert.equal((await fetch(`${base}/missing.js`)).status, 404);
  assert.equal((await fetch(base, { method: 'POST' })).status, 405);
});

test('each lesson links to a viable practice scenario and has a graded quiz', () => {
  const seen = new Set();
  for (const lesson of lessons) {
    assert.ok(!seen.has(lesson.id));
    seen.add(lesson.id);
    const input = scenarios[lesson.scenario]();
    const result = (lesson.track === 'holdem' ? equity : analyzeBlackjack)({ ...input, trials: 100 });
    assert.ok(result.players?.length || result.actions?.length);
    assert.ok(lesson.quiz[1][lesson.quiz[2]]);
    assert.ok(lesson.quiz[3]);
  }
});
