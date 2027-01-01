/**
 * Background video of the cover. It is downloaded only if the visitor accepts movement and has
 * not asked to save data, and it can always be paused.
 */
class CoverVideo extends HTMLElement {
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
        const prefersStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
        // A browser may refuse to start it: the picture stays and the button still works.
        if (!prefersStill && !connection?.saveData) video.play().catch(show);
    }
}

/** Registers the element once. */
export function defineCoverVideo(): void {
    if (!customElements.get('cover-video')) customElements.define('cover-video', CoverVideo);
}
