import { sharedTestConfig } from '@repo/testing';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        ...sharedTestConfig,
        include: ['test/**/*.integration.test.ts'],
        // Some tests create a whole database, which takes seconds in a busy computer.
        testTimeout: 20_000
    }
});
