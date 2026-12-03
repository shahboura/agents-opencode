// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
const ORIGIN = 'https://agnts.elkodr.com';

export default defineConfig({
  // Production docs origin (Cloudflare Worker custom domain). Used for canonical
  // URLs, the sitemap, and absolute links, so it MUST match the deployed Worker.
  site: ORIGIN,
  base: '',
  integrations: [
    starlight({
      title: 'OpenCode Agents',
      description:
        'A review and gate kit for OpenCode: specify the change, review it lens by lens, and block the merge in CI until it passes.',
      lastUpdated: true,
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/shahboura/agents-opencode',
        },
        {
          icon: 'npm',
          label: 'npm',
          href: 'https://www.npmjs.com/package/agents-opencode',
        },
      ],
      editLink: {
        baseUrl:
          'https://github.com/shahboura/agents-opencode/edit/main/site/',
      },
      customCss: ['./src/styles/custom.css'],
      // Sidebar follows the user's loop: specify, review, enforce, measure.
      // Page order inside a group follows this list.
      sidebar: [
        {
          label: 'Start',
          items: [
            { label: 'Home', link: '/' },
            { label: 'Getting started', slug: 'getting-started' },
          ],
        },
        {
          label: 'Specify',
          items: [
            { label: 'Plans and acceptance', slug: 'specify' },
            { label: 'Decision grounding', slug: 'decision-grounding' },
          ],
        },
        {
          label: 'Review',
          items: [
            { label: 'Review gate', slug: 'review-gate' },
            { label: 'Ad-hoc reviews', link: '/commands/#review-commands' },
          ],
        },
        {
          label: 'Enforce',
          items: [
            { label: 'CI enforcement', slug: 'ci' },
            { label: 'Permissions and guards', slug: 'permissions' },
          ],
        },
        {
          label: 'Measure',
          items: [{ label: 'Tuning the gate', slug: 'measure' }],
        },
        {
          label: 'Reference',
          items: [
            { label: 'Agents', slug: 'agents' },
            { label: 'Commands and skills', slug: 'commands' },
            { label: 'Customization', slug: 'customization' },
            { label: 'OpenCode v1 and v2', slug: 'opencode-v1-v2-support' },
            { label: 'Troubleshooting', slug: 'troubleshooting' },
          ],
        },
        {
          label: 'Contributing',
          collapsed: true,
          items: [
            { label: 'The gate in this repo', slug: 'contributing/gate' },
            { label: 'Validation and CI', slug: 'contributing/validation' },
            { label: 'Approval gates', slug: 'contributing/approval-gates' },
            { label: 'Session state', slug: 'contributing/state' },
            { label: 'Deprecation policy', slug: 'contributing/deprecation' },
          ],
        },
      ],
      components: {
        // Brand theme control: one cycling button (dark → light → system).
        ThemeSelect: './src/components/ThemeSelect.astro',
        // Starlight's search plus the `/` keyboard shortcut.
        Search: './src/components/Search.astro',
        // Wordmark lockup instead of the plain text title.
        SiteTitle: './src/components/SiteTitle.astro',
      },
      head: [
        // Machine-readable summary for agents (see public/llms.txt).
        { tag: 'link', attrs: { rel: 'alternate', type: 'text/plain', href: '/llms.txt', title: 'llms.txt' } },
        // Social card: Starlight emits twitter:card=summary_large_image but no image.
        { tag: 'meta', attrs: { property: 'og:image', content: `${ORIGIN}/og.png` } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: `${ORIGIN}/og.png` } },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image:alt',
            content: 'OpenCode Agents: 4 specialist agents, 10 on-demand skills, one install',
          },
        },
        {
          tag: 'meta',
          attrs: {
            name: 'twitter:image:alt',
            content: 'OpenCode Agents: 4 specialist agents, 10 on-demand skills, one install',
          },
        },
      ],
    }),
  ],
});
