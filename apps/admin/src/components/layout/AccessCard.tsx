import type { ReactNode } from 'react';
import logoUrl from '../../assets/logo.png';

/** Frame of the pages without a session. */
export function AccessCard({
    title,
    description,
    children
}: {
    readonly title: string;
    readonly description?: string;
    readonly children: ReactNode;
}) {
    return (
        <main className="grid min-h-dvh place-items-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 sm:p-10">
                <img
                    src={logoUrl}
                    alt="Aluplast"
                    width={550}
                    height={128}
                    className="mb-8 h-auto w-48"
                />
                <h1 className="font-semibold text-xl">{title}</h1>
                {description !== undefined && (
                    <p className="mt-2 text-muted text-sm">{description}</p>
                )}
                <div className="mt-6">{children}</div>
            </div>
        </main>
    );
}
