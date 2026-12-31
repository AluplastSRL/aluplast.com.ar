/** Title of the browser tab for one page. */
export function pageTitle({ title }: { readonly title: string }) {
    return { meta: [{ title: `${title} | Administración Aluplast` }] };
}
