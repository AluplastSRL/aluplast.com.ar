import { describe, expect, it } from 'vitest';
import { resolveImageUrl } from '../src/index.ts';

describe('resolveImageUrl', () => {
    it('returns the local placeholder in local mode', () => {
        const url = resolveImageUrl({ publicId: 'products/door', mode: 'local' });

        expect(url).toBe('/placeholder.svg');
    });

    it('builds an optimized delivery URL in cloudinary mode', () => {
        const url = resolveImageUrl({
            publicId: 'products/door',
            mode: 'cloudinary',
            cloudName: 'demo',
            width: 640
        });

        expect(url).toBe(
            'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_640/products/door'
        );
    });

    it('rejects a public id that is a URL', () => {
        const act = () =>
            resolveImageUrl({
                publicId: 'https://x.test/a',
                mode: 'cloudinary',
                cloudName: 'demo'
            });

        expect(act).toThrow('Invalid media public id');
    });
});
