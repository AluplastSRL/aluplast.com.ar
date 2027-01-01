import { formAddress } from './form-address.ts';

/**
 * Filters the products without reloading the page. The server builds the same page as always and
 * only its search, filters and results are replaced. If anything fails, the browser goes to the address.
 */
class CatalogBrowser extends HTMLElement {
    #request: AbortController | null = null;
    #left = new AbortController();
    #loaded = location.pathname + location.search;

    connectedCallback(): void {
        this.#left = new AbortController();
        const { signal } = this.#left;
        const toggle = this.querySelector<HTMLButtonElement>('[data-toggle]');
        toggle?.addEventListener('click', () => {
            toggle.ariaExpanded = String(toggle.ariaExpanded !== 'true');
        });
        this.addEventListener('change', (event) => {
            const form = (event.target as HTMLInputElement).form;
            if (form?.matches('[data-filters]')) void this.#browse(this.#addressOf(form));
        });
        this.addEventListener('click', (event) => {
            const link = (event.target as Element).closest<HTMLAnchorElement>('[data-browse]');
            if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            void this.#browse(link.href);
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
        this.dataset.ready = '';
    }

    disconnectedCallback(): void {
        this.#left.abort();
        this.#request?.abort();
    }

    #addressOf(form: HTMLFormElement): string {
        return formAddress({ action: form.action, fields: new FormData(form) });
    }

    async #browse(address: string): Promise<void> {
        this.#request?.abort();
        const request = new AbortController();
        this.#request = request;
        this.ariaBusy = 'true';
        try {
            const response = await fetch(address, { signal: request.signal });
            if (!response.ok) throw new Error('Unexpected answer');
            const page = new DOMParser().parseFromString(await response.text(), 'text/html');
            if (request.signal.aborted) return;
            this.#replace(page);
            history.pushState(null, '', response.url);
            this.#loaded = location.pathname + location.search;
            this.ariaBusy = null;
        } catch {
            if (!request.signal.aborted) location.assign(address);
        }
    }

    /** Puts the new parts in place, keeping the focus and the position of each list. */
    #replace(page: Document): void {
        const focused = document.activeElement;
        const hadFocus = this.contains(focused);
        const scrolls = [...this.querySelectorAll('fieldset > div')].map((list) => list.scrollTop);
        for (const part of document.querySelectorAll<HTMLElement>('[data-part]')) {
            const fresh = page.querySelector(`[data-part="${part.dataset.part}"]`);
            if (fresh) part.replaceChildren(...fresh.childNodes);
        }
        for (const [index, list] of this.querySelectorAll('fieldset > div').entries()) {
            list.scrollTop = scrolls[index] ?? 0;
        }
        const count = this.querySelector<HTMLElement>('[data-count]');
        const status = this.querySelector('[role="status"]');
        if (status) status.textContent = count?.textContent ?? '';
        if (!hadFocus) return;
        const same = focused?.id ? document.getElementById(focused.id) : null;
        const target = same ?? count;
        if (!same && target) target.tabIndex = -1;
        target?.focus({ preventScroll: true });
    }
}

/** Registers the element once. */
export function defineCatalogBrowser(): void {
    if (!customElements.get('catalog-browser')) {
        customElements.define('catalog-browser', CatalogBrowser);
    }
}
