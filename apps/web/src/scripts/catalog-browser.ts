import { formAddress } from './form-address.ts';
import { acceptsMovement } from './movement.ts';

/** Time without typing after which the search is made. */
const TYPING_MS = 350;

/** How the list is changed: `isTyped` while the visitor writes in the search. */
interface Change {
    readonly address: string;
    readonly isTyped?: boolean;
}

/** Brings the current category into its row, which can be longer than the screen. */
function showCurrent(): void {
    for (const rail of document.querySelectorAll('.rail')) {
        const current = rail.querySelector('[aria-current]');
        if (!current) continue;
        const [row, item] = [rail.getBoundingClientRect(), current.getBoundingClientRect()];
        rail.scrollLeft += item.left + item.width / 2 - (row.left + row.width / 2);
    }
}

/**
 * Filters the products without reloading the page. The server builds the same page as always and
 * only its filters and results are replaced. If anything fails, the browser goes to the address.
 */
class CatalogBrowser extends HTMLElement {
    #request: AbortController | null = null;
    #left = new AbortController();
    #loaded = location.pathname + location.search;
    /** Last address asked for, which may not have answered yet. */
    #asked = new URL(this.#loaded, location.href).href;
    #typing: ReturnType<typeof setTimeout> | undefined;
    /** The last address was written by the search, so the next letter replaces it. */
    #isSearching = false;

