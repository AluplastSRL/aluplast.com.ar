import node from '@astrojs/node';
import react from '@astrojs/react';
import { loadDevServerAddress } from '@repo/config';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

const isDev = process.argv.includes('dev');

export default defineConfig({
    output: 'server',
    trailingSlash: 'always',
    adapter: node({ mode: 'standalone' }),
    integrations: [react()],
    server: isDev ? loadDevServerAddress({ directory: process.cwd(), defaultPort: 4321 }) : {},
    devToolbar: { enabled: false },
    // The styles are small: inside the page they save a trip before the first paint.
    build: { inlineStylesheets: 'always' },
    prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
    vite: { plugins: [tailwindcss()] }
});
