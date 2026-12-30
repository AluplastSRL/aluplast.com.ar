import { defineConfig } from 'vitest/config';
import { sharedTestConfig } from './src/index.ts';

export default defineConfig({ test: { ...sharedTestConfig, include: ['test/**/*.test.ts'] } });
