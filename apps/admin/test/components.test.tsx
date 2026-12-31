import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../src/components/ui/Modal.tsx';
import { Pagination } from '../src/components/ui/Pagination.tsx';
import { SearchField } from '../src/components/ui/SearchField.tsx';
import { ApiRequestError } from '../src/lib/api-error.ts';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('SearchField', () => {
    it('reports once when the person stops typing', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        render(<SearchField label="Buscar" value="" onSearch={onSearch} />);
        const input = screen.getByLabelText('Buscar');

        fireEvent.change(input, { target: { value: 'an' } });
        fireEvent.change(input, { target: { value: 'ana ' } });
        act(() => vi.advanceTimersByTime(1000));

        expect(onSearch.mock.calls).toEqual([['ana']]);
    });

    it('uses the filters that changed during the wait', () => {
        vi.useFakeTimers();
        const [before, after] = [vi.fn(), vi.fn()];
        const { rerender } = render(<SearchField label="Buscar" value="" onSearch={before} />);

        fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'ana' } });
        rerender(<SearchField label="Buscar" value="" onSearch={after} />);
        act(() => vi.advanceTimersByTime(1000));

        expect(before).not.toHaveBeenCalled();
        expect(after).toHaveBeenCalledWith('ana');
    });

    it('keeps what was typed when its own search arrives, and follows the address', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const { rerender } = render(<SearchField label="Buscar" value="" onSearch={onSearch} />);
        const input = screen.getByLabelText<HTMLInputElement>('Buscar');
        fireEvent.change(input, { target: { value: 'ana ' } });
        act(() => vi.advanceTimersByTime(1000));

        rerender(<SearchField label="Buscar" value="ana" onSearch={onSearch} />);
        const typed = input.value;
        rerender(<SearchField label="Buscar" value="" onSearch={onSearch} />);

        expect(typed).toBe('ana ');
        expect(input.value).toBe('');
    });
});

describe('ConfirmDialog', () => {
    it('stays open and explains the failure', () => {
        const onClose = vi.fn();
        render(
            <ConfirmDialog
                title="¿Desactivar?"
                description="Se cerrarán sus sesiones."
                confirmLabel="Desactivar"
                isDangerous
                isBusy={false}
                error={new ApiRequestError({ code: 'conflict', message: 'x' })}
                errorOverrides={{ conflict: 'Es el último administrador.' }}
                onConfirm={() => undefined}
                onClose={onClose}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Desactivar' }));

        expect(screen.getByRole('alert').textContent).toBe('Es el último administrador.');
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe('Pagination', () => {
    it('has a way back from the last page when it disappears', () => {
        const onChange = vi.fn();
        render(<Pagination page={2} pageSize={25} total={25} onChange={onChange} />);

        fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));

        expect(onChange).toHaveBeenCalledWith(1);
    });

    it('returns to a page that exists after the list got shorter', () => {
        const onChange = vi.fn();
        render(<Pagination page={9} pageSize={10} total={25} onChange={onChange} />);

        fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));

        expect(onChange).toHaveBeenCalledWith(3);
        expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Siguiente' }).disabled).toBe(
            true
        );
    });
});
