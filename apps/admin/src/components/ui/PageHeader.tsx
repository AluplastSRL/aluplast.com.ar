import type { ReactNode } from 'react';

/** Title of a page with its state and its main actions. */
export function PageHeader({
    title,
    description,
    back,
    status,
    action
}: {
    readonly title: string;
    readonly description?: ReactNode;
    /** Link to the list that contains this page. */
    readonly back?: ReactNode;
    /** Badge next to the title. */
    readonly status?: ReactNode;
    readonly action?: ReactNode;
}) {
    return (
        <header className="mb-card flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
                {back !== undefined && <p className="mb-2 text-label">{back}</p>}
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="min-w-0 break-words font-strong text-title leading-tight">
                        {title}
                    </h1>
                    {status}
                </div>
                {description !== undefined && (
                    <div className="mt-1.5 text-label text-muted">{description}</div>
                )}
            </div>
            {action}
        </header>
    );
}
