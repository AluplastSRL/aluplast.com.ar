import {
    type NewsArticleInsert,
    redirectInsertSchema,
    SITE_CONTENT_SCHEMAS,
    type SiteContentData
} from '@repo/schemas';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { type FieldValues, type Resolver, useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CoordinatesField, DateField } from '../src/components/ui/value-fields.tsx';
import { isEditable } from '../src/features/content/content-section.ts';
import { siteGroups } from '../src/features/content/section-fields.tsx';
import { copyTexts } from '../src/features/content/use-row-extras.ts';
import {
    type NewsRow,
    newsSection,
    type ProjectRow,
    partnerSection,
    projectSection,
    type ReviewRow,
    reviewSection
} from '../src/features/sections/sections.ts';
import { LinkControl } from '../src/features/sites/block-controls.tsx';
import { blocksOf } from '../src/features/sites/block-info.ts';
import { BLOCKS } from '../src/features/sites/blocks.tsx';
import { ApiRequestError } from '../src/lib/api-error.ts';
import { type Coordinates, formatCoordinates, parseCoordinates } from '../src/lib/coordinates.ts';
import { applyFieldErrors, messageAt } from '../src/lib/form-errors.ts';
import { configureFormMessages, formResolver } from '../src/lib/form-messages.ts';
import { isSame } from '../src/lib/is-same.ts';
import { toSitePath, withFinalSlash } from '../src/lib/site-path.ts';

configureFormMessages();
afterEach(cleanup);

const NOWHERE: Coordinates = { latitude: null, longitude: null };

function OnePlace({ onChange }: { readonly onChange: (value: Coordinates) => void }) {
    const [value, setValue] = useState(NOWHERE);
    const change = (next: Coordinates): void => {
        onChange(next);
        setValue(next);
    };
    return <CoordinatesField label="Lugar" value={value} onChange={change} />;
}

function OneDay({ seen }: { readonly seen: (string | null)[] }) {
    const [value, setValue] = useState<string | null>('2026-01-01T01:00:00.000Z');
    const change = (next: string | null): void => {
        seen.push(next);
        setValue(next);
    };
    return <DateField label="Fecha" value={value} onChange={change} />;
}

type LinkValues = Pick<SiteContentData['hero'], 'primaryLink'>;

function OneLink({ onRead }: { readonly onRead: (values: LinkValues) => void }) {
    const { control, getValues } = useForm<LinkValues>({ defaultValues: { primaryLink: null } });
    return (
        <>
            <LinkControl control={control} name="primaryLink" label="Botón" />
            <button type="button" onClick={() => onRead(getValues())}>
                Leer
            </button>
        </>
    );
}

const validate = async <TValues extends FieldValues>(
    resolver: Resolver<TValues>,
    values: NoInfer<TValues>
) => resolver(values, undefined, { fields: {}, shouldUseNativeValidation: false });

describe('addresses of a site', () => {
    it.each([
        ['/contacto', '/contacto/'],
        [' /contacto/ ', '/contacto/'],
        ['/a/b', '/a/b/'],
        ['/', '/'],
        ['/folleto.pdf', '/folleto.pdf'],
        ['/contacto?a=1', '/contacto?a=1'],
        ['/contacto#mapa', '/contacto#mapa'],
        ['https://ejemplo.com/a', 'https://ejemplo.com/a'],
        ['', '']
    ])('end %s with a slash only if it is a page', (text, path) => {
        expect(withFinalSlash({ text })).toBe(path);
    });

    it('come from the whole address, unless something would be lost', () => {
        expect(toSitePath({ text: 'https://ejemplo.com/puertas.html' })).toBe('/puertas.html');
        expect(toSitePath({ text: 'https://ejemplo.com/puertas' })).toBe('/puertas/');
        expect(toSitePath({ text: 'https://ejemplo.com/a?id=1' })).toBe(
            'https://ejemplo.com/a?id=1'
        );
    });
});

