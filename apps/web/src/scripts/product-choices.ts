import { isOffered } from './product-gallery.ts';

export interface Choice {
    readonly title: string;
    readonly name: string;
}

export interface ChosenFinish {
    readonly id: string;
    /** Lines that have it, or `undefined` if every line does. */
    readonly lines: string | undefined;
    /** Name of one that the product always has, which the visitor did not choose. */
    readonly fixedName: string | undefined;
}

/** Lines, colors, fabrics and combinations of a product, and what is chosen of each one. */
export class ProductChoices {
    readonly #root: HTMLElement;

    constructor({ root }: { readonly root: HTMLElement }) {
        this.#root = root;
    }

    /** Applies what was just chosen, or what the page starts with. */
    follow(name?: string): void {
        if (name === 'linea') this.#offerOptions(this.line);
        if (name === 'variant' || (name === undefined && this.variant)) this.#chooseVariant();
        this.#describe();
    }

    /** Chosen combination, if it is one of the offered ones. */
    get variant(): HTMLInputElement | null {
        const input = this.#root.querySelector<HTMLInputElement>('[name="variant"]:checked');
        return input?.value ? input : null;
    }

    get onlyLine(): DOMStringMap | undefined {
        return this.#root.querySelector<HTMLElement>('[data-fixed="line"]')?.dataset;
    }

    /** Line of the combination or, without one, the chosen or the only one. */
    get line(): string | null {
        const chosen = this.#lines.find(({ checked }) => checked)?.value;
        return this.variant?.dataset.line ?? chosen ?? this.onlyLine?.id ?? null;
    }

    get #lines(): HTMLInputElement[] {
        return [...this.#root.querySelectorAll<HTMLInputElement>('[name="linea"]')];
    }

    focusLines(): void {
        this.#lines[0]?.focus();
    }

    get #groups(): HTMLFieldSetElement[] {
        return [...this.#root.querySelectorAll<HTMLFieldSetElement>('fieldset[data-choice]')];
    }

    /** What is chosen now, as it is read in the message and in the order. */
    get all(): Choice[] {
        const model = this.#root.querySelector<HTMLInputElement>('[name="model"]');
        const all = [
            { title: 'Combinación', name: this.variant?.dataset.name },
            ...this.#groups
                .filter((group) => !group.hidden && !group.disabled)
                .map((group) => ({
                    title: group.dataset.choice ?? '',
                    name: group.querySelector<HTMLInputElement>('input:checked')?.dataset.name
                })),
            { title: 'Modelo', name: model?.dataset.name }
        ];
        return all.flatMap(({ title, name }) => (name ? [{ title, name }] : []));
    }

    /** Colors of the order: the only one offered and the chosen ones, if they are still open. */
    get finishes(): ChosenFinish[] {
        const { variant } = this;
        const kinds = variant?.dataset.kinds?.split(' ') ?? [];
        const isInVariant = (element: HTMLElement) =>
            variant === null || isOffered(element, variant.dataset.line ?? '');
        const fixed = [...this.#root.querySelectorAll<HTMLElement>('[data-fixed="finish"]')]
            .filter((item) => !kinds.includes(item.dataset.kind ?? '') && isInVariant(item))
            .map(({ dataset }) => ({
                id: dataset.id ?? '',
                lines: dataset.lines,
                fixedName: dataset.name
            }));
        const chosen = this.#root.querySelectorAll<HTMLInputElement>(
            'fieldset[data-kind]:not(:disabled) input:checked'
        );
        return [
            ...fixed,
            ...[...chosen].map((input) => ({
                id: input.value,
                lines: input.closest('label')?.dataset.lines,
                fixedName: undefined
            }))
        ];
    }

    /** Colors that can be chosen in a line, or all of them if it is `null`. */
    #offerOptions(line: string | null): void {
        for (const option of this.#root.querySelectorAll<HTMLElement>('label[data-lines]')) {
            option.hidden = !isOffered(option, line);
            const input = option.querySelector('input');
            if (option.hidden && input) input.checked = false;
        }
        for (const group of this.#groups) {
            group.hidden = [...group.querySelectorAll('label')].every((option) => option.hidden);
        }
    }

    /** A combination brings its line and its colors. What it does not define is still chosen. */
    #chooseVariant(): void {
        const { variant } = this;
        if (variant) {
            for (const input of this.#lines) input.checked = input.value === variant.dataset.line;
        }
        // A combination of no line only has the colors that are in all of them.
        this.#offerOptions(variant ? (variant.dataset.line ?? '') : this.line);
        const kinds = variant?.dataset.kinds?.split(' ') ?? [];
        for (const group of this.#groups) {
            const { kind } = group.dataset;
            group.disabled = kind === undefined ? variant !== null : kinds.includes(kind);
        }
    }

    /** Writes next to the name of each group what is chosen in it. */
    #describe(): void {
        for (const group of this.#groups) {
            const label = group.querySelector<HTMLElement>('[data-chosen]');
            if (!label) continue;
            const chosen = group.querySelector<HTMLInputElement>('input:checked')?.dataset;
            label.dataset.empty ??= label.textContent ?? '';
            label.textContent = group.disabled
                ? 'según la combinación'
                : (chosen?.name ?? label.dataset.empty);
            const series = group.querySelector('[data-chosen-series]');
            if (series) series.textContent = (!group.disabled && chosen?.series) || '';
        }
    }
}
