import { inquiryMessage } from '../lib/inquiry.ts';
import { addLine, MAX_LINES, type OrderLine, toMillimetres } from '../lib/order.ts';
import { acceptsMovement } from './movement.ts';
import { readOrder, saveOrder } from './order-store.ts';

/** Gallery and options of a product: what is chosen changes the photos and the message. */
class ProductView extends HTMLElement {
    connectedCallback(): void {
        for (const link of this.querySelectorAll<HTMLAnchorElement>('[data-picture]')) {
            link.addEventListener('click', (event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                this.#show(link);
            });
        }
        this.addEventListener('change', (event) => {
            const input = event.target as HTMLInputElement;
            if (input.name === 'linea') this.#chooseLine(input.value);
            if (input.name === 'variant') this.#chooseVariant();
            this.#update();
        });
        this.querySelector('[data-add-form]')?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.#add(event.target as HTMLFormElement);
        });
        this.dataset.ready = '';
        if (this.#variant()) this.#chooseVariant();
        this.#update();
    }

    #show(link: HTMLAnchorElement): void {
        const main = this.querySelector<HTMLImageElement>('.main');
        if (!main) return;
        const small = link.querySelector('img');
        const isOther = main.src !== link.href;
        main.srcset = small?.srcset ?? '';
        main.src = link.href;
        main.alt = link.dataset.alt ?? '';
        if (isOther && acceptsMovement()) main.animate([{ opacity: 0.2 }, { opacity: 1 }], 300);
        for (const other of this.querySelectorAll('[data-picture]')) {
            if (other === link) other.setAttribute('aria-current', 'true');
            else other.removeAttribute('aria-current');
        }
    }

    /** Leaves the photos and the colors of a line, and the ones that belong to all of them. */
    #chooseLine(line: string): void {
        this.#offerOptions(line);
        const items = [...this.querySelectorAll<HTMLElement>('li:has([data-picture])')];
        for (const item of items) item.hidden = !isOffered(item, line);
        const visible = items.filter((item) => !item.hidden);
        const isCurrentVisible = visible.some((item) => item.querySelector('[aria-current]'));
        const own = visible.find((item) => item.dataset.lines !== undefined);
        const next = own ?? (isCurrentVisible ? undefined : visible[0]);
        const link = next?.querySelector<HTMLAnchorElement>('[data-picture]');
        if (link) this.#show(link);
    }

    /** Colors that can be chosen in a line, or all of them if it is `null`. */
    #offerOptions(line: string | null): void {
        for (const option of this.querySelectorAll<HTMLElement>('label[data-lines]')) {
            option.hidden = !isOffered(option, line);
            const input = option.querySelector('input');
            if (option.hidden && input) input.checked = false;
        }
        for (const group of this.querySelectorAll<HTMLElement>('[data-series], [data-choice]')) {
            group.hidden = [...group.querySelectorAll('label')].every((option) => option.hidden);
        }
    }

    /** Chosen combination, if it is one of the offered ones. */
    #variant(): HTMLInputElement | null {
        const input = this.querySelector<HTMLInputElement>('[name="variant"]:checked');
        return input?.value ? input : null;
    }

    /** A combination brings its line and its colors. What it does not define is still chosen. */
    #chooseVariant(): void {
        const variant = this.#variant();
        const lines = [...this.querySelectorAll<HTMLInputElement>('[name="linea"]')];
        if (variant)
            for (const input of lines) input.checked = input.value === variant.dataset.line;
        const line = variant?.dataset.line ?? lines.find(({ checked }) => checked)?.value;
        if (line) this.#chooseLine(line);
        else this.#offerOptions(variant ? '' : null);
        const kinds = variant?.dataset.kinds?.split(' ') ?? [];
        for (const group of this.querySelectorAll<HTMLFieldSetElement>('fieldset[data-choice]')) {
            const { kind } = group.dataset;
            group.disabled = kind === undefined ? variant !== null : kinds.includes(kind);
        }
    }

    /** What is chosen now, as it is read in the message and in the order. */
    #choices(): { title: string; name: string }[] {
        const model = this.querySelector<HTMLSelectElement>('[name="model"]');
        const variant = this.#variant();
        const groups = this.querySelectorAll<HTMLElement>(
            '[data-choice]:not([hidden]):not(:disabled)'
        );
        const all = [
            { title: 'Combinación', name: variant?.dataset.name },
            ...[...groups].map((group) => ({
                title: group.dataset.choice ?? '',
                name: group.querySelector<HTMLInputElement>('input:checked')?.dataset.name
            })),
            { title: 'Modelo', name: model?.value && model.selectedOptions[0]?.textContent }
        ];
        return all.flatMap(({ title, name }) => (name ? [{ title, name }] : []));
    }

    #update(): void {
        for (const group of this.querySelectorAll<HTMLFieldSetElement>('fieldset[data-choice]')) {
            const label = group.querySelector<HTMLElement>('[data-chosen]');
            if (!label) continue;
            const name = group.querySelector<HTMLInputElement>('input:checked')?.dataset.name;
            label.dataset.empty ??= label.textContent ?? '';
            label.textContent = group.disabled
                ? 'según la combinación'
                : (name ?? label.dataset.empty);
        }
        const inquiry = this.querySelector<HTMLElement>('[data-inquiry]');
        const link = inquiry?.querySelector('a');
        if (!inquiry || !link) return;
        const message = inquiryMessage({
            product: inquiry.dataset.inquiry ?? '',
            choices: this.#choices()
        });
        link.href = `${inquiry.dataset.address}?text=${encodeURIComponent(message)}`;
    }

    /** Colors of the order: the only one offered and the chosen ones, if they are still open. */
    #finishes(): { id: string; lines: string | undefined; fixedName: string | undefined }[] {
        const variant = this.#variant();
        const kinds = variant?.dataset.kinds?.split(' ') ?? [];
        const isInVariant = (element: HTMLElement) =>
            variant === null || isOffered(element, variant.dataset.line ?? '');
        const fixed = [...this.querySelectorAll<HTMLElement>('[data-fixed="finish"]')]
            .filter((item) => !kinds.includes(item.dataset.kind ?? '') && isInVariant(item))
            .map(({ dataset }) => ({
                id: dataset.id ?? '',
                lines: dataset.lines,
                fixedName: dataset.name
            }));
        const chosen = this.querySelectorAll<HTMLInputElement>(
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

    #add(form: HTMLFormElement): void {
        const status = this.querySelector('[data-added]');
        const say = (message: string) => {
            if (status) status.textContent = message;
        };
        const fields = new FormData(form);
        const read = (name: string) => String(fields.get(name) ?? '');
        const variantId = this.#variant()?.value ?? null;
        const onlyLine = this.querySelector<HTMLElement>('[data-fixed="line"]')?.dataset;
        const lines = [...this.querySelectorAll<HTMLInputElement>('[name="linea"]')];
        const lineId = lines.find(({ checked }) => checked)?.value ?? onlyLine?.id ?? null;
        const finishes = this.#finishes();
        // That color exists only in some lines, so the order needs to know which one.
        if (!variantId && !lineId && finishes.some((finish) => finish.lines !== undefined)) {
            say('Elija también la línea: ese color no está en todas.');
            lines[0]?.focus();
            return;
        }
        const widthMm = toMillimetres({ centimetres: read('width') });
        const heightMm = toMillimetres({ centimetres: read('height') });
        const line: OrderLine = {
            product: {
                id: this.dataset.id ?? '',
                slug: this.dataset.slug ?? '',
                name: this.dataset.name ?? '',
                image: this.dataset.image ?? null
            },
            quantity: Number(read('quantity')),
            modelId: read('model') || null,
            variantId,
            lineId: variantId ? null : lineId,
            finishIds: finishes.map(({ id }) => id),
            widthMm,
            heightMm,
            summary: [
                variantId ? undefined : onlyLine?.name,
                ...finishes.map(({ fixedName }) => fixedName),
                ...this.#choices().map(({ name }) => name),
                widthMm === null ? undefined : `ancho ${formatCentimetres(widthMm)}`,
                heightMm === null ? undefined : `alto ${formatCentimetres(heightMm)}`
            ].filter((text) => text !== undefined)
        };
        const order = addLine({ lines: readOrder(), line });
        if (order.length > MAX_LINES) {
            say(`Un pedido admite hasta ${MAX_LINES} productos distintos.`);
            return;
        }
        if (!saveOrder({ lines: order })) {
            say('Su navegador no permite guardar el pedido. Consulte por WhatsApp.');
            return;
        }
        say('Agregado a su pedido.');
        const link = this.querySelector<HTMLElement>('[data-go-order]');
        if (link) link.hidden = false;
    }
}

const formatCentimetres = (millimetres: number): string =>
    `${(millimetres / 10).toLocaleString('es-AR')} cm`;

/** Whether a photo or a color is offered in a line: without lines of its own, in all of them. */
const isOffered = ({ dataset }: HTMLElement, line: string | null): boolean =>
    line === null || dataset.lines === undefined || dataset.lines.split(' ').includes(line);

/** Registers the element once. */
export function defineProductView(): void {
    if (!customElements.get('product-view')) customElements.define('product-view', ProductView);
}
