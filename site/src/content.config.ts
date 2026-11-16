import { defineCollection } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { lessonFields } from './lib/lesson-schema';
import { flowSchema } from './lib/flow-schema';
import { compareSchema } from './lib/compare';
import { examSchema } from './lib/exam-schema';

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema({ extend: lessonFields }) }),
	flows: defineCollection({ loader: glob({ pattern: '*.yaml', base: './src/content/flows' }), schema: flowSchema }),
	compares: defineCollection({ loader: glob({ pattern: '*.yaml', base: './src/content/compares' }), schema: compareSchema }),
	exams: defineCollection({ loader: glob({ pattern: 'dp-*.yml', base: './src/data/exams' }), schema: examSchema }),
};
