import { Button } from './Button.tsx';

/** Position in a list and the way to move between its pages. */
export function Pagination({
    page,
    pageSize,
    total,
    onChange
}: {
    readonly page: number;
    readonly pageSize: number;
    readonly total: number;
    readonly onChange: (page: number) => void;
}) {
    const pages = Math.max(1, Math.ceil(total / pageSize));
    // The list can get shorter while somebody is in its last page.
    const isOutside = page > pages;
    return (
        <nav
            aria-label="Páginas"
            className="flex flex-wrap items-center justify-between gap-3 text-label text-muted"
        >
            <p>
                {total === 1 ? '1 resultado' : `${total} resultados`}
                {pages > 1 && !isOutside && `. Página ${page} de ${pages}`}
            </p>
            {(pages > 1 || isOutside) && (
                <div className="flex gap-2">
                    <Button
                        variant="secondary"
                        disabled={page <= 1}
                        onClick={() => onChange(Math.min(page - 1, pages))}
                    >
                        Anterior
                    </Button>
                    <Button
                        variant="secondary"
                        disabled={page >= pages}
                        onClick={() => onChange(page + 1)}
                    >
                        Siguiente
                    </Button>
                </div>
            )}
        </nav>
    );
}
