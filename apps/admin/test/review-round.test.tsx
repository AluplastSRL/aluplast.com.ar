import { SITES, type Site } from '@repo/schemas';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PasswordField } from '../src/components/ui/fields.tsx';
import { NewPasswordField } from '../src/components/ui/NewPasswordField.tsx';
import { SeoCard } from '../src/features/content/SeoCard.tsx';
import { SiteFilter, SitesField } from '../src/features/content/site-controls.tsx';
import { isForSites } from '../src/features/products/product-parts.ts';

afterEach(cleanup);

describe('PasswordField', () => {
    it('starts hidden, and is shown and hidden again without losing the text', () => {
        render(<PasswordField label="Contraseña" />);
        const input = screen.getByLabelText<HTMLInputElement>('Contraseña');
        fireEvent.change(input, { target: { value: 'algo' } });
        const before = input.type;

        fireEvent.click(screen.getByRole('button', { name: 'Mostrar: Contraseña' }));
        const during = input.type;
        fireEvent.click(screen.getByRole('button', { name: 'Ocultar: Contraseña' }));

        expect([before, during, input.type]).toEqual(['password', 'text', 'password']);
        expect(input.value).toBe('algo');
    });
});

describe('NewPasswordField', () => {
    it('shows the rules that are missing and how good the password is', () => {
        const show = (value: string) => {
            cleanup();
            render(<NewPasswordField label="Contraseña nueva" value={value} onChange={vi.fn()} />);
            return {
                level: screen.getByRole('meter').getAttribute('aria-valuetext'),
                missing: screen
                    .getAllByRole('listitem')
                    .filter(({ textContent }) => textContent?.includes('(falta)')).length
            };
        };

        expect(show('')).toEqual({ level: 'Sin escribir', missing: 5 });
        expect(show('mesa')).toEqual({ level: 'Débil', missing: 4 });
        expect(screen.getByRole('status').textContent).toBe('Nivel: Débil. Reglas que faltan: 4.');
        expect(show('Mesa#7ko')).toEqual({ level: 'Aceptable', missing: 0 });
        expect(show('Mesa#7kotruzplin')).toEqual({ level: 'Muy buena', missing: 0 });
        expect(
            screen.getByLabelText('Contraseña nueva').getAttribute('aria-describedby')
        ).toContain(screen.getByRole('list').id);
    });
});

function Service({ seoTitle }: { readonly seoTitle: string | null }) {
    const form = useForm({
        defaultValues: {
            name: 'Colocación',
            slug: 'colocacion',
            summary: null as string | null,
            description: 'Un **texto** largo.',
            seoTitle,
            seoDescription: null as string | null
        }
    });
    return (
        <>
            <input aria-label="Nombre" {...form.register('name')} />
            <SeoCard form={form} kind="service" name="name" texts={['summary', 'description']} />
        </>
    );
}

describe('SeoCard', () => {
    it('shows what the site is going to use while nothing was written', () => {
        render(<Service seoTitle={null} />);
        fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Instalación' } });

        const title = screen.getByLabelText<HTMLInputElement>('Título para buscadores');
        const summary = screen.getByLabelText<HTMLTextAreaElement>('Resumen para buscadores');
        const preview = screen.getByRole('region', { name: /Así se va a ver/ });

        expect([title.value, title.placeholder]).toEqual(['', 'Instalación']);
        expect(summary.placeholder).toBe('Un texto largo.');
        expect(preview.textContent).toContain('/servicios/colocacion/');
        expect(preview.textContent).toContain('InstalaciónUn texto largo.');
    });

    it('shows the own text when there is one', () => {
        render(<Service seoTitle="Otro título" />);

        expect(screen.getByRole('region', { name: /Así se va a ver/ }).textContent).toContain(
            'Otro título'
        );
    });
});

function Line() {
    const { control, watch } = useForm({ defaultValues: { sites: [...SITES] as Site[] } });
    return (
        <>
            <SitesField control={control} name="sites" hint="Ayuda" />
            <output>{watch('sites').join()}</output>
        </>
    );
}

describe('sites', () => {
    it('are kept in the same order when one is taken out and put back', () => {
        render(<Line />);
        const first = screen.getByRole('checkbox', { name: 'Aluplast Aberturas' });

        fireEvent.click(first);
        const without = screen.getByRole('status').textContent;
        fireEvent.click(first);

        expect(without).toBe('design');
        expect(screen.getByRole('status').textContent).toBe('institutional,design');
    });

    it('filter a list, and all of them is the same as none', () => {
        const onChange = vi.fn();
        render(<SiteFilter value="design" onChange={onChange} />);

        fireEvent.click(screen.getByRole('radio', { name: 'Todos' }));
        fireEvent.click(screen.getByRole('radio', { name: 'Aluplast Aberturas' }));

        expect(onChange.mock.calls).toEqual([[undefined], ['institutional']]);
    });

    it('decide which lines a product can use', () => {
        const row = { sites: ['design'] } as const;
        const inSite = (site: Site) => ({ publications: [{ site }] }) as never;

        expect(isForSites({ row, product: inSite('design') })).toBe(true);
        expect(isForSites({ row, product: inSite('institutional') })).toBe(false);
        expect(isForSites({ row, product: { publications: [] } })).toBe(true);
    });
});
