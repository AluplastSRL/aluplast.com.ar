import type { ProductAdminResponse } from '@repo/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
    waitFor
} from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberField, NumberListField } from '../src/components/ui/number-fields.tsx';
import { finishSection, lineSection } from '../src/features/catalog/sections.ts';
import { GeneralTab } from '../src/features/products/GeneralTab.tsx';
import { LinesTab } from '../src/features/products/LinesTab.tsx';
import { ModelsTab } from '../src/features/products/ModelsTab.tsx';
import {
    readAttributes,
    setAttribute,
    sortGroup,
    toggleFinish,
    withExistingOwner
} from '../src/features/products/product-parts.ts';
import * as api from '../src/features/products/products.api.ts';
import { UnsavedPartsProvider } from '../src/features/products/unsaved-parts.tsx';
import { usePartDraft } from '../src/features/products/use-part-draft.ts';
import { toVariantBody } from '../src/features/products/variant-form.ts';
import { formatNumber, parseNumber, parseNumberList } from '../src/lib/number.ts';
import { toYoutubeId } from '../src/lib/youtube.ts';

vi.mock(import('../src/features/products/products.api.ts'), async (load) => ({
    ...(await load()),
    replacePart: vi.fn()
}));

afterEach(cleanup);

describe('numbers', () => {
    it.each([
        ['1.500', 1500],
        ['1.500,25', 1500.25],
        ['1,5', 1.5],
        ['1.5', 1.5],
        ['0.125', 0.125],
        ['-0.500', -0.5],
        ['150000.50', 150_000.5],
        ['-3', -3],
        [' 1 500 ', 1500],
        ['0', 0]
    ])('reads %s', (text, value) => {
        expect(parseNumber({ text })).toBe(value);
        expect(parseNumber({ text: formatNumber({ value, hasThousands: true }) })).toBe(value);
    });

    it.each(['mil', '1,2,3', '1.50.0', '12a', '1e3', '--1'])('does not guess %s', (text) => {
        expect(parseNumber({ text })).toBeNaN();
    });

    it('does not round what has too many decimals', () => {
        expect(parseNumber({ text: '1,505', decimals: 2 })).toBeNaN();
        expect(parseNumber({ text: '0.500', decimals: 2 })).toBeNaN();
        expect(parseNumber({ text: '' })).toBeNull();
    });

    it('separates a list without breaking its decimals', () => {
        expect(parseNumberList({ text: '60; 70,5 ;80' })).toEqual([60, 70.5, 80]);
        expect(parseNumberList({ text: '60, 70, 80' })).toEqual([60, 70, 80]);
        expect(parseNumberList({ text: '60 x' })).toEqual([60, Number.NaN]);
    });
});

function OneNumber({ seen }: { readonly seen: (number | null)[] }) {
    const [value, setValue] = useState<number | null>(null);
    return (
        <>
            <NumberField
                label="Ancho"
                value={value}
                onChange={(next) => {
                    seen.push(next);
                    // A measure has no empty value.
                    setValue(next ?? Number.NaN);
                }}
            />
            <button type="button" onClick={() => setValue(7)}>
                Otro
            </button>
        </>
    );
}

function SeveralNumbers() {
    const [values, setValues] = useState<readonly number[]>([60]);
    return <NumberListField label="Anchos" values={values} onChange={setValues} />;
}

describe('NumberField', () => {
    it('keeps what is written, shows how it was read and follows a change from outside', () => {
        const seen: (number | null)[] = [];
        render(<OneNumber seen={seen} />);
        const input = screen.getByLabelText<HTMLInputElement>('Ancho');

        fireEvent.change(input, { target: { value: '1.500,' } });
        expect(input.value).toBe('1.500,');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fireEvent.change(input, { target: { value: '1.500,0' } });
        fireEvent.blur(input);
        expect(input.value).toBe('1500');
        fireEvent.change(input, { target: { value: '' } });
        expect(input.getAttribute('aria-invalid')).toBe('false');
        fireEvent.click(screen.getByText('Otro'));

        expect(input.value).toBe('7');
        expect(seen).toEqual([Number.NaN, 1500, null]);
    });

    it('of several numbers keeps the separator while it is written', () => {
        render(<SeveralNumbers />);
        const input = screen.getByLabelText<HTMLInputElement>('Anchos');

        fireEvent.change(input, { target: { value: '60; ' } });
        expect(input.value).toBe('60; ');
        fireEvent.change(input, { target: { value: '60, 70' } });
        fireEvent.blur(input);

        expect(input.value).toBe('60; 70');
    });
});