describe('isSame', () => {
    it('ignores the order of the keys and nothing else', () => {
        expect(isSame({ a: 1, b: [{ c: null, d: 2 }] }, { b: [{ d: 2, c: null }], a: 1 })).toBe(
            true
        );
        expect(isSame([1, 2], [2, 1])).toBe(false);
        expect(isSame({ a: null }, { a: 0 })).toBe(false);
        expect(isSame({ a: 1 }, { a: 1, b: 2 })).toBe(false);
        expect(isSame([], {})).toBe(false);
        expect(isSame(null, Number.NaN)).toBe(false);
    });
});

describe('coordinates', () => {
    it('are read as maps copy them', () => {
        const place = { latitude: -32.4825, longitude: -58.2372 };

        expect(parseCoordinates({ text: ' -32.4825, -58.2372 ' })).toEqual(place);
        expect(parseCoordinates({ text: formatCoordinates(place) })).toEqual(place);
        expect(parseCoordinates({ text: '' })).toEqual({ latitude: null, longitude: null });
        for (const text of ['-32.48', '-32,48, -58,23', '95, 10', '10, 190', 'acá']) {
            expect(parseCoordinates({ text }).latitude, text).toBeNaN();
        }
    });

    it('do not lose what is being written', () => {
        const onChange = vi.fn();
        render(<OnePlace onChange={onChange} />);
        const input = screen.getByLabelText<HTMLInputElement>('Lugar');

        fireEvent.change(input, { target: { value: '-32.4825,' } });

        expect(input.value).toBe('-32.4825,');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fireEvent.change(input, { target: { value: '-32.4825, -58' } });
        expect(input.getAttribute('aria-invalid')).toBe('false');
        expect(onChange).toHaveBeenLastCalledWith({ latitude: -32.4825, longitude: -58 });
    });
});

describe('DateField', () => {
    it('lets the year be typed digit by digit and saves the day of Argentina', () => {
        const seen: (string | null)[] = [];
        render(<OneDay seen={seen} />);
        const input = screen.getByLabelText<HTMLInputElement>('Fecha');
        expect(input.value).toBe('2025-12-31');

        fireEvent.change(input, { target: { value: '0002-03-15' } });
        expect(input.value).toBe('0002-03-15');
        fireEvent.change(input, { target: { value: '2026-03-15' } });
        fireEvent.change(input, { target: { value: '' } });

        expect(seen).toEqual(['incomplete', '2026-03-15T03:00:00.000Z', null]);
    });
});

describe('news', () => {
    const values: NewsArticleInsert = {
        ...newsSection.toValues(null),
        title: 'Título',
        slug: 'titulo'
    };

    it('explain what is missing in an article', async () => {
        const missing = await validate(newsSection.resolver, values);
        const right = await validate(newsSection.resolver, {
            ...values,
            title: ' Título ',
            body: 'Texto'
        });

        expect(missing.errors).toMatchObject({ body: { message: 'Complete este campo.' } });
        expect(Object.keys(missing.errors)).toEqual(['body']);
        expect(right.values).toEqual({ ...values, body: 'Texto' });
    });

    it('always say that they are articles, because a post is not edited', () => {
        const post = { kind: 'social_post' } as NewsRow;

        expect(newsSection.toBody?.({ values: { title: 'Otro' }, row: null })).toEqual({
            kind: 'article',
            title: 'Otro'
        });
        expect(isEditable({ section: newsSection, row: post })).toBe(false);
        expect(isEditable({ section: newsSection, row: { ...post, kind: 'article' } })).toBe(true);
    });
});

