import { defineConfig } from 'drizzle-kit';

/** Used only to generate migrations, so it needs no connection. */
export default defineConfig({
    dialect: 'postgresql',
    schema: './src/schema/index.ts',
    out: './migrations',
    casing: 'snake_case'
});