    connectedCallback(): void {
        this.#left = new AbortController();
        const { signal } = this.#left;
        showCurrent();
        this.#followForm();
        this.#followMenus(signal);
        this.#followSheet();
        this.addEventListener('click', (event) => {
            const link = (event.target as Element).closest<HTMLAnchorElement>('[data-browse]');
            if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            void this.#browse({ address: link.href });
        });
        // The address was changed without loading a page, so going back has to load it. A link to
        // a part of this page is also announced here, and changes nothing.
        window.addEventListener(
            'popstate',
            () => {
                if (location.pathname + location.search !== this.#loaded) location.reload();
            },
            { signal }
        );
    }

    disconnectedCallback(): void {
        clearTimeout(this.#typing);
        this.#left.abort();
        this.#request?.abort();
    }

    /** Every change of the bar asks for the list: the search, while the visitor writes. */
    #followForm(): void {
        const form = this.querySelector<HTMLFormElement>('[data-filters]');
        if (!form) return;
        const isSearch = (target: EventTarget | null) =>
            target instanceof HTMLInputElement && target.type === 'search';
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            void this.#browse({ address: this.#addressOf(form) });
        });
        form.addEventListener('change', (event) => {
            if (!isSearch(event.target)) void this.#browse({ address: this.#addressOf(form) });
        });
        form.addEventListener('input', (event) => {
            if (!isSearch(event.target)) return;
            clearTimeout(this.#typing);
            this.#typing = setTimeout(() => {
                const address = this.#addressOf(form);
                if (address === this.#asked) return;
                void this.#browse({ address, isTyped: true });
            }, TYPING_MS);
        });
    }

    /** One menu at a time, which closes with a click outside, with Escape or when leaving it. */
    #followMenus(signal: AbortSignal): void {
        document.addEventListener(
            'click',
            (event) => {
                const target = event.target as Element;
                const button = target.closest?.('[data-menu]');
                // The list was replaced with the click, and what was clicked is not there anymore.
                if (!target.isConnected || target.closest('[data-menu] ~ *')) return;
                this.#openMenu(
                    button?.getAttribute('aria-expanded') === 'true' ? null : (button?.id ?? null)
                );
            },
            { signal }
        );
        this.addEventListener('keydown', (event) => {
            const open = this.querySelector<HTMLElement>('[data-menu][aria-expanded="true"]');
            if (event.key !== 'Escape' || !open) return;
            this.#openMenu(null);
            open.focus();
        });
        this.addEventListener('focusout', ({ relatedTarget }) => {
            const open = this.querySelector('[data-menu][aria-expanded="true"]');
            if (open?.parentElement && this.#leaves({ part: open.parentElement, relatedTarget })) {
                this.#openMenu(null);
            }
        });
    }

    /** The sheet of a phone covers the page: the focus goes into it, and leaving it closes it. */
    #followSheet(): void {
        const sheet = this.querySelector<HTMLElement>('[popover]');
        const isOpen = (): boolean => this.querySelector(':popover-open') !== null;
        sheet?.addEventListener('toggle', () => {
            if (isOpen()) sheet.querySelector<HTMLElement>('button')?.focus();
        });
        sheet?.addEventListener('focusout', ({ relatedTarget }) => {
            if (isOpen() && this.#leaves({ part: sheet, relatedTarget })) sheet.hidePopover();
        });
    }

    /**
     * Whether the focus goes to another place of the page. Without a place, the window lost it or
     * the list is being replaced; a click in a text gives it for a moment to what contains it all.
     */
    #leaves({
        part,
        relatedTarget
    }: {
        readonly part: Element;
        readonly relatedTarget: EventTarget | null;
    }): boolean {
        return (
            relatedTarget instanceof Node &&
            !part.contains(relatedTarget) &&
            !relatedTarget.contains(part)
        );
    }

    get #search(): HTMLInputElement | null {
        return this.querySelector('[type="search"]');
    }

    #openMenu(id: string | null): void {
        for (const button of this.querySelectorAll('[data-menu]')) {
            button.setAttribute('aria-expanded', String(button.id === id));
        }
    }

    #addressOf(form: HTMLFormElement): string {
        return formAddress({ action: form.action, fields: new FormData(form) });
    }

    async #browse({ address, isTyped = false }: Change): Promise<void> {
        clearTimeout(this.#typing);
        this.#request?.abort();
        const request = new AbortController();
        this.#request = request;
        this.#asked = address;
        const written = this.#search?.value;
        this.ariaBusy = 'true';
        try {
            const response = await fetch(address, { signal: request.signal });
            if (!response.ok) throw new Error('Unexpected answer');
            const page = new DOMParser().parseFromString(await response.text(), 'text/html');
            if (request.signal.aborted) return;
            const change = () => this.#replace({ page, written });
            // While the visitor writes, or under the sheet, the movement would only get in the way.
            if (isTyped || this.querySelector(':popover-open')) change();
            else await this.#rearrange(change);
            if (request.signal.aborted) return;
            if (isTyped && this.#isSearching) history.replaceState(null, '', response.url);
            else history.pushState(null, '', response.url);
            this.#isSearching = isTyped;
            this.#loaded = location.pathname + location.search;
            this.#asked = response.url;
            this.ariaBusy = null;
        } catch {
            if (!request.signal.aborted) location.assign(address);
        }
    }

    #movement: ViewTransition | null = null;

    /** Makes a change in the list. Each product that stays moves to its new place. */
    async #rearrange(change: () => void): Promise<void> {
        if (typeof document.startViewTransition !== 'function' || !acceptsMovement()) {
            change();
            return;
        }
        const name = (prefix: string | null): void => {
            for (const card of this.querySelectorAll<HTMLElement>('[data-opens-photo]')) {
                card.style.viewTransitionName =
                    prefix === null ? '' : `${prefix}${card.dataset.opensPhoto}`;
            }
        };
        name('product-');
        const transition = document.startViewTransition(() => {
            change();
            name('product-');
        });
        // A hidden window skips the movement, and the change is made all the same.
        transition.ready.catch(() => undefined);
        this.#movement = transition;
        transition.finished
            .finally(() => {
                // Another change may have started meanwhile, and it needs the names.
                if (this.#movement === transition) name(null);
            })
            .catch(() => undefined);
        await transition.updateCallbackDone;
    }

    /** Puts the new parts in place, keeping the focus, the open menu and the position of each list. */
    #replace({
        page,
        written
    }: {
        readonly page: Document;
        /** What the search said when the page was asked for. */
        readonly written: string | undefined;
    }): void {
        const focused = document.activeElement;
        const hadFocus = this.contains(focused);
        const menu = this.querySelector('[data-menu][aria-expanded="true"]')?.id ?? null;
        const scrolls = new Map(
            [...this.querySelectorAll('[role="group"]')].map(({ id, scrollTop }) => [id, scrollTop])
        );
        for (const part of this.querySelectorAll<HTMLElement>('[data-part]')) {
            const fresh = page.querySelector(`[data-part="${part.dataset.part}"]`);
            if (fresh) part.replaceChildren(...fresh.childNodes);
        }
        this.#openMenu(menu);
        for (const list of this.querySelectorAll('[role="group"]')) {
            list.scrollTop = scrolls.get(list.id) ?? 0;
        }
        const search = this.#search;
        const answered = page.querySelector<HTMLInputElement>('[type="search"]');
        // The visitor may have gone on writing meanwhile. Spaces at the end are part of it.
        if (search && answered && search.value === written && written.trim() !== answered.value) {
            search.value = answered.value;
        }
        this.#showStart();
        const counts = [...this.querySelectorAll<HTMLElement>('[data-count]')];
        const count = counts.find((item) => item.getClientRects().length > 0) ?? counts[0];
        const status = this.querySelector('[role="status"]');
        if (status) status.textContent = count?.textContent ?? '';
        if (!hadFocus) return;
        const same = focused?.id ? document.getElementById(focused.id) : null;
        const target = same ?? count;
        if (!same && target) target.tabIndex = -1;
        target?.focus({ preventScroll: true });
    }

    /** A shorter list could leave the visitor under its end: it is seen from its first product. */
    #showStart(): void {
        const results = this.querySelector('[data-part="results"]');
        const bar = this.querySelector('[data-filters]');
        if (!results || !bar) return;
        if (results.getBoundingClientRect().top < bar.getBoundingClientRect().top) {
            results.scrollIntoView();
        }
    }
}

/** Registers the element once. */
export function defineCatalogBrowser(): void {
    if (!customElements.get('catalog-browser')) {
        customElements.define('catalog-browser', CatalogBrowser);
    }
}
