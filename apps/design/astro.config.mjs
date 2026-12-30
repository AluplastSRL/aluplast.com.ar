import node from '@astrojs/node';
import react from '@astrojs/react';
import { loadDevServerAddress } from '@repo/config';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

const isDev = process.argv.includes('dev');

export default defineConfig({
    output: 'server',
    adapter: node({ mode: 'standalone' }),
    integrations: [react()],
    server: isDev ? loadDevServerAddress({ directory: process.cwd(), defaultPort: 4322 }) : {},
    devToolbar: { enabled: false },
    vite: { plugins: [tailwindcss()] }
});
