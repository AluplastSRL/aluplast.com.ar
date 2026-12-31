import { defineConfig, type Plugin } from 'vite';

/**
 * PDFKit depends on `unicode-properties`, which in Node reads a data file that a single
 * bundle does not carry. Its browser variant has the same data inside the code.
 */
const inlineUnicodeData: Plugin = {
    name: 'inline-unicode-data',
    enforce: 'pre',
    resolveId(source, importer) {
        if (source !== '#binary-trie') return null;
        return this.resolve('./binaryTrie.browser.js', importer, { skipSelf: true });
    }
};

export default defineConfig({
    plugins: [inlineUnicodeData],
    build: {
        ssr: 'src/server.ts',
        outDir: 'dist',
        target: 'node22',
        rolldownOptions: { output: { entryFileNames: 'server.mjs' } }
    },
    // Self-contained bundle: the runtime image needs no installed dependencies.
    ssr: { noExternal: true }
});
