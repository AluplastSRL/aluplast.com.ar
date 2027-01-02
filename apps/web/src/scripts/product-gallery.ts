import { wrapIndex } from './carousel-position.ts';
import { acceptsMovement } from './movement.ts';

/** Pixels that a finger has to move sideways to change the photo. */
const SWIPE = 45;

/** Whether a photo or a color is offered in a line: without lines of its own, in all of them. */
export const isOffered = ({ dataset }: HTMLElement, line: string | null): boolean =>
    line === null || dataset.lines === undefined || dataset.lines.split(' ').includes(line);

/** Large photo of a product, the small ones that change it and the window that shows it whole. */
export class ProductGallery {
    readonly #root: HTMLElement;
    readonly #viewer: HTMLDialogElement | null;
    /** What was chosen, which decides the photos that can be seen. */
    #line: string | null = null;
    #finishes: readonly string[] = [];

    constructor({ root }: { readonly root: HTMLElement }) {
        this.#root = root;
        this.#viewer = root.querySelector('[data-viewer]');
        root.addEventListener('click', (event) => this.#follow(event));
        this.#viewer?.addEventListener('keydown', ({ key }) => {
            if (key === 'ArrowLeft') this.#step(-1);
            if (key === 'ArrowRight') this.#step(1);
        });
        for (const area of root.querySelectorAll<HTMLElement>('.stage, [data-viewer] .frame')) {
            this.#followFinger(area);
        }
    }

    /** Leaves the photos of a line, and shows its own ones first. */
    chooseLine(line: string): void {
        if (line === this.#line) return;
        this.#line = line;
        const own = this.#offer().find(({ parentElement }) => parentElement?.dataset.lines);
        if (own) this.#show(own);
    }

    /** Adds the samples of the chosen colors, and shows the one that was just chosen. */
    chooseFinishes(finishes: readonly string[]): void {
        const added = finishes.find((id) => !this.#finishes.includes(id));
        this.#finishes = finishes;
        const sample = this.#offer().find(
            ({ parentElement }) => added !== undefined && parentElement?.dataset.finish === added
        );
        if (sample) this.#show(sample);
    }

    get #links(): HTMLAnchorElement[] {
        return [...this.#root.querySelectorAll<HTMLAnchorElement>('[data-picture]')];
    }

    get #offered(): HTMLAnchorElement[] {
        return this.#links.filter(({ parentElement }) => !parentElement?.hidden);
    }

    get #current(): HTMLAnchorElement | undefined {
        return this.#offered.find((link) => link.ariaCurrent === 'true');
    }

    /** Hides the photos that do not belong to what is chosen. */
    #offer(): HTMLAnchorElement[] {
        for (const { parentElement: item } of this.#links) {
            if (!item) continue;
            const { finish } = item.dataset;
            item.hidden =
                finish === undefined
                    ? !isOffered(item, this.#line)
                    : !this.#finishes.includes(finish);
        }
        const offered = this.#offered;
        // The same photos further down the page, which open the window.
        for (const opener of this.#root.querySelectorAll('#fotos [data-open-viewer]')) {
            const href = opener.getAttribute('href');
            const item = opener.closest('li');
            if (item) item.hidden = !offered.some((link) => link.getAttribute('href') === href);
        }
        const row = offered[0]?.closest('ul');
        if (row) row.hidden = offered.length < 2;
        const steps = this.#root.querySelector<HTMLElement>('[data-steps]');
        if (steps) steps.hidden = offered.length < 2;
        const shown = this.#current ?? offered[0];
        if (shown) this.#show(shown);
        return offered;
    }

    #follow(event: MouseEvent): void {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        const target = event.target as Element;
        const step = target.closest<HTMLElement>('[data-step]');
        if (step) {
            this.#step(Number(step.dataset.step));
            return;
        }
        const picture = target.closest<HTMLAnchorElement>('[data-picture]');
        const opener = target.closest<HTMLElement>('[data-open-viewer]');
        const copy = target.closest<HTMLElement>('[data-copy]');
        if (!picture && !opener && !copy) return;
        event.preventDefault();
        const chosen = picture ?? this.#offered[Number(copy?.dataset.copy)];
        if (picture || copy) {
            if (chosen) this.#show(chosen);
            return;
        }
        // The photos further down the page open the window in their own place.
        const href = opener?.getAttribute('href');
        const same = this.#offered.find((link) => link.getAttribute('href') === href);
        if (same && !opener?.closest('.stage')) this.#show(same);
        this.#open();
    }

    #followFinger(area: HTMLElement): void {
        let start: { x: number; y: number } | null = null;
        area.addEventListener(
            'touchstart',
            ({ touches }) => {
                const [finger] = touches;
                start =
                    finger && touches.length === 1
                        ? { x: finger.clientX, y: finger.clientY }
                        : null;
            },
            { passive: true }
        );
        area.addEventListener('touchend', (event) => {
            const [finger] = event.changedTouches;
            if (!start || !finger) return;
            const [x, y] = [finger.clientX - start.x, finger.clientY - start.y];
            start = null;
            if (Math.abs(x) < SWIPE || Math.abs(x) < Math.abs(y) * 1.5) return;
            // Otherwise the finger would also press the photo and open the window.
            event.preventDefault();
            this.#step(x < 0 ? 1 : -1);
        });
    }

    #step(step: number): void {
        const offered = this.#offered;
        if (offered.length < 2) return;
        const current = offered.findIndex((link) => link === this.#current);
        const next = offered[wrapIndex({ index: current + step, total: offered.length })];
        if (next) this.#show(next);
    }

    #show(link: HTMLAnchorElement): void {
        const main = this.#root.querySelector<HTMLImageElement>('.main');
        if (!main) return;
        const isOther = main.src !== link.href;
        const srcset = link.querySelector('img')?.srcset ?? '';
        const isSample = link.parentElement?.dataset.finish !== undefined;
        main.classList.toggle('sample', isSample);
        if (isOther) {
            main.srcset = srcset;
            main.src = link.href;
            main.closest('a')?.setAttribute('href', link.href);
            if (acceptsMovement()) main.animate([{ opacity: 0.2 }, { opacity: 1 }], 300);
        }
        main.alt = link.dataset.alt ?? '';
        for (const other of this.#links) {
            if (other === link) other.setAttribute('aria-current', 'true');
            else other.removeAttribute('aria-current');
        }
        showInRow(link);
        const offered = this.#offered;
        const index = offered.indexOf(link);
        const samples = offered.filter(({ parentElement }) => parentElement?.dataset.finish);
        const position =
            link.dataset.caption ?? `${index + 1} / ${offered.length - samples.length}`;
        for (const text of this.#root.querySelectorAll('[data-position]')) {
            if (text.textContent?.trim() !== position) text.textContent = position;
        }
        if (this.#viewer?.open) this.#fillViewer();
    }

    #open(): void {
        if (!this.#viewer || this.#viewer.open) return;
        this.#viewer.showModal();
        this.#fillViewer();
    }

    /** Puts the current photo in the window, with a copy of the small ones. */
    #fillViewer(): void {
        const whole = this.#viewer?.querySelector<HTMLImageElement>('[data-whole]');
        const row = this.#viewer?.querySelector('[data-viewer-shots]');
        const current = this.#current;
        if (!whole || !row || !current) return;
        if (whole.src !== current.href) {
            whole.srcset = current.querySelector('img')?.srcset ?? '';
            whole.src = current.href;
        }
        whole.alt = current.dataset.alt ?? '';
        const offered = this.#offered;
        const signature = offered.map(({ href }) => href).join(' ');
        if ((row as HTMLElement).dataset.signature !== signature) {
            (row as HTMLElement).dataset.signature = signature;
            row.replaceChildren(
                ...offered.map((link, index) => {
                    const item = link.parentElement?.cloneNode(true) as HTMLElement;
                    const copy = item.querySelector<HTMLElement>('a');
                    delete copy?.dataset.picture;
                    if (copy) copy.dataset.copy = String(index);
                    return item;
                })
            );
        }
        for (const copy of row.querySelectorAll<HTMLElement>('[data-copy]')) {
            const isCurrent = offered[Number(copy.dataset.copy)] === current;
            if (isCurrent) {
                copy.setAttribute('aria-current', 'true');
                showInRow(copy);
            } else copy.removeAttribute('aria-current');
        }
    }
}

/** Brings a small photo into its row without moving the page. */
function showInRow(link: HTMLElement): void {
    const row = link.closest('ul');
    const item = link.parentElement;
    if (!row || !item) return;
    const [box, own] = [row.getBoundingClientRect(), item.getBoundingClientRect()];
    if (own.left < box.left) row.scrollLeft += own.left - box.left - own.width / 2;
    if (own.right > box.right) row.scrollLeft += own.right - box.right + own.width / 2;
}