describe('a copy', () => {
    const project = {
        ...projectSection.toValues(null),
        name: 'Edificio Río',
        title: 'Edificio Río',
        slug: 'edificio-rio',
        year: 2024,
        isFeatured: true,
        legacyUrl: '/obra.html',
        seoTitle: 'Título propio'
    } as unknown as ProjectRow;

    it('keeps the data and leaves what belongs only to the first one', () => {
        const texts = copyTexts({ name: project.name, number: 1 });

        expect(projectSection.copy?.toValues({ row: project, ...texts })).toMatchObject({
            title: 'Edificio Río (copia)',
            slug: 'edificio-rio-copia',
            year: 2024,
            isFeatured: false,
            legacyUrl: null,
            seoTitle: null
        });
    });

    it('has another address each time, and texts that always fit', () => {
        const name = 'palabra '.repeat(40).trim();
        const [first, second] = [1, 2].map((number) => copyTexts({ name, number }));
        const long = copyTexts({ name, number: 9, nameLength: 300 });

        expect(copyTexts({ name: 'Obra', number: 2 })).toEqual({
            name: 'Obra (copia 2)',
            slug: 'obra-copia-2'
        });
        expect(first?.slug).not.toBe(second?.slug);
        expect(first?.name.length).toBeLessThanOrEqual(200);
        expect(first?.slug.length).toBeLessThanOrEqual(120);
        expect(long.name.length).toBeGreaterThan(290);
        expect(long.name.length).toBeLessThanOrEqual(300);
    });

    it('is not offered for what the panel only shows', () => {
        expect(isEditable({ section: reviewSection, row: {} as ReviewRow })).toBe(false);
    });
});

describe('partners', () => {
    it('without a name are listed with a text that is never saved', async () => {
        const row = {
            id: '1',
            company: null,
            name: 'Empresa sin nombre',
            logoMediaId: '2',
            websiteUrl: null,
            position: 0,
            status: 'draft',
            createdAt: '',
            updatedAt: '',
            deletedAt: null
        } as const;

        expect(partnerSection.toValues(row).name).toBeNull();
    });
});

describe('order of what belongs to a site', () => {
    it('is chosen apart in each one', () => {
        const rows = [
            { id: 'a', name: 'A', site: 'design' },
            { id: 'b', name: 'B', site: 'institutional' }
        ] as const;

        expect(siteGroups(rows).map(({ id, items }) => [id, items.length])).toEqual([
            ['institutional', 1],
            ['design', 1]
        ]);
    });
});

describe('errors of the API', () => {
    it('say what is wrong with an address', () => {
        const setError = vi.fn();
        const fields = [{ path: 'fromPath', message: 'Is the address of a published page' }];
        const error = new ApiRequestError({ code: 'validation_failed', message: '', fields });

        applyFieldErrors<{ fromPath: string }>({ error, fields: ['fromPath'], setError });

        expect(setError).toHaveBeenCalledWith('fromPath', {
            message: 'Es la dirección de una página publicada, que dejaría de verse.'
        });
    });

    it('are the same before sending a redirect', async () => {
        const resolver = formResolver({ schema: redirectInsertSchema });
        const { errors } = await validate(resolver, {
            site: 'design',
            fromPath: 'puertas',
            toPath: '/puertas.html/'
        });

        expect(errors.fromPath?.message).toContain('/contacto/');
        expect(errors.toPath?.message).toBe('Las direcciones nuevas no llevan .html.');
    });
});

describe('fixed blocks', () => {
    it('belong to the sites that show them', () => {
        expect(blocksOf({ site: 'institutional' })).toContain('design_banner');
        expect(blocksOf({ site: 'design' })).not.toContain('design_banner');
    });

    it('have no button when its text and destination are empty', () => {
        const read = vi.fn();
        render(<OneLink onRead={read} />);
        const save = screen.getByRole('button', { name: 'Leer' });
        const target = screen.getByLabelText('Botón: destino');

        fireEvent.change(target, { target: { value: '/contacto' } });
        fireEvent.blur(target);
        fireEvent.click(save);
        expect(read).toHaveBeenLastCalledWith({
            primaryLink: { label: '', href: '/contacto/' }
        });
        fireEvent.change(target, { target: { value: '' } });

        fireEvent.click(save);
        expect(read).toHaveBeenLastCalledWith({ primaryLink: null });
    });

    it('explain a wrong destination', async () => {
        const resolver = formResolver({ schema: SITE_CONTENT_SCHEMAS.hero });
        const { errors } = await validate(resolver, {
            ...BLOCKS.hero.empty,
            title: 'Portada',
            primaryLink: { label: 'Ver', href: 'contacto' }
        });

        expect(messageAt({ errors, path: ['primaryLink', 'href'], isDeep: true })).toContain(
            'una página del sitio'
        );
    });
});
