import { pickOption } from '../lib/compare-pick';
import type { CompareData } from '../lib/compare';

/** Wires every <Compare> picker on the page: answers in, highlighted card(s) and a spoken result out. */
export function initCompares(): void {
  document.querySelectorAll<HTMLElement>('[data-compare]').forEach(setup);
}

function setup(root: HTMLElement): void {
  if (root.hasAttribute('data-js')) return;
  const live = root.querySelector<HTMLElement>('[data-compare-live]');
  const picker = root.querySelector<HTMLElement>('.compare-picker');
  if (!live || !picker || !root.dataset.compare) return;
  const data = JSON.parse(root.dataset.compare) as CompareData;
  root.setAttribute('data-js', '');

  const cards = [...root.querySelectorAll<HTMLElement>('.compare-card')];
  const total = data.picker?.questions.length ?? 0;
  const nameOf = (id: string) => data.options.find((o) => o.id === id)?.name ?? id;

  const readAnswers = (): Record<string, number> => {
    const answers: Record<string, number> = {};
    picker.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked').forEach((r) => {
      answers[r.dataset.question ?? ''] = Number(r.value);
    });
    return answers;
  };

  const render = (): void => {
    const answers = readAnswers();
    const { winners, complete } = pickOption(data, answers);
    for (const card of cards) {
      const win = winners.includes(card.dataset.option ?? '');
      card.classList.toggle('is-pick', win);
      card.querySelector<HTMLElement>('.compare-badge')!.hidden = !win;
      card.querySelector<HTMLElement>('.compare-why')!.hidden = !win;
    }
    if (!complete) {
      const left = total - Object.keys(answers).length;
      live.textContent =
        left === total
          ? `Answer ${total} question${total === 1 ? '' : 's'} to see which option fits.`
          : `${left} question${left === 1 ? '' : 's'} left.`;
    } else if (winners.length === 1) {
      live.textContent = `Fits your answers: ${nameOf(winners[0])}.`;
    } else {
      live.textContent = `It's a tie: ${winners.map(nameOf).join(' and ')} fit your answers equally well.`;
    }
  };

  picker.addEventListener('change', render);
  render();
}
