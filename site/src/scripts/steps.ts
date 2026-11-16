import { store } from '../lib/storage';
import { FOCUS_KEY, isDone, setDone, setLastVisited } from '../lib/progress';

const BAR_CLASS = 'focus-bar';

function steps(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('main .step[data-lesson-id]')];
}

function stepDone(step: HTMLElement): boolean {
  return isDone(step.dataset.lessonId ?? '', step.dataset.stepId ?? '');
}

function render(): void {
  const all = steps();
  for (const step of all) {
    const done = stepDone(step);
    step.toggleAttribute('data-done', done);
    const box = step.querySelector<HTMLInputElement>('.step-check');
    if (box) box.checked = done;
  }

  document.querySelector(`.${BAR_CLASS}`)?.remove();
  const focus = store.get<boolean>(FOCUS_KEY, false) === true;
  document
    .querySelectorAll<HTMLElement>('[data-focus-toggle]')
    .forEach((b) => b.setAttribute('aria-pressed', String(focus)));
  for (const s of all) s.hidden = false;
  if (!focus || all.length === 0) return;

  const current = all.find((s) => !stepDone(s));
  const bar = document.createElement('div');
  bar.className = BAR_CLASS;
  if (!current) {
    const msg = document.createElement('p');
    msg.className = 'all-done';
    msg.setAttribute('role', 'status');
    msg.textContent = 'All steps done';
    bar.append(msg);
    all[all.length - 1].after(bar);
    return;
  }
  for (const s of all) s.hidden = s !== current;
  const next = document.createElement('button');
  next.type = 'button';
  next.textContent = 'Next step';
  next.addEventListener('click', () => {
    setDone(current.dataset.lessonId ?? '', current.dataset.stepId ?? '', true);
  });
  bar.append(next);
  current.after(bar);
}

function init(): void {
  if (steps().length > 0) setLastVisited(location.pathname);

  document.addEventListener('change', (e) => {
    const box = e.target;
    if (!(box instanceof HTMLInputElement) || !box.classList.contains('step-check')) return;
    const step = box.closest<HTMLElement>('.step');
    if (step) setDone(step.dataset.lessonId ?? '', step.dataset.stepId ?? '', box.checked);
  });
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element) || !e.target.closest('[data-focus-toggle]')) return;
    store.set(FOCUS_KEY, store.get<boolean>(FOCUS_KEY, false) !== true);
  });
  // Re-render whenever progress or focus changes.
  store.subscribe(FOCUS_KEY, render);
  store.subscribe('progress', render);
  render();
}

init();
