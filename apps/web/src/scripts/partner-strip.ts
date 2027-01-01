/** Stops and resumes the strips of logos, for who cannot read while something moves. */
class PartnerStrip extends HTMLElement {
    connectedCallback(): void {
        const button = this.querySelector<HTMLButtonElement>('[data-toggle]');
        if (!button || this.dataset.moving === undefined) return;
        button.addEventListener('click', () => {
            const isPaused = this.toggleAttribute('data-paused');
            button.textContent = isPaused ? 'Reanudar el movimiento' : 'Pausar el movimiento';
        });
        this.dataset.ready = '';
    }
}

/** Registers the element once. */
export function definePartnerStrip(): void {
    if (!customElements.get('partner-strip')) customElements.define('partner-strip', PartnerStrip);
}
