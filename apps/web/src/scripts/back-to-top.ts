import { acceptsMovement } from './movement.ts';

/** Part of the page that has to pass before the button appears. */
const SHOWN_FROM = 0.2;

/** Button that goes back to the start of the page, and takes the focus there. */
class BackToTop extends HTMLElement {
    #mark = (): void => {
        const { scrollHeight, clientHeight } = document.documentElement;
        const isFar = window.scrollY > (scrollHeight - clientHeight) * SHOWN_FROM;
        // In a page that is hardly longer than the screen it has no use.
        this.toggleAttribute('data-shown', isFar && window.scrollY > clientHeight / 2);
    };

    connectedCallback(): void {
        window.addEventListener('scroll', this.#mark, { passive: true });
        this.#mark();
        this.querySelector('button')?.addEventListener('click', () => {
            document.querySelector<HTMLElement>('#contenido')?.focus({ preventScroll: true });
            window.scrollTo({ top: 0, behavior: acceptsMovement() ? 'smooth' : 'auto' });
        });
    }

    disconnectedCallback(): void {
        window.removeEventListener('scroll', this.#mark);
    }
}

/** Registers the element once. */
export function defineBackToTop(): void {
    if (!customElements.get('back-to-top')) customElements.define('back-to-top', BackToTop);
}
