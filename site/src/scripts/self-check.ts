import { store } from '../lib/storage';
import { SELF_CHECK_KEY, countDone, isTicked, toggle, type SelfCheckState } from '../lib/self-check';

function read(): SelfCheckState {
  const raw = store.get<unknown>(SELF_CHECK_KEY, {});
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SelfCheckState) : {};
}

function render(): void {
  const state = read();
  document.querySelectorAll<HTMLElement>('.self-check[data-lesson-id]').forEach((root) => {
    const lessonId = root.dataset.lessonId ?? '';
    const boxes = [...root.querySelectorAll<HTMLInputElement>('input.self-check-box')];
    for (const box of boxes) box.checked = isTicked(state, lessonId, box.dataset.itemId ?? '');
    const count = root.querySelector('.self-check-count');
    if (count) count.textContent = `${countDone(state, lessonId, boxes.map((b) => b.dataset.itemId ?? ''))} of ${boxes.length}`;
  });
}

function init(): void {
  document.addEventListener('change', (e) => {
    const box = e.target;
    if (!(box instanceof HTMLInputElement) || !box.classList.contains('self-check-box')) return;
    const root = box.closest<HTMLElement>('.self-check');
    if (!root) return;
    store.set(SELF_CHECK_KEY, toggle(read(), root.dataset.lessonId ?? '', box.dataset.itemId ?? ''));
  });
  store.subscribe(SELF_CHECK_KEY, render);
  render();
}

init();
