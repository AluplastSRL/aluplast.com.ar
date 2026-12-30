import { sharedTestConfig } from '@repo/testing';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: { ...sharedTestConfig, include: ['test/**/*.integration.test.ts'] }
});
