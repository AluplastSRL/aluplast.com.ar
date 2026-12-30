import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        ssr: 'src/server.ts',
        outDir: 'dist',
        target: 'node22',
        rolldownOptions: { output: { entryFileNames: 'server.mjs' } }
    },
    // Self-contained bundle: the runtime image needs no installed dependencies.
    ssr: { noExternal: true }
});
