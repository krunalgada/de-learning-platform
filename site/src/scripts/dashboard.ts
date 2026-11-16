import { PROGRESS_KEY, lessonProgress, getLastVisited } from '../lib/progress';
import { store } from '../lib/storage';

interface Lesson {
  lessonId: string;
  module: string;
  title: string;
  href: string;
  stepIds: string[];
}

const label = ({ done, total }: { done: number; total: number }) => `${done} of ${total} steps`;

function render(lessons: Lesson[]): void {
  const link = document.querySelector<HTMLAnchorElement>('[data-continue]');
  if (link) {
    const last = getLastVisited();
    const match = last ? lessons.find((l) => l.href === last) : undefined;
    if (match) {
      link.href = match.href;
      link.textContent = `Continue where you left off: ${match.title}`;
    } else {
      link.href = '/start-here/';
      link.textContent = 'Start here';
    }
  }

  for (const section of document.querySelectorAll<HTMLElement>('[data-module]')) {
    let done = 0;
    let total = 0;
    for (const li of section.querySelectorAll<HTMLElement>('li[data-lesson-id]')) {
      const lesson = lessons.find((l) => l.lessonId === li.dataset.lessonId);
      if (!lesson) continue;
      const p = lessonProgress(lesson.lessonId, lesson.stepIds);
      done += p.done;
      total += p.total;
      const el = li.querySelector('[data-lesson-label]');
      if (el) el.textContent = label(p);
    }
    const bar = section.querySelector<HTMLProgressElement>('[data-module-bar]');
    if (bar) {
      bar.max = Math.max(total, 1);
      bar.value = done;
    }
    const text = section.querySelector('[data-module-label]');
    if (text) text.textContent = label({ done, total });
  }
}

function init(): void {
  const raw = document.getElementById('lesson-index')?.textContent;
  if (!raw) return;
  const lessons = JSON.parse(raw) as Lesson[];
  store.subscribe(PROGRESS_KEY, () => render(lessons));
  render(lessons);
}

init();
