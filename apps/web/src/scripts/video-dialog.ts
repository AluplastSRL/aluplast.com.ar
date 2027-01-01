interface PlayerSource {
    readonly source: string;
    readonly name: string;
}

/** Player of a video platform. */
function createFrame({ source, name }: PlayerSource): HTMLIFrameElement {
    const player = document.createElement('iframe');
    player.src = `${source}?autoplay=1`;
    player.title = name;
    player.allow = 'autoplay; fullscreen; picture-in-picture';
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    return player;
}

/** Player of the browser, for a video uploaded in the panel. */
function createFilePlayer({ source, name }: PlayerSource): HTMLVideoElement {
    const player = document.createElement('video');
    player.src = source;
    player.controls = true;
    player.autoplay = true;
    player.ariaLabel = name;
    return player;
}

/**
 * Link to a video that opens it in a window of the page. The player is requested when it opens
 * and removed when it closes, so it neither loads nor keeps playing without being seen.
 */
class VideoDialog extends HTMLElement {
    connectedCallback(): void {
        const link = this.querySelector('a');
        const dialog = this.querySelector('dialog');
        const frame = this.querySelector('[data-frame]');
        const source = this.dataset.embed;
        if (!link || !dialog || !frame || !source) return;
        link.addEventListener('click', (event) => {
            // With a modifier key, the visitor wants the link itself.
            if (event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            const name = this.dataset.name ?? 'Video';
            const isFile = this.dataset.player === 'file';
            frame.replaceChildren(
                isFile ? createFilePlayer({ source, name }) : createFrame({ source, name })
            );
            dialog.showModal();
        });
        dialog.addEventListener('close', () => frame.replaceChildren());
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
    }
}

/** Registers the element once. */
export function defineVideoDialog(): void {
    if (!customElements.get('video-dialog')) customElements.define('video-dialog', VideoDialog);
}
