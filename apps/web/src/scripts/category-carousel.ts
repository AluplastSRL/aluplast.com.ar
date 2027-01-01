import { distanceTo, wrapIndex } from './carousel-position.ts';

const SWIPE_PX = 40;

/**
 * Carousel with the active card in the centre and its neighbours at the sides. Without this
 * script the cards are a list that scrolls sideways.
 */
class CategoryCarousel extends HTMLElement {
    #active = 0;
    #cards: HTMLAnchorElement[] = [];
    #names: HTMLButtonElement[] = [];

    connectedCallback(): void {
        this.#cards = [...this.querySelectorAll<HTMLAnchorElement>('[data-card]')];
        this.#names = [...this.querySelectorAll<HTMLButtonElement>('[data-name]')];
        const stage = this.querySelector<HTMLElement>('[data-stage]');
        if (!stage || this.#cards.length < 2) return;

        for (const [index, card] of this.#cards.entries()) {
            card.addEventListener('click', (event) => {
                if (index === this.#active) return;
                event.preventDefault();
                this.#show(index);
            });
        }
        for (const [index, name] of this.#names.entries()) {
            name.addEventListener('click', () => this.#show(index));
        }
        for (const button of this.querySelectorAll<HTMLButtonElement>('[data-step]')) {
            button.addEventListener('click', () =>
                this.#show(this.#active + Number(button.dataset.step))
            );
        }
        stage.addEventListener('keydown', (event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (step === undefined) return;
            event.preventDefault();
            this.#show(this.#active + step);
            // The card that had the focus is now hidden from the keyboard.
            if (document.activeElement !== stage) this.#cards[this.#active]?.focus();
        });
        let start = 0;
        stage.addEventListener(
            'touchstart',
            (event) => {
                start = event.changedTouches[0]?.clientX ?? 0;
            },
            { passive: true }
        );
        stage.addEventListener('touchend', (event) => {
            const moved = (event.changedTouches[0]?.clientX ?? start) - start;
            if (Math.abs(moved) > SWIPE_PX) this.#show(this.#active + (moved < 0 ? 1 : -1));
        });

        this.dataset.ready = '';
        this.#show(0);
    }

    #show(index: number): void {
        const total = this.#cards.length;
        this.#active = wrapIndex({ index, total });
        for (const [position, card] of this.#cards.entries()) {
            const distance = distanceTo({ index: position, active: this.#active, total });
            card.style.setProperty('--distance', String(distance));
            card.dataset.place = ['active', 'near'][Math.abs(distance)] ?? 'far';
            card.tabIndex = distance === 0 ? 0 : -1;
            card.ariaHidden = String(distance !== 0);
        }
        for (const [position, name] of this.#names.entries()) {
            name.ariaPressed = String(position === this.#active);
        }
        const status = this.querySelector('[data-status]');
        if (status) status.textContent = `${this.#active + 1} / ${total}`;
        const live = this.querySelector('[data-live]');
        if (live) live.textContent = this.#cards[this.#active]?.dataset.card ?? '';
    }
}

/** Registers the element once. */
export function defineCategoryCarousel(): void {
    if (!customElements.get('category-carousel')) {
        customElements.define('category-carousel', CategoryCarousel);
    }
}
