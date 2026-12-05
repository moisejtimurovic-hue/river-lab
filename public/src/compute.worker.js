import { equity } from './core/holdem.js';
import { analyzeBlackjack } from './core/blackjack.js';

/** @typedef {import('./core/types.js').ComputeRequest} ComputeRequest */
/** @typedef {import('./core/types.js').ComputeResponse} ComputeResponse */
const scope = /** @type {DedicatedWorkerGlobalScope} */ (/** @type {unknown} */ (self));

/** @param {ComputeResponse} response */
const post = (response) => scope.postMessage(response);

scope.addEventListener('message', ({ data }) => {
  const request = /** @type {ComputeRequest} */ (data);
  try {
    let last = -1;
    /** @param {number} progress */
    const onProgress = (progress) => {
      const percent = Math.floor(progress * 100);
      if (percent >= last + 2 || percent === 100) {
        last = percent;
        post({ type: 'progress', progress });
      }
    };
    if (request.game === 'holdem') post({ type: 'result', result: equity(request.input, onProgress) });
    else if (request.game === 'blackjack') post({ type: 'result', result: analyzeBlackjack(request.input, onProgress) });
    else throw new Error('Неизвестный тип расчёта.');
  } catch (error) {
    post({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
});
