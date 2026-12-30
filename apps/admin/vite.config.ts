import { loadDevServerAddress } from '@repo/config';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
    server:
        command === 'serve'
            ? {
                  ...loadDevServerAddress({ directory: process.cwd(), defaultPort: 4323 }),
                  strictPort: true
              }
            : {},
    // The React plugin must come after the Start plugin.
    plugins: [tailwindcss(), tanstackStart(), viteReact()]
}));
