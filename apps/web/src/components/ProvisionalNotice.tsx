/** Notice that marks the page as a technical placeholder. Rendered on the server only. */
export function ProvisionalNotice() {
    return (
        <p className="border border-neutral-400 border-dashed p-4 text-neutral-700">
            Página provisoria de arranque técnico. El diseño y los contenidos todavía no están
            aprobados.
        </p>
    );
}
