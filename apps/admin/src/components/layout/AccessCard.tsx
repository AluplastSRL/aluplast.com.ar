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
        <main className="grid min-h-dvh place-items-center bg-menu p-4">
            <div className="w-full max-w-access overflow-hidden rounded-window bg-surface shadow-window">
                <div className="flex justify-center border-line border-b bg-canvas p-card">
                    <Logo />
                </div>
                <div className="flex flex-col gap-card p-card sm:p-10">
                    <header className="flex flex-col gap-2">
                        <h1 className="font-strong text-title leading-tight">{title}</h1>
                        {description !== undefined && <Hint>{description}</Hint>}
                    </header>
                    {children}
                </div>
            </div>
        </main>
    );
}
