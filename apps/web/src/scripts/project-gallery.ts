import { wrapIndex } from './carousel-position.ts';

/** Changes the large picture of the projects with the small ones or with the arrows. */
class ProjectGallery extends HTMLElement {
    #active = 0;
    #pictures: HTMLImageElement[] = [];
    #thumbs: HTMLButtonElement[] = [];

    connectedCallback(): void {
        this.#pictures = [...this.querySelectorAll<HTMLImageElement>('[data-picture]')];
        this.#thumbs = [...this.querySelectorAll<HTMLButtonElement>('[data-thumb]')];
        for (const [index, thumb] of this.#thumbs.entries()) {
            thumb.addEventListener('click', () => this.#show(index));
        }
        for (const button of this.querySelectorAll<HTMLButtonElement>('[data-step]')) {
            button.addEventListener('click', () =>
                this.#show(this.#active + Number(button.dataset.step))
            );
        }
    }

    #show(index: number): void {
        this.#active = wrapIndex({ index, total: this.#pictures.length });
        for (const [position, picture] of this.#pictures.entries()) {
            const isActive = position === this.#active;
            // Each large picture is assigned when it is first asked for.
            if (isActive && picture.dataset.src) {
                picture.srcset = picture.dataset.srcset ?? '';
                picture.src = picture.dataset.src;
                delete picture.dataset.src;
            }
            picture.toggleAttribute('data-active', isActive);
        }
        for (const [position, thumb] of this.#thumbs.entries()) {
            thumb.ariaPressed = String(position === this.#active);
        }
        const thumb = this.#thumbs[this.#active];
        thumb?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const link = this.querySelector<HTMLAnchorElement>('[data-title]');
        if (link && thumb) {
            link.textContent = thumb.dataset.thumb ?? '';
            link.href = thumb.dataset.href ?? '';
        }
    }
}

/** Registers the element once. */
export function defineProjectGallery(): void {
    if (!customElements.get('project-gallery')) {
        customElements.define('project-gallery', ProjectGallery);
    }
}
