import { acceptsMovement } from './movement.ts';

/**
 * Background video of a section. It is downloaded when the section is about to be seen, only if
 * the visitor accepts movement and has not asked to save data, and it can always be paused.
 */
class CoverVideo extends HTMLElement {
    #observer: IntersectionObserver | null = null;

    connectedCallback(): void {
        const video = this.querySelector('video');
        const button = this.parentElement?.querySelector<HTMLButtonElement>('[data-cover-toggle]');
        if (!video || !button) return;
        const show = (): void => {
            button.setAttribute(
                'aria-label',
                video.paused ? 'Reproducir el video de fondo' : 'Pausar el video de fondo'
            );
            for (const icon of button.querySelectorAll<HTMLElement>('[data-when]')) {
                icon.hidden = (icon.dataset.when === 'paused') !== video.paused;
            }
        };
        video.addEventListener('play', show);
        video.addEventListener('pause', show);
        button.addEventListener('click', () => {
            if (video.paused) void video.play();
            else video.pause();
        });
        button.hidden = false;
        show();
        const { connection } = navigator as Navigator & {
            readonly connection?: { readonly saveData?: boolean };
        };
        if (!acceptsMovement() || connection?.saveData) return;
        this.#observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
                this.#observer?.disconnect();
                // A browser may refuse to start it: the picture stays and the button still works.
                video.play().catch(show);
            },
            { rootMargin: '25%' }
        );
        this.#observer.observe(this);
    }

    disconnectedCallback(): void {
        this.#observer?.disconnect();
    }
}

/** Registers the element once. */
export function defineCoverVideo(): void {
    if (!customElements.get('cover-video')) customElements.define('cover-video', CoverVideo);
}
