// Static output; custom domain will serve the site at its root.
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { updateBuiltLinks } from './scripts/link-policy.mjs';

export default defineConfig({
  output:'static',
  trailingSlash:'always',
  integrations:[{
    name:'planettreky-link-policy',
    hooks:{'astro:build:done':async ({dir})=>updateBuiltLinks(fileURLToPath(dir))}
  }]
});
