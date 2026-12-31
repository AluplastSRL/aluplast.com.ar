import type { ReactNode } from 'react';
import { Hint } from '../ui/text.tsx';
import { Logo } from './Logo.tsx';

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
            <div className="w-full flex max-w-access flex-col gap-card rounded-card border border-line bg-surface p-card sm:p-10">
                <Logo />
                <header className="flex flex-col gap-2">
                    <h1 className="font-strong text-title">{title}</h1>
                    {description !== undefined && <Hint>{description}</Hint>}
                </header>
                {children}
            </div>
        </main>
    );
}
