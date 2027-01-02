import { describe, expect, it } from 'vitest';
import { resolveImageUrl, responsiveImage } from '../src/index.ts';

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

describe('responsiveImage', () => {
    it('offers the sizes up to the one of the original', () => {
        const url = resolveImageUrl({
            publicId: 'obras/uno',
            mode: 'cloudinary',
            cloudName: 'demo'
        });

        const { src, srcset } = responsiveImage({ url, width: 500 });

        const base = 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto';
        expect(src).toBe(url);
        expect(srcset).toBe(
            [320, 480, 500].map((size) => `${base},w_${size}/obras/uno ${size}w`).join(', ')
        );
    });

    it('never offers an original that is larger than any screen', () => {
        const url = resolveImageUrl({
            publicId: 'obras/uno',
            mode: 'cloudinary',
            cloudName: 'demo'
        });

        expect(responsiveImage({ url, width: 6000 }).srcset).toMatch(/ 2560w$/);
    });

    it('leaves alone a picture of another origin', () => {
        const url = 'http://localhost:4324/api/v1/local-media/uno.png';

        expect(responsiveImage({ url, width: 500 })).toEqual({ src: url });
    });
});
