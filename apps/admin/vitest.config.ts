import { sharedTestConfig } from '@repo/testing';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [viteReact()],
    test: {
        ...sharedTestConfig,
        environment: 'jsdom',
        include: ['test/**/*.test.{ts,tsx}']
    }
});
