// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import remarkMermaid from './src/lib/remark-mermaid.mjs';

// https://astro.build/config
export default defineConfig({
	markdown: { remarkPlugins: [remarkMermaid] },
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
				{
					label: 'Modules',
					items: [
						{ label: 'Overview', slug: 'modules' },
						{ label: 'M02 — Git and GitHub', items: [{ autogenerate: { directory: 'modules/m02-git' } }] },
						{ label: 'M03 — Requirements and diagrams', items: [{ autogenerate: { directory: 'modules/m03-requirements' } }] },
						{ label: 'M04 — Azure foundations', items: [{ autogenerate: { directory: 'modules/m04-azure-foundations' } }] },
						{ label: 'M05 — Source database (Azure SQL)', items: [{ autogenerate: { directory: 'modules/m05-source-db' } }] },
						{ label: 'M06 — ADLS Gen2 landing zone', items: [{ autogenerate: { directory: 'modules/m06-landing-zone' } }] },
						{ label: 'M07 — Fabric lakehouse and pipelines', items: [{ autogenerate: { directory: 'modules/m07-fabric-lakehouse' } }] },
						{ label: 'M08 — Transform: notebooks and dataflows', items: [{ autogenerate: { directory: 'modules/m08-transform' } }] },
						{ label: 'M09 — Warehouse and T-SQL serving', items: [{ autogenerate: { directory: 'modules/m09-warehouse' } }] },
						{ label: 'M10 — Semantic model, DAX and Power BI', items: [{ autogenerate: { directory: 'modules/m10-semantic-model' } }] },
						{ label: 'M11 — Real-time: Eventstream, Eventhouse and KQL', items: [{ autogenerate: { directory: 'modules/m11-real-time' } }] },
						{ label: 'M12 — Gen AI in Azure SQL', items: [{ autogenerate: { directory: 'modules/m12-gen-ai' } }] },
						{ label: 'M13 — Security and governance', items: [{ autogenerate: { directory: 'modules/m13-security' } }] },
						{ label: 'M14 — CI/CD', items: [{ autogenerate: { directory: 'modules/m14-cicd' } }] },
						{ label: 'M15 — Monitoring and optimisation', items: [{ autogenerate: { directory: 'modules/m15-monitoring' } }] },
					],
				},
				{
						label: 'Use cases',
						items: [
							{ label: 'Overview', slug: 'use-cases' },
							{ label: 'FreshMart', items: [{ autogenerate: { directory: 'use-cases/freshmart' } }] },
							{ label: 'SwiftShip', items: [{ autogenerate: { directory: 'use-cases/swiftship' } }] },
						],
					},
				{ label: 'Tracks', items: [{ autogenerate: { directory: 'tracks' } }] },
				{ label: 'Exam map', slug: 'exam-map' },
				{ label: 'My names', slug: 'my-names' },
				{ label: 'Glossary', items: [{ autogenerate: { directory: 'glossary' } }] },
				{ label: 'About', items: [{ label: 'Lesson components', slug: 'about/lesson-components' }] },
			],
		}),
	],
});
