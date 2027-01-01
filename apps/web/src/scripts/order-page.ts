import {
    countUnits,
    explainProblem,
    MAX_QUANTITY,
    type OrderLine,
    removeSent,
    toCustomer,
    toOrderItems
} from '../lib/order.ts';
import { attemptKey, endAttempt, readOrder, saveOrder, watchOrder } from './order-store.ts';

const TIMEOUT_MS = 20_000;

type Step = 'products' | 'details' | 'sent';

/** Page of the order: products, details of the customer and receipt. */
class OrderPage extends HTMLElement {
    #left = new AbortController();
    #step: Step = 'products';
    #isSending = false;
    /** Units that were added while the order was being sent. */
    #leftAfterSending = 0;
    /** Products that have a row now, whatever their quantity. */
    #drawn = '';

    connectedCallback(): void {
        this.#left = new AbortController();
        watchOrder({ onChange: () => this.#draw(), signal: this.#left.signal });
        this.#find('[data-next]').addEventListener('click', () => this.#go('details'));
        this.#find('[data-back]').addEventListener('click', () => this.#go('products'));
        this.#find('form').addEventListener('submit', (event) => {
            event.preventDefault();
            void this.#send(event.target as HTMLFormElement);
        });
        this.#find('form').addEventListener('input', (event) => {
            (event.target as HTMLElement).removeAttribute('aria-invalid');
        });
        this.dataset.ready = '';
        this.#draw();
    }

    disconnectedCallback(): void {
        this.#left.abort();
    }

    #find<TElement extends HTMLElement = HTMLElement>(selector: string): TElement {
        const element = this.querySelector<TElement>(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        return element;
    }

    #go(step: Step): void {
        this.#step = step;
        this.#leftAfterSending = step === 'sent' ? countUnits({ lines: readOrder() }) : 0;
        this.#draw();
        this.#find(`[data-step="${step}"] h2`).focus();
    }

    #draw(): void {
        const lines = readOrder();
        // After sending, a new product starts another order.
        const isOther = this.#step === 'sent' && countUnits({ lines }) !== this.#leftAfterSending;
        if (isOther || (lines.length === 0 && this.#step === 'details')) this.#step = 'products';
        for (const section of this.querySelectorAll<HTMLElement>('[data-step]')) {
            section.hidden = section.dataset.step !== this.#step;
        }
        for (const mark of this.querySelectorAll<HTMLElement>('[data-mark]')) {
            if (mark.dataset.mark === this.#step) mark.setAttribute('aria-current', 'step');
            else mark.removeAttribute('aria-current');
        }
        this.#find('[data-empty]').hidden = lines.length > 0;
        this.#find('[data-summary]').hidden = lines.length === 0 || this.#step === 'sent';
        this.#find('[data-next]').hidden = this.#step !== 'products';
        this.#find('[data-send]').hidden = this.#step !== 'details';
        this.#find('[data-back]').hidden = this.#step !== 'details';
        this.#find('[data-units]').textContent = String(countUnits({ lines }));
        // The rows stay while only a quantity changes, so nobody loses the control in use.
        const essence = JSON.stringify(lines.map(({ quantity: _, ...line }) => line));
        const list = this.#find('[data-lines]');
        if (essence !== this.#drawn) {
            list.replaceChildren(...lines.map((line, index) => this.#drawLine({ line, index })));
            this.#drawn = essence;
        }
        for (const [index, { quantity }] of lines.entries()) {
            const row = list.children[index];
            const input = row?.querySelector('input');
            if (input) input.value = String(quantity);
            row?.querySelector('[data-add="-1"]')?.toggleAttribute('disabled', quantity === 1);
        }
    }

    #drawLine({ line, index }: { readonly line: OrderLine; readonly index: number }): Node {
        const template = this.#find<HTMLTemplateElement>('template');
        const row = template.content.cloneNode(true) as DocumentFragment;
        const { name, slug, image } = line.product;
        const find = <TElement extends HTMLElement>(selector: string) =>
            row.querySelector(selector) as TElement;
        const link = find<HTMLAnchorElement>('[data-name]');
        link.textContent = name;
        link.href = `${this.dataset.products}${encodeURIComponent(slug)}/`;
        find('[data-chosen]').textContent = line.summary.join(', ');
        const picture = find<HTMLImageElement>('img');
        if (image?.startsWith('http')) picture.src = image;
        else picture.hidden = true;

        const quantity = find<HTMLInputElement>('input');
        quantity.ariaLabel = `Cantidad de ${name}`;
        quantity.addEventListener('change', () =>
            this.#change({ index, quantity: Number(quantity.value) })
        );
        for (const button of row.querySelectorAll<HTMLButtonElement>('[data-add]')) {
            const step = Number(button.dataset.add);
            button.ariaLabel = `${step > 0 ? 'Agregar' : 'Quitar'} uno de ${name}`;
            button.addEventListener('click', () => {
                this.#change({ index, quantity: Number(quantity.value) + step });
                if (button.disabled) quantity.focus();
            });
        }
        const remove = find<HTMLButtonElement>('[data-remove]');
        remove.ariaLabel = `Quitar ${name} del pedido`;
        remove.addEventListener('click', () => {
            saveOrder({ lines: readOrder().filter((_, position) => position !== index) });
            this.#say(`Se quitó ${name}.`);
            this.#find('[data-step="products"] h2').focus();
        });
        return row;
    }

    #change({ index, quantity }: { readonly index: number; readonly quantity: number }): void {
        const whole = Math.min(Math.max(Math.trunc(quantity) || 1, 1), MAX_QUANTITY);
        const lines = readOrder().map((line, position) =>
            position === index ? { ...line, quantity: whole } : line
        );
        saveOrder({ lines });
        this.#say(`Cantidad: ${whole}.`);
    }

    #say(message: string): void {
        this.#find('[role="status"]').textContent = message;
    }

    async #send(form: HTMLFormElement): Promise<void> {
        const lines = readOrder();
        if (this.#isSending || lines.length === 0) return;
        const fields = new FormData(form);
        const message = String(fields.get('message') ?? '').trim();
        const order = {
            site: 'institutional',
            customer: toCustomer({ fields }),
            items: toOrderItems({ lines }),
            message: message === '' ? null : message,
            website: String(fields.get('website') ?? '')
        };
        this.#isSending = true;
        this.ariaBusy = 'true';
        this.#find('[data-problem]').textContent = '';
        this.#say('Enviando el pedido.');
        const send = () =>
            post({
                url: this.dataset.endpoint ?? '',
                data: { ...order, idempotencyKey: attemptKey() }
            });
        let { status, body } = await send();
        if (status === 409) {
            // An earlier attempt did arrive, with other content: this one is another order.
            endAttempt();
            ({ status, body } = await send());
        }
        this.#isSending = false;
        this.ariaBusy = null;
        this.#say('');
        if (status === 200) {
            const reference = (body as { readonly reference?: unknown } | null)?.reference;
            this.#find('[data-reference]').textContent = String(reference ?? '');
            form.reset();
            endAttempt();
            const left = removeSent({ lines: readOrder(), sent: lines });
            saveOrder({ lines: left });
            this.#go('sent');
            return;
        }
        this.#showProblem({ form, lines, problem: explainProblem({ status, body }) });
    }

    #showProblem({
        form,
        lines,
        problem
    }: {
        readonly form: HTMLFormElement;
        /** Products as they were sent: the order may have changed since. */
        readonly lines: readonly OrderLine[];
        readonly problem: ReturnType<typeof explainProblem>;
    }): void {
        if (problem.line !== null) {
            this.#go('products');
            const sent = JSON.stringify(lines[problem.line]);
            const index = readOrder().findIndex((line) => JSON.stringify(line) === sent);
            const row = this.#find('[data-lines]').children[index];
            const note = row?.querySelector<HTMLElement>('[data-row-problem]');
            if (note) {
                note.textContent = problem.message;
                note.focus();
                return;
            }
        }
        const field = form.querySelector<HTMLElement>(`[name="${problem.field}"]`);
        const label = field?.closest('label')?.querySelector('span')?.textContent;
        const text = label ? `${label}: revise este dato.` : problem.message;
        this.#find('[data-problem]').textContent = text;
        field?.setAttribute('aria-invalid', 'true');
        field?.focus();
    }
}

async function post({
    url,
    data
}: {
    readonly url: string;
    readonly data: object;
}): Promise<{ readonly status: number | null; readonly body: unknown }> {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(data),
            signal: AbortSignal.timeout(TIMEOUT_MS)
        });
        return { status: response.status, body: await response.json().catch(() => null) };
    } catch {
        return { status: null, body: null };
    }
}

/** Registers the element once. */
export function defineOrderPage(): void {
    if (!customElements.get('order-page')) customElements.define('order-page', OrderPage);
}
