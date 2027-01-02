import { distanceTo, logoPlaceOf, wrapIndex } from './carousel-position.ts';
import { acceptsMovement } from './movement.ts';

/** Time that a logo takes to reach the centre, as `--time-slow`, plus two seconds to look at it. */
const TURN_MS = 900 + 2000;

/**
 * Moves the logos one place at a time. It waits while the strip is out of sight, under the mouse
 * or with the focus, and the button stops it for good. The logo that gets the focus goes to the
 * centre, because most of them are out of the screen.
 */
class PartnerCarousel extends HTMLElement {
    #active = 0;
    #logos: HTMLElement[] = [];
    #timer = 0;
    #isSeen = false;
    #observer: IntersectionObserver | null = null;

    connectedCallback(): void {
        const button = this.querySelector<HTMLButtonElement>('[data-toggle]');
        if (!button || this.dataset.moving === undefined || !acceptsMovement()) return;
        this.#logos = [...this.querySelectorAll<HTMLElement>('[data-logo]')];
        button.addEventListener('click', () => {
            const isPaused = this.toggleAttribute('data-paused');
            button.setAttribute(
                'aria-label',
                isPaused ? 'Reanudar el movimiento' : 'Pausar el movimiento'
            );
            for (const icon of button.querySelectorAll<HTMLElement>('[data-when]')) {
                icon.hidden = (icon.dataset.when === 'paused') !== isPaused;
            }
        });
        for (const [index, logo] of this.#logos.entries()) {
            // With the keyboard only: under a click the link would move away.
            logo.addEventListener('focusin', () => {
                if (logo.querySelector(':focus-visible')) this.#show(index);
            });
        }
        this.#observer = new IntersectionObserver((entries) => {
            this.#isSeen = entries.at(-1)?.isIntersecting ?? false;
        });
        this.#observer.observe(this);
        this.#timer = window.setInterval(() => this.#advance(), TURN_MS);
    }

    disconnectedCallback(): void {
        window.clearInterval(this.#timer);
        this.#observer?.disconnect();
    }

    #advance(): void {
        const list = this.querySelector('ul');
        const isWaiting =
            !this.#isSeen ||
            document.hidden ||
            this.hasAttribute('data-paused') ||
            list?.matches(':hover, :focus-within');
        if (!isWaiting) this.#show(this.#active + 1);
    }

    #show(next: number): void {
        const total = this.#logos.length;
        this.#active = wrapIndex({ index: next, total });
        for (const [index, logo] of this.#logos.entries()) {
            const distance = distanceTo({ index, active: this.#active, total });
            logo.style.setProperty('--distance', String(distance));
            logo.style.setProperty('--side', String(Math.sign(distance)));
            logo.dataset.place = logoPlaceOf({ distance, total });
        }
    }
}

/** Registers the element once. */
export function definePartnerCarousel(): void {
    if (!customElements.get('partner-carousel')) {
        customElements.define('partner-carousel', PartnerCarousel);
    }
}
