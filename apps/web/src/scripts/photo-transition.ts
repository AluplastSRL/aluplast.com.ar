/**
 * Marks the photo of the card that was opened, so the browser can turn it into the one of the next
 * page. Only one photo can have the mark: with two, the browser does not animate anything.
 */
export function markOpenedPhoto(): void {
    const named = new Set<HTMLElement>();
    const clear = (): void => {
        for (const element of named) element.style.viewTransitionName = '';
        named.clear();
    };
    const mark = ({ element, name }: { element: HTMLElement; name: string }): void => {
        element.style.viewTransitionName = name;
        named.add(element);
    };
    document.addEventListener('click', (event) => {
        // It opens somewhere else, and this page stays as it is.
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const card = (event.target as Element).closest?.('a')?.closest('[data-opens-photo]');
        const photo = card?.querySelector('img');
        if (!photo) return;
        clear();
        for (const element of document.querySelectorAll<HTMLElement>('.main-photo')) {
            mark({ element, name: 'none' });
        }
        mark({ element: photo, name: 'photo' });
    });
    // Going back can show this same page again, as it was left.
    window.addEventListener('pageshow', clear);
}
