import type { Choice } from './product-choices.ts';

/** What to ask for when the product of the page does not have the chosen pair. */
export interface OtherPair {
    readonly subject: string;
    readonly choices: readonly Choice[];
}

/** Structure and fabric of a piece whose pairs are different products. */
export class ProductPairs {
    readonly #box: HTMLElement | null;
    readonly #pages: Readonly<Record<string, string>>;

    constructor({ root }: { readonly root: HTMLElement }) {
        this.#box = root.querySelector('[data-pairs]');
        this.#pages = JSON.parse(this.#box?.dataset.pairs ?? '{}');
    }

    get #groups(): HTMLElement[] {
        return [...(this.#box?.querySelectorAll<HTMLElement>('[data-pair-part]') ?? [])];
    }

    get #chosen(): (HTMLInputElement | null)[] {
        return this.#groups.map((group) => group.querySelector<HTMLInputElement>('input:checked'));
    }

    get #key(): string {
        return this.#chosen.map((input) => input?.value).join(' ');
    }

    /** Page of the chosen pair, if it is another product. */
    get page(): string | null {
        return this.#key === this.#box?.dataset.pair ? null : (this.#pages[this.#key] ?? null);
    }

    /** Whether no product has the chosen pair. */
    get isMissing(): boolean {
        return this.#box !== null && this.#pages[this.#key] === undefined;
    }

    /** The chosen pair, if it is not the one of the product of the page. */
    get other(): OtherPair | null {
        if (!this.#box || this.#key === this.#box.dataset.pair) return null;
        const chosen = this.#chosen;
        return {
            subject: this.#box.dataset.subject ?? '',
            choices: this.#groups.map((group, index) => ({
                title: group.dataset.pairPart ?? '',
                name: chosen[index]?.dataset.name ?? ''
            }))
        };
    }

    /** Says what is chosen, and crosses out the fabrics that the structure does not have. */
    describe(): void {
        const [structure] = this.#chosen;
        for (const group of this.#groups) {
            const label = group.querySelector('[data-chosen]');
            const chosen = group.querySelector<HTMLInputElement>('input:checked');
            if (label) label.textContent = chosen?.dataset.name ?? '';
        }
        for (const option of this.#groups[1]?.querySelectorAll('label') ?? []) {
            const fabric = option.querySelector('input')?.value;
            const isUncommon = this.#pages[`${structure?.value} ${fabric}`] === undefined;
            option.toggleAttribute('data-uncommon', isUncommon);
            const note = option.querySelector('[data-uncommon-note]');
            if (note) note.textContent = isUncommon ? ' (a consultar)' : '';
        }
        const status = this.#box?.querySelector('[data-pair-status]');
        if (!status) return;
        status.textContent = this.isMissing
            ? 'Esta combinación no está en el catálogo. Puede consultarnos si se fabrica.'
            : '';
    }
}
