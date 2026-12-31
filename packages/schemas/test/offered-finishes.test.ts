import { describe, expect, it } from 'vitest';
import { variantsLosingFinishes } from '../src/index.ts';

const inAll = { finishId: 'black', productLineId: null };
const inLine = { finishId: 'black', productLineId: 'a' };
const variants = [
    { productLineId: 'a', finishIds: ['black'] },
    { productLineId: null, finishIds: ['black'] },
    { productLineId: null, finishIds: [] }
];

describe('variantsLosingFinishes', () => {
    it('finds the variants of the lines where a finish stops being offered', () => {
        const find = (after: (typeof inAll | typeof inLine)[]) =>
            variantsLosingFinishes({ variants, before: [inAll], after });

        expect(find([inLine])).toEqual([variants[1]]);
        expect(find([])).toEqual([variants[0], variants[1]]);
        expect(find([inAll])).toEqual([]);
    });

    it('ignores a finish that was not offered before', () => {
        const other = { finishId: 'white', productLineId: null };

        expect(variantsLosingFinishes({ variants, before: [other], after: [] })).toEqual([]);
    });
});
