import type { ReactNode } from 'react';

/** Title of a page with its main action. */
export function PageHeader({
    title,
    description,
    action
}: {
    readonly title: string;
    readonly description?: string;
    readonly action?: ReactNode;
}) {
    return (
        <header className="mb-card flex flex-wrap items-start justify-between gap-4">
            <div>
                <h1 className="font-strong text-title">{title}</h1>
                {description !== undefined && <p className="mt-1 text-muted">{description}</p>}
            </div>
            {action}
        </header>
    );
}
