import { countUnits, type OrderLine, parseOrder } from '../lib/order.ts';
import { acceptsMovement } from './movement.ts';

const KEY = 'aluplast-pedido';
const ATTEMPT_KEY = 'aluplast-pedido-envio';
const CHANGE = 'aluplast:order';

/** Products of the order kept in this browser. There are never personal data here. */
export function readOrder(): readonly OrderLine[] {
    try {
        return parseOrder({ saved: localStorage.getItem(KEY) });
    } catch {
        return [];
    }
}

/** Saves the order and tells the rest of the page. False if the browser does not allow it. */
export function saveOrder({ lines }: { readonly lines: readonly OrderLine[] }): boolean {
    try {
        localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
        return false;
    }
    window.dispatchEvent(new Event(CHANGE));
    return true;
}

/** Calls back when the order changes, here or in another window of the site. */
export function watchOrder({
    onChange,
    signal
}: {
    readonly onChange: () => void;
    readonly signal: AbortSignal;
}): void {
    window.addEventListener(CHANGE, onChange, { signal });
    // The order is read again when going back to a page that the browser kept.
    window.addEventListener('pageshow', onChange, { signal });
    window.addEventListener(
        'storage',
        ({ key }) => {
            if (key === KEY || key === null) onChange();
        },
        { signal }
    );
}

let attempt: string | null = null;

/**
 * Key of the order being sent. It is kept until the order arrives, also if the page is loaded
 * again or another window sends it: repeating it never duplicates the order.
 */
export function attemptKey(): string {
    try {
        attempt = localStorage.getItem(ATTEMPT_KEY) ?? attempt ?? newKey();
        localStorage.setItem(ATTEMPT_KEY, attempt);
    } catch {
        attempt ??= newKey();
    }
    return attempt;
}

/** Forgets the key: its order arrived, so the next one is another. */
export function endAttempt(): void {
    attempt = null;
    try {
        localStorage.removeItem(ATTEMPT_KEY);
    } catch {
        // Without storage there was nothing else to forget.
    }
}

/** A page without `https` has no `randomUUID`. */
function newKey(): string {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const text = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return text.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** Number of units next to the link to the order. */
class OrderCount extends HTMLElement {
    #left = new AbortController();

    connectedCallback(): void {
        this.#left = new AbortController();
        let shown: number | null = null;
        const show = () => {
            const units = countUnits({ lines: readOrder() });
            // Something was added in this page: the number calls the attention once.
            if (shown !== null && units > shown && acceptsMovement()) {
                this.animate([{ scale: 1 }, { scale: 1.45 }, { scale: 1 }], 400);
            }
            shown = units;
            this.hidden = units === 0;
            this.textContent = units > 99 ? '99+' : String(units);
        };
        watchOrder({ onChange: show, signal: this.#left.signal });
        show();
    }

    disconnectedCallback(): void {
        this.#left.abort();
    }
}

/** Registers the element once. */
export function defineOrderCount(): void {
    if (!customElements.get('order-count')) customElements.define('order-count', OrderCount);
}
