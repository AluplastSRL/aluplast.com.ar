import { inquiryMessage } from '../lib/inquiry.ts';
import { addLine, MAX_LINES, MAX_QUANTITY, type OrderLine, toMillimetres } from '../lib/order.ts';
import { acceptsMovement } from './movement.ts';
import { readOrder, saveOrder } from './order-store.ts';
import { ProductChoices } from './product-choices.ts';
import { ProductGallery } from './product-gallery.ts';
import { ProductModels } from './product-models.ts';
import { ProductPairs } from './product-pairs.ts';

/** Page of a product: what is chosen changes the photos, the message and the order. */
class ProductView extends HTMLElement {
    #left = new AbortController();
    #request: AbortController | null = null;
    #gallery: ProductGallery | null = null;
    #choices = new ProductChoices({ root: this });
    #models: ProductModels | null = null;
    #pairs: ProductPairs | null = null;

    connectedCallback(): void {
        // Moved inside the page, it already listens to its own parts.
        if (this.#gallery) return;
        this.#left = new AbortController();
        this.#gallery = new ProductGallery({ root: this });
        this.#models = new ProductModels({ root: this });
        this.#pairs = new ProductPairs({ root: this });
        this.addEventListener('change', (event) => this.#follow(event.target as HTMLInputElement));
        this.addEventListener('input', () => this.#forget());
        this.addEventListener('click', (event) => this.#press(event.target as Element));
        this.querySelector('[data-add-form]')?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.#add(event.target as HTMLFormElement);
        });
        this.#followForm();
        // The address can change without loading a page, so going back has to load it.
        const loaded = location.pathname;
        window.addEventListener(
            'popstate',
            () => {
                if (location.pathname !== loaded) location.reload();
            },
            { signal: this.#left.signal }
        );
        // The browser can bring back what was chosen before leaving the page.
        this.#follow();
        this.dataset.ready = '';
    }

    disconnectedCallback(): void {
        this.#left.abort();
        this.#request?.abort();
    }

    /** Says where the form is, so the bars that replace it appear only without it. */
    #followForm(): void {
        const form = this.querySelector('[data-add-form]');
        if (!form) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry) return;
                const isAbove = entry.boundingClientRect.top < 0;
                this.dataset.form = entry.isIntersecting ? 'seen' : isAbove ? 'above' : 'below';
            },
            { rootMargin: '-96px 0px -72px' }
        );
        observer.observe(form);
        this.#left.signal.addEventListener('abort', () => observer.disconnect());
    }

    #follow(input?: HTMLInputElement): void {
        const choices = this.#choices;
        choices.follow(input?.name);
        const { line } = choices;
        if (line && line !== choices.onlyLine?.id) this.#gallery?.chooseLine(line);
        this.#gallery?.chooseFinishes(
            choices.finishes.flatMap(({ id, fixedName }) => (fixedName === undefined ? [id] : []))
        );
        this.#pairs?.describe();
        const page = this.#pairs?.page;
        if (page && input) void this.#change({ page, focused: input });
        else {
            this.#request?.abort();
            this.ariaBusy = null;
        }
        this.#forget();
    }

    #press(target: Element): void {
        const model = target.closest<HTMLElement>('[data-choose-model]');
        if (model) {
            this.#models?.choose(model);
            this.#forget();
        }
        const step = target.closest<HTMLElement>('[data-more]');
        const quantity = this.querySelector<HTMLInputElement>('[name="quantity"]');
        if (step && quantity) {
            const next = (Number(quantity.value) || 0) + Number(step.dataset.more);
            quantity.value = String(Math.min(Math.max(next, 1), MAX_QUANTITY));
            this.#forget();
        }
        const all = target.closest('[data-show-all]');
        if (all) {
            const list = document.getElementById(all.getAttribute('aria-controls') ?? '');
            // The button goes away, and the focus goes on from the first one that appears.
            const hidden = [...(list?.children ?? [])].find(
                (item) => getComputedStyle(item).display === 'none'
            );
            list?.setAttribute('data-all', '');
            if (hidden instanceof HTMLElement) {
                hidden.tabIndex = -1;
                hidden.focus({ preventScroll: true });
            }
            all.remove();
        }
    }

    /** What is chosen is no longer what was added, and the message has to say it. */
    #forget(): void {
        const other = this.#pairs?.other ?? null;
        this.#say({ message: '' });
        this.#name(this.#pairs?.isMissing ? 'Consultar esta combinación' : 'Agregar al pedido');
        const { whatsapp, name } = this.dataset;
        if (!whatsapp) return;
        const message = inquiryMessage({
            product: other?.subject ?? name ?? '',
            choices: other ? [...other.choices] : this.#choices.all
        });
        for (const link of this.querySelectorAll<HTMLAnchorElement>('[data-inquiry-link]')) {
            link.href = `${whatsapp}?text=${encodeURIComponent(message)}`;
        }
    }

    /** Answers in the form. */
    #say({ message, isProblem = false }: { message: string; isProblem?: boolean }): void {
        const status = this.querySelector('[data-added]');
        if (status && status.textContent !== message) status.textContent = message;
        // The button of a bar is pressed far from the form, where a problem would not be seen.
        if (isProblem && this.dataset.form !== 'seen') status?.scrollIntoView({ block: 'center' });
    }

    /** Name of every button that adds the product. */
    #name(name: string): void {
        for (const button of this.querySelectorAll('[data-add-label]')) {
            if (button.textContent !== name) button.textContent = name;
        }
    }

    /**
     * Shows the product that has the chosen pair, in the same place of the page. The server builds
     * its page as always. If anything fails, the browser goes to its address.
     */
    async #change({
        page,
        focused
    }: {
        readonly page: string;
        readonly focused: HTMLInputElement;
    }): Promise<void> {
        this.#request?.abort();
        const request = new AbortController();
        this.#request = request;
        this.ariaBusy = 'true';
        try {
            const response = await fetch(page, { signal: request.signal });
            if (!response.ok) throw new Error('Unexpected answer');
            const answer = new DOMParser().parseFromString(await response.text(), 'text/html');
            const fresh = answer.querySelector('product-view');
            if (!fresh) throw new Error('Unexpected page');
            if (request.signal.aborted) return;
            const quantity = fresh.querySelector<HTMLInputElement>('[name="quantity"]');
            const before = this.querySelector<HTMLInputElement>('[name="quantity"]');
            if (quantity && before) quantity.value = before.value;
            const hadFocus = this.contains(document.activeElement);
            const replace = (): void => {
                // Something else was chosen while the movement was being prepared.
                if (request.signal.aborted) return;
                history.pushState(null, '', response.url);
                document.title = answer.title;
                this.replaceWith(fresh);
                if (!hadFocus) return;
                [...fresh.querySelectorAll<HTMLInputElement>(`[name="${focused.name}"]`)]
                    .find(({ value }) => value === focused.value)
                    ?.focus({ preventScroll: true });
            };
            if (typeof document.startViewTransition === 'function' && acceptsMovement()) {
                // A hidden window skips the movement, and the change is made all the same.
                document.startViewTransition(replace).ready.catch(() => undefined);
            } else replace();
        } catch {
            if (!request.signal.aborted) location.assign(page);
        }
    }

    #add(form: HTMLFormElement): void {
        if (this.#pairs?.page) {
            // The page still has the previous product, which is not the chosen one.
            this.#say({ message: 'Un momento: estamos buscando esa combinación.' });
            return;
        }
        if (this.#pairs?.isMissing) {
            const link = this.querySelector<HTMLAnchorElement>('[data-inquiry-link]');
            location.assign(link?.href ?? '/contacto/');
            return;
        }
        const fields = new FormData(form);
        const read = (name: string) => String(fields.get(name) ?? '');
        const choices = this.#choices;
        const { finishes, line: lineId, onlyLine } = choices;
        const variantId = choices.variant?.value ?? null;
        // That color exists only in some lines, so the order needs to know which one.
        if (!variantId && !lineId && finishes.some((finish) => finish.lines !== undefined)) {
            this.#say({ message: 'Elija también la línea: ese color no está en todas.' });
            choices.focusLines();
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
                ...choices.all.map(({ name }) => name),
                widthMm === null ? undefined : `ancho ${formatCentimetres(widthMm)}`,
                heightMm === null ? undefined : `alto ${formatCentimetres(heightMm)}`
            ].filter((text) => text !== undefined)
        };
        const order = addLine({ lines: readOrder(), line });
        if (order.length > MAX_LINES) {
            this.#say({
                message: `Un pedido admite hasta ${MAX_LINES} productos distintos.`,
                isProblem: true
            });
            return;
        }
        if (!saveOrder({ lines: order })) {
            this.#say({
                message: 'Su navegador no permite guardar el pedido. Consulte por WhatsApp.',
                isProblem: true
            });
            return;
        }
        this.#say({ message: 'Agregado a su pedido.' });
        this.#name('Agregado al pedido');
        const link = this.querySelector<HTMLElement>('[data-go-order]');
        if (link) link.hidden = false;
    }
}

const formatCentimetres = (millimetres: number): string =>
    `${(millimetres / 10).toLocaleString('es-AR')} cm`;

/** Registers the element once. */
export function defineProductView(): void {
    if (!customElements.get('product-view')) customElements.define('product-view', ProductView);
}
