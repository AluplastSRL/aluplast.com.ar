import { type LineInsert, lineInsertSchema } from '@repo/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSaveForm } from '../src/features/content/use-save-form.ts';
import { formResolver } from '../src/lib/form-messages.ts';

afterEach(cleanup);

const resolver = formResolver({ schema: lineInsertSchema });
const toValues = (row: LineInsert | null): LineInsert => ({
    name: row?.name ?? '',
    slug: row?.slug ?? '',
    description: row?.description ?? null
});

type Update = (values: Partial<LineInsert>) => Promise<LineInsert>;

function Example({ row, onUpdate }: { readonly row: LineInsert; readonly onUpdate: Update }) {
    const { form, submit } = useSaveForm<LineInsert, LineInsert>({
        row,
        resolver,
        toValues,
        fields: ['name'],
        onCreate: async (values) => values,
        onUpdate,
        onSaved: () => undefined
    });
    return (
        <>
            <input aria-label="name" {...form.register('name')} />
            <input aria-label="description" {...form.register('description')} />
            <p>{form.formState.isDirty ? 'changed' : 'saved'}</p>
            <button type="button" onClick={submit}>
                Save
            </button>
        </>
    );
}

describe('useSaveForm', () => {
    it('shows what another person saved and keeps what was typed here', async () => {
        const old = { name: 'Uno', slug: 'uno', description: 'Vieja' };
        const latest = { ...old, description: 'De otra persona' };
        const onUpdate = vi.fn<Update>(async (values) => ({ ...latest, ...values }));
        const client = new QueryClient();
        const page = (row: LineInsert) => (
            <QueryClientProvider client={client}>
                <Example row={row} onUpdate={onUpdate} />
            </QueryClientProvider>
        );
        const { rerender } = render(page(old));
        const textOf = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
        fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Dos' } });

        rerender(page(latest));

        expect([textOf('name'), textOf('description')]).toEqual(['Dos', 'De otra persona']);
        await waitFor(() => expect(screen.getByText('changed')).toBeDefined());
        fireEvent.click(screen.getByText('Save'));
        await waitFor(() => expect(screen.getByText('saved')).toBeDefined());
        expect(onUpdate.mock.calls).toEqual([[{ name: 'Dos' }]]);
    });

    it('is not changed when the newer data arrives without anything typed', () => {
        const old = { name: 'Uno', slug: 'uno', description: 'Vieja' };
        const client = new QueryClient();
        const page = (row: LineInsert) => (
            <QueryClientProvider client={client}>
                <Example row={row} onUpdate={vi.fn()} />
            </QueryClientProvider>
        );
        const { rerender } = render(page(old));

        rerender(page({ ...old, name: 'Tres' }));

        expect(screen.getByLabelText<HTMLInputElement>('name').value).toBe('Tres');
        expect(screen.getByText('saved')).toBeDefined();
    });
});
