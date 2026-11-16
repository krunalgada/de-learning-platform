// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';

// https://astro.build/config
export default defineConfig({
	integrations: [
		starlight({
			plugins: [starlightLinksValidator()],
			title: 'Data Engineering, Start to Finish',
			description: 'Learn real-world Azure and Microsoft Fabric data engineering by building two projects.',
			components: {
				Head: './src/components/overrides/Head.astro',
				SocialIcons: './src/components/overrides/SocialIcons.astro',
				PageTitle: './src/components/overrides/PageTitle.astro',
			},
			defaultLocale: 'root',
			locales: {
				root: { label: 'English', lang: 'en' },
			},
			sidebar: [
				{ label: 'Start here', items: [{ autogenerate: { directory: 'start-here' } }] },
				{ label: 'Setup', items: [{ autogenerate: { directory: 'setup' } }] },
				{ label: 'Modules', items: [{ autogenerate: { directory: 'modules' } }] },
				{ label: 'Use cases', items: [{ autogenerate: { directory: 'use-cases' } }] },
				{ label: 'Tracks', items: [{ autogenerate: { directory: 'tracks' } }] },
				{ label: 'Exam map', slug: 'exam-map' },
				{ label: 'My names', slug: 'my-names' },
				{ label: 'Glossary', items: [{ autogenerate: { directory: 'glossary' } }] },
				{ label: 'About', items: [{ label: 'Lesson components', slug: 'about/lesson-components' }] },
			],
		}),
	],
});
