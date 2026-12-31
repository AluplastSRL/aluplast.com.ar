import type { ReactNode } from 'react';

/** Title of a page with its main action. */
export function PageHeader({
    title,
    description,
    back,
    action
}: {
    readonly title: string;
    readonly description?: ReactNode;
    /** Link to the list that contains this page. */
    readonly back?: ReactNode;
    readonly action?: ReactNode;
}) {
    return (
        <header className="mb-card flex flex-wrap items-start justify-between gap-4">
            <div>
                {back !== undefined && <p className="mb-2 text-label">{back}</p>}
                <h1 className="font-strong text-title">{title}</h1>
                {description !== undefined && <div className="mt-1 text-muted">{description}</div>}
            </div>
            {action}
        </header>
    );
}
