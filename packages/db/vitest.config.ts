import { sharedTestConfig } from '@repo/testing';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        ...sharedTestConfig,
        include: ['test/**/*.test.ts'],
        exclude: ['test/**/*.integration.test.ts']
    }
});
