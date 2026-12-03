// @ts-check
import { defineConfig } from 'astro/config';

// ShipTrace: static Astro build on Cloudflare Pages, served at shiptrace.sujikumar.com.
export default defineConfig({
  site: 'https://shiptrace.sujikumar.com',
  output: 'static',
  outDir: './dist',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  trailingSlash: 'ignore',
});
