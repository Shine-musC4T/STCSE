import { defineConfig } from 'astro/config';

const [owner, repo] = (process.env.PAGES_REPOSITORY ?? '').split('/');
const rootSite = repo?.toLowerCase() === `${owner?.toLowerCase()}.github.io`;

export default defineConfig({
  site: owner && repo ? `https://${owner}.github.io` : undefined,
  base: owner && repo && !rootSite ? `/${repo}` : '/',
  trailingSlash: 'always',
});
