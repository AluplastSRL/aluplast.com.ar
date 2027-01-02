import { toMillimetres } from '../lib/order.ts';

/** Says how many models fit in a space. */
export function fittingText({ total, width }: { total: number; width: string }): string {
    if (total === 0) return `Ningún modelo estándar entra en ${width} cm. Consúltenos.`;
    return `${total === 1 ? 'Entra 1 modelo' : `Entran ${total} modelos`} en ${width} cm.`;
}

/** Models of a product: marks the ones that fit in a width, and keeps the chosen one. */
export class ProductModels {
    readonly #root: HTMLElement;

    constructor({ root }: { readonly root: HTMLElement }) {
        this.#root = root;
        // Both fields ask for the same width, so writing in one of them fills the other.
        const fields = [this.#width, this.#space];
        for (const field of fields) {
            field?.addEventListener('input', () => {
                for (const other of fields) if (other && other !== field) other.value = field.value;
                this.#mark(field.value);
            });
        }
        // The browser can bring back what was written before leaving the page.
        if (this.#width?.value) this.#mark(this.#width.value);
    }

    get #width(): HTMLInputElement | null {
        return this.#root.querySelector('[data-add-form] [name="width"]');
    }

    get #space(): HTMLInputElement | null {
        return this.#root.querySelector('[data-space]');
    }

    /** Chooses the model of a button, or leaves it if it was the chosen one. */
    choose(button: HTMLElement): void {
        const input = this.#root.querySelector<HTMLInputElement>('[name="model"]');
        const row = button.closest<HTMLElement>('[data-model]');
        if (!input || !row) return;
        const isChosen = input.value === row.dataset.model;
        input.value = isChosen ? '' : (row.dataset.model ?? '');
        if (isChosen) delete input.dataset.name;
        else input.dataset.name = button.dataset.name;
        for (const other of this.#root.querySelectorAll<HTMLElement>('[data-model]')) {
            const isOwn = !isChosen && other === row;
            other.toggleAttribute('data-chosen', isOwn);
            const label = other.querySelector('[data-choose-label]');
            if (label) label.textContent = isOwn ? 'Elegido' : 'Elegir';
        }
        const name = this.#root.querySelector('[data-model-name]');
        if (name) name.textContent = input.dataset.name ?? 'Sin definir';
        const action = this.#root.querySelector<HTMLElement>('[data-model-action]');
        if (!action) return;
        action.dataset.empty ??= action.textContent?.trim() ?? '';
        action.textContent = isChosen ? action.dataset.empty : 'Cambiar';
    }

    #mark(written: string): void {
        const section = this.#root.querySelector<HTMLElement>('[data-models]');
        const status = section?.querySelector<HTMLElement>('[data-fitting]');
        if (!section || !status) return;
        const width = toMillimetres({ centimetres: written });
        const rows = [...section.querySelectorAll<HTMLElement>('[data-from]')];
        const fits = ({ dataset }: HTMLElement): boolean =>
            width !== null && Number(dataset.from) <= width && width <= Number(dataset.to);
        for (const row of rows) {
            if (width === null) delete row.dataset.fits;
            else row.dataset.fits = fits(row) ? 'yes' : 'no';
        }
        const [min, max] = [Number(section.dataset.min), Number(section.dataset.max)];
        section.toggleAttribute('data-marked', width !== null && min <= width && width <= max);
        if (width !== null && max > min) {
            section.style.setProperty('--place', `${((width - min) / (max - min)) * 100}%`);
        }
        status.dataset.empty ??= status.textContent?.trim() ?? '';
        status.textContent =
            width === null
                ? status.dataset.empty
                : fittingText({ total: rows.filter(fits).length, width: written.trim() });
    }
}
