/** Marks the titles with the wide letter when they are about to be seen, so it is requested then. */
export function loadWideLetter(): void {
    const observer = new IntersectionObserver(
        (entries) => {
            for (const { isIntersecting, target } of entries) {
                if (!isIntersecting) continue;
                target.setAttribute('data-near', '');
                observer.unobserve(target);
            }
        },
        { rootMargin: '400px' }
    );
    for (const title of document.querySelectorAll('[data-wide]')) observer.observe(title);
}
