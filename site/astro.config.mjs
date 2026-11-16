// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	integrations: [
		starlight({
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
				{
					label: 'Guides',
					items: [
						// Each item here is one entry in the navigation menu.
						{ label: 'Example Guide', slug: 'guides/example' },
					],
				},
				{
					label: 'Reference',
					items: [{ autogenerate: { directory: 'reference' } }],
				},
			],
		}),
	],
});
