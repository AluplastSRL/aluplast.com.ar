import { useId } from 'react';

/** How a page looks among the results of a search engine. */
export function SearchPreview({
    path,
    title,
    description
}: {
    readonly path: string | null;
    readonly title: string;
    /** `null` when there is no text to show. */
    readonly description: string | null;
}) {
    const id = useId();
    return (
        <section
            aria-labelledby={id}
            className="flex flex-col gap-1 rounded-control border border-line bg-canvas p-4"
        >
            <h3 id={id} className="mb-1 font-emphasis text-muted text-note">
                Así se va a ver en los buscadores
            </h3>
            {path !== null && <p className="break-all text-muted text-note">{path}</p>}
            <p className="break-words font-emphasis text-primary text-section leading-snug">
                {title === '' ? 'Falta el nombre' : title}
            </p>
            <p className="break-words text-label text-muted">
                {description ??
                    'Todavía no hay ningún texto para mostrar. Escriba la descripción o un resumen.'}
            </p>
        </section>
    );
}