describe('toYoutubeId', () => {
    it.each([
        'https://www.youtube.com/watch?v=abcdefghijk&t=3',
        'https://youtu.be/abcdefghijk?si=x',
        'youtube.com/shorts/abcdefghijk',
        'https://www.youtube.com/embed/abcdefghijk',
        'abcdefghijk'
    ])('reads %s', (text) => {
        expect(toYoutubeId({ text })).toBe('abcdefghijk');
    });

    it.each(['', 'https://example.com/abcdefghijk', 'https://youtube.com/@aluplast', 'hola'])(
        'rejects "%s"',
        (text) => {
            expect(toYoutubeId({ text })).toBeNull();
        }
    );
});

describe('parts of a product', () => {
    it('offer a color in every line instead of in each one', () => {
        const inOne = { finishId: 'negro', productLineId: 'a' };
        const other = { finishId: 'blanco', productLineId: 'a' };
        const inAll = { finishId: 'negro', productLineId: null };

        const added = toggleFinish({ finishes: [other, inOne], choice: inAll, isOffered: true });
        const removed = toggleFinish({ finishes: added, choice: inAll, isOffered: false });

        expect(added).toEqual([other, inAll]);
        expect(removed).toEqual([other]);
    });

    it('join the options of an attribute and drop an empty value', () => {
        const base = { productId: 'p', booleanValue: null, numberValue: null, optionId: null };
        const values = readAttributes({
            attributes: [
                { ...base, id: '1', attributeId: 'b', optionId: 'z' },
                { ...base, id: '2', attributeId: 'b', optionId: 'y' },
                { ...base, id: '3', attributeId: 'a', booleanValue: false }
            ]
        });

        expect(values).toEqual([
            { type: 'boolean', attributeId: 'a', value: false },
            { type: 'option', attributeId: 'b', optionIds: ['y', 'z'] }
        ]);
        expect(setAttribute({ values, attributeId: 'b', value: null })).toHaveLength(1);
    });

    it('sort one group without touching the others', () => {
        const sorted = sortGroup({
            items: ['a1', 'b1', 'a2'],
            isInGroup: (item) => item.startsWith('a'),
            keyOf: (item) => item,
            keys: ['a2', 'a1']
        });

        expect(sorted).toEqual(['b1', 'a2', 'a1']);
    });

    it('do not keep files of a line that was removed', () => {
        const items = [
            { productLineId: 'gone', variantId: null },
            { productLineId: null, variantId: 'gone' },
            { productLineId: null, variantId: null }
        ];

        const kept = withExistingOwner({ items, product: { lines: [], variants: [] } });

        expect(kept).toEqual([{ productLineId: null, variantId: null }]);
    });

    it('send the amount and the currency together, and only if the price changed', () => {
        const price = { amount: 5000, currency: 'ARS' } as const;

        expect(toVariantBody({ sku: 'A' })).toEqual({ sku: 'A' });
        expect(toVariantBody({ price })).toEqual({ priceAmount: 5000, currency: 'ARS' });
        expect(toVariantBody({ price: null })).toEqual({ priceAmount: null, currency: null });
    });
});

const productWith = (ids: readonly string[]): ProductAdminResponse => ({
    id: 'p',
    name: 'Producto',
    description: null,
    features: [],
    specifications: [],
    requiresMeasures: false,
    showsPrice: false,
    createdAt: '',
    updatedAt: '',
    deletedAt: null,
    publications: [],
    lines: [],
    models: [],
    variants: [],
    finishes: [],
    attributes: [],
    media: [],
    relations: ids.map((relatedProductId, position) => ({
        productId: 'p',
        relatedProductId,
        kind: 'recommended',
        position
    }))
});

