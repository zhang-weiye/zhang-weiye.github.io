import { defineConfig } from 'astro/config';
import { attachments } from './src/integrations/attachments.mjs';

const projectPath = (process.env.SITE_BASE ?? '/').trim().replace(/^\/+|\/+$/g, '');

export default defineConfig({
  base: projectPath ? `/${projectPath}` : '/',
  output: 'static',
  integrations: [attachments()],
  trailingSlash: 'always',
  markdown: {
    shikiConfig: { theme: 'github-dark' },
  },
});
