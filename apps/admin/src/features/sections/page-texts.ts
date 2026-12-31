/** Explains the address of something that has its own page. */
export const pageAddressHint = ({ path }: { readonly path: string }): string =>
    `Último tramo de la página: ${path}. Si ya se publicó, la dirección anterior redirige a la nueva.`;

/** What is said of a branch that is not among the loaded ones. */
export const unknownBranch = ({
    isPending,
    isError
}: {
    readonly isPending: boolean;
    readonly isError: boolean;
}): string => {
    if (isPending) return 'Cargando…';
    return isError ? 'No se pudo cargar' : 'En la papelera';
};
