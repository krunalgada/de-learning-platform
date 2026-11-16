import { getCollection } from 'astro:content';
import { parseStepIds } from './step-ids';

export { parseStepIds };

export interface LessonEntry {
  lessonId: string;
  module: string;
  title: string;
  href: string;
  stepIds: string[];
}

export async function getLessonIndex(): Promise<LessonEntry[]> {
  const docs = await getCollection('docs');
  return docs
    .filter((d) => d.data.lessonId)
    .map((d) => {
      const lessonId = d.data.lessonId as string;
      const slug = d.id.replace(/(^|\/)index$/, '');
      return {
        lessonId,
        module: d.data.module ?? lessonId.slice(0, 3),
        title: d.data.title,
        href: slug ? `/${slug}/` : '/',
        stepIds: parseStepIds(d.body ?? ''),
      };
    })
    .sort((a, b) => a.lessonId.localeCompare(b.lessonId));
}
