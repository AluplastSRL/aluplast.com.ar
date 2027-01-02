/** Tells the menu that the page is not at its start, so it stops being transparent. */
export function markMovedPage(): void {
    const header = document.querySelector('.site-header');
    const mark = (): void => {
        header?.toggleAttribute('data-moved', window.scrollY > 8);
    };
    window.addEventListener('scroll', mark, { passive: true });
    mark();
    // A page opened halfway has its dark menu at once: only the later changes are gradual.
    requestAnimationFrame(() => {
        requestAnimationFrame(() => header?.setAttribute('data-ready', ''));
    });
}
