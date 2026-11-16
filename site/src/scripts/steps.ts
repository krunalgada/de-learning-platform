import { store } from '../lib/storage';
import { FOCUS_KEY, PROGRESS_KEY, isDone, setDone, setLastVisited } from '../lib/progress';

const BAR_CLASS = 'focus-bar';

function steps(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('main .step[data-lesson-id]')];
}

function stepDone(step: HTMLElement): boolean {
  return isDone(step.dataset.lessonId ?? '', step.dataset.stepId ?? '');
}

/** Move keyboard / screen-reader focus to `el` (made programmatically focusable). */
function focusOn(el: HTMLElement | null): void {
  if (!el) return;
  el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: false });
}

function focusLost(): boolean {
  const now = document.activeElement;
  return !now || now === document.body || !now.isConnected || now.closest('[hidden]') !== null;
}

function render(): void {
  const all = steps();
  // Was the user's focus inside a step or the Next bar that this render may remove or hide?
  const before = document.activeElement;
  const hadFocus = before instanceof Element && before.closest('.step, .' + BAR_CLASS) !== null;

  document
    .querySelectorAll<HTMLElement>('[data-focus-toggle]')
    .forEach((b) => (b.hidden = all.length === 0));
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
    msg.tabIndex = -1;
    all[all.length - 1].after(bar);
    if (hadFocus && focusLost()) focusOn(msg);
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

  // Ticking Done or pressing Next hides the control that had focus: keep focus on the page.
  if (hadFocus && focusLost()) focusOn(current.querySelector<HTMLElement>('.step-title'));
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
  store.subscribe(PROGRESS_KEY, render);
  render();
}

init();