describe('usePartDraft', () => {
    it('does not replace what another person saved until the person insists', async () => {
        const client = new QueryClient();
        vi.spyOn(client, 'fetchQuery').mockResolvedValue(productWith(['theirs']));
        const replacePart = vi
            .mocked(api.replacePart)
            .mockResolvedValue(productWith(['own', 'mine']));
        const { result } = renderHook(
            () =>
                usePartDraft({
                    product: productWith(['own']),
                    part: 'relations',
                    unsavedName: 'relacionados',
                    isReadOnly: false,
                    read: ({ relations }) => relations.map((row) => row.relatedProductId),
                    saved: 'Listo.'
                }),
            {
                wrapper: ({ children }: { readonly children: ReactNode }) => (
                    <QueryClientProvider client={client}>{children}</QueryClientProvider>
                )
            }
        );

        act(() => result.current.change((items) => [...items, 'mine']));
        expect(result.current.isDirty).toBe(true);
        act(() => result.current.save());
        await waitFor(() => expect(result.current.error).toMatchObject({ code: 'conflict' }));
        expect(replacePart).not.toHaveBeenCalled();
        expect(result.current.items).toEqual(['own', 'mine']);
        act(() => result.current.save());

        await waitFor(() => expect(result.current.isDirty).toBe(false));
        expect(replacePart).toHaveBeenCalledExactlyOnceWith({
            id: 'p',
            part: 'relations',
            body: { relations: ['own', 'mine'] }
        });
    });

    it('accepts what an earlier attempt saved without an answer', async () => {
        const client = new QueryClient();
        vi.spyOn(client, 'fetchQuery').mockResolvedValue(productWith(['own', 'mine']));
        const replacePart = vi.mocked(api.replacePart).mockClear();
        const { result } = renderHook(
            () =>
                usePartDraft({
                    product: productWith(['own']),
                    part: 'relations',
                    unsavedName: 'relacionados',
                    isReadOnly: false,
                    read: ({ relations }) => relations.map((row) => row.relatedProductId),
                    saved: 'Listo.'
                }),
            {
                wrapper: ({ children }: { readonly children: ReactNode }) => (
                    <QueryClientProvider client={client}>{children}</QueryClientProvider>
                )
            }
        );

        act(() => result.current.change((items) => [...items, 'mine']));
        act(() => result.current.save());

        await waitFor(() => expect(result.current.isDirty).toBe(false));
        expect(result.current.error).toBeNull();
        expect(replacePart).not.toHaveBeenCalled();
    });
});

describe('LinesTab', () => {
    it('lets a deleted color that a variant uses be ticked again', () => {
        const client = new QueryClient();
        client.setQueryData(finishSection.api.allQuery().queryKey, []);
        client.setQueryData(lineSection.api.allQuery().queryKey, []);
        const product = {
            ...productWith([]),
            finishes: [{ id: 'pf', productId: 'p', finishId: 'gone', productLineId: null }],
            variants: [{ id: 'v', productLineId: null, finishIds: ['gone'] }]
        } as unknown as ProductAdminResponse;
        render(
            <QueryClientProvider client={client}>
                <UnsavedPartsProvider>
                    <LinesTab product={product} isReadOnly={false} isPublic={false} />
                </UnsavedPartsProvider>
            </QueryClientProvider>
        );
        const color = () => screen.getByRole('checkbox', { name: /Terminación eliminada 1/ });
        const save = () => screen.getByRole('button', { name: 'Guardar' });

        fireEvent.click(color());
        expect(screen.getByRole('status').textContent).toContain('cambie antes estas variantes');
        expect(save()).toHaveProperty('disabled', true);
        fireEvent.click(color());

        expect(screen.queryByRole('status')).toBeNull();
    });
});

describe('GeneralTab', () => {
    it('explains an error that is inside a list', async () => {
        const measure = { kind: 'range', label: 'Ancho', min: 1500, max: 900, unit: 'mm' } as const;
        const product: ProductAdminResponse = {
            ...productWith([]),
            features: [{ title: null, text: '' }],
            specifications: [{ title: null, measures: [measure] }]
        };
        render(
            <QueryClientProvider client={new QueryClient()}>
                <UnsavedPartsProvider>
                    <GeneralTab product={product} isReadOnly={false} isPublic={false} />
                </UnsavedPartsProvider>
            </QueryClientProvider>
        );

        fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Otro' } });
        fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

        await screen.findByText('No puede ser menor que el mínimo.');
        expect(screen.getByLabelText('Hasta').getAttribute('aria-invalid')).toBe('true');
        expect(screen.getByLabelText('Texto').getAttribute('aria-invalid')).toBe('true');
    });
});

describe('ModelsTab', () => {
    const model = {
        id: 'm',
        productId: 'p',
        code: null,
        name: 'Doble',
        measures: [],
        notes: null,
        position: 0
    };
    const show = (product: ProductAdminResponse) => (
        <QueryClientProvider client={new QueryClient()}>
            <ModelsTab product={product} isReadOnly={false} />
        </QueryClientProvider>
    );

    it('closes the window if another person removes what is being edited', () => {
        const { rerender } = render(show({ ...productWith([]), models: [model] }));
        fireEvent.click(screen.getByRole('button', { name: 'Editar Doble' }));
        expect(screen.getByRole('dialog')).toBeDefined();

        rerender(show(productWith([])));

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('asks before closing the window with something written', async () => {
        render(show({ ...productWith([]), models: [model] }));
        fireEvent.click(screen.getByRole('button', { name: 'Editar Doble' }));
        fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Triple' } });

        fireEvent.click(await screen.findByRole('button', { name: 'Cerrar' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
        expect(screen.getByLabelText<HTMLInputElement>('Nombre').value).toBe('Triple');
        fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sin guardar' }));

        expect(screen.queryByRole('dialog')).toBeNull();
    });
});
