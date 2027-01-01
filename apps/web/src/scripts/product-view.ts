import { inquiryMessage } from '../lib/inquiry.ts';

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
            this.#update();
        });
    }

    #show(link: HTMLAnchorElement): void {
        const main = this.querySelector<HTMLImageElement>('.main');
        if (!main) return;
        main.src = link.href;
        main.alt = link.dataset.alt ?? '';
        for (const other of this.querySelectorAll('[data-picture]')) {
            if (other === link) other.setAttribute('aria-current', 'true');
            else other.removeAttribute('aria-current');
        }
    }

    /** Leaves the photos and the colors of a line, and the ones that belong to all of them. */
    #chooseLine(line: string): void {
        const belongs = ({ dataset }: HTMLElement) =>
            dataset.lines === undefined || dataset.lines.split(' ').includes(line);
        for (const option of this.querySelectorAll<HTMLElement>('label[data-lines]')) {
            option.hidden = !belongs(option);
            const input = option.querySelector('input');
            if (option.hidden && input) input.checked = false;
        }
        for (const group of this.querySelectorAll<HTMLElement>('[data-series], [data-choice]')) {
            group.hidden = [...group.querySelectorAll('label')].every((option) => option.hidden);
        }
        const items = [...this.querySelectorAll<HTMLElement>('li:has([data-picture])')];
        for (const item of items) item.hidden = !belongs(item);
        const visible = items.filter((item) => !item.hidden);
        const isCurrentVisible = visible.some((item) => item.querySelector('[aria-current]'));
        const own = visible.find((item) => item.dataset.lines !== undefined);
        const next = own ?? (isCurrentVisible ? undefined : visible[0]);
        const link = next?.querySelector<HTMLAnchorElement>('[data-picture]');
        if (link) this.#show(link);
    }

    #update(): void {
        const choices: { title: string; name: string }[] = [];
        for (const group of this.querySelectorAll<HTMLElement>('[data-choice]')) {
            const label = group.querySelector<HTMLElement>('[data-chosen]');
            const name = group.querySelector<HTMLInputElement>('input:checked')?.dataset.name;
            if (!label) continue;
            label.dataset.empty ??= label.textContent ?? '';
            label.textContent = name ?? label.dataset.empty;
            if (name) choices.push({ title: group.dataset.choice ?? '', name });
        }
        const inquiry = this.querySelector<HTMLElement>('[data-inquiry]');
        const link = inquiry?.querySelector('a');
        if (!inquiry || !link) return;
        const message = inquiryMessage({ product: inquiry.dataset.inquiry ?? '', choices });
        link.href = `${inquiry.dataset.address}?text=${encodeURIComponent(message)}`;
    }
}

/** Registers the element once. */
export function defineProductView(): void {
    if (!customElements.get('product-view')) customElements.define('product-view', ProductView);
}
