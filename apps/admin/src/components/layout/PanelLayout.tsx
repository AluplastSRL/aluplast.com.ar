import type { CurrentUserResponse } from '@repo/schemas';
import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleUserRound, LogOut, Menu } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { type ReactNode, useId, useState } from 'react';
import { signOut } from '../../features/session/session.ts';
import { describeError } from '../../lib/api-error.ts';
import { ROLE_LABELS } from '../../lib/labels.ts';
import { IconButton } from '../ui/Button.tsx';
import { useNotify } from '../ui/messages.tsx';
import { Logo } from './Logo.tsx';
import { navigationGroupsFor } from './navigation.ts';

const ITEM =
    'flex min-h-touch items-center gap-3 rounded-control px-3 text-label text-menu-muted transition-colors hover:bg-menu-hover hover:text-on-menu focus-visible:outline-on-menu aria-[current=page]:bg-menu-active aria-[current=page]:font-emphasis aria-[current=page]:text-on-menu lg:min-h-9';

/** Frame of every page with a session: menu, account and content. */
export function PanelLayout({
    user,
    onSignedOut,
    children
}: {
    readonly user: CurrentUserResponse;
    readonly onSignedOut: () => void;
    readonly children: ReactNode;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const close = () => setIsOpen(false);
    const menu = <SideMenu user={user} onNavigate={close} onSignedOut={onSignedOut} />;
    return (
        <div className="min-h-dvh lg:pl-sidebar">
            <a
                href="#contenido"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:p-3"
            >
                Ir al contenido
            </a>
            <aside className="fixed inset-y-0 left-0 hidden w-sidebar bg-menu lg:block">
                {menu}
            </aside>
            <header className="sticky top-0 z-20 flex items-center gap-3 border-line border-b bg-surface px-4 py-2 lg:hidden">
                <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
                    <Dialog.Trigger asChild>
                        <IconButton label="Abrir el menú" icon={Menu} />
                    </Dialog.Trigger>
                    <Dialog.Portal>
                        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
                        <Dialog.Content
                            aria-describedby={undefined}
                            className="fixed inset-y-0 left-0 z-50 w-sidebar max-w-[85vw] bg-menu"
                        >
                            <Dialog.Title className="sr-only">Menú</Dialog.Title>
                            {menu}
                        </Dialog.Content>
                    </Dialog.Portal>
                </Dialog.Root>
                <Logo />
            </header>
            <main
                id="contenido"
                tabIndex={-1}
                className="mx-auto max-w-page p-4 pb-16 outline-none sm:p-8 sm:pb-16"
            >
                {children}
            </main>
        </div>
    );
}

function SideMenu({
    user,
    onNavigate,
    onSignedOut
}: {
    readonly user: CurrentUserResponse;
    readonly onNavigate: () => void;
    readonly onSignedOut: () => void;
}) {
    const id = useId();
    const notify = useNotify();
    const leave = useMutation({
        mutationFn: signOut,
        onSuccess: onSignedOut,
        onError: (error) => notify(describeError({ error }))
    });
    return (
        <div className="flex h-full flex-col text-on-menu">
            <div className="m-3 flex justify-center rounded-control bg-surface px-3 py-3">
                <Logo />
            </div>
            <nav aria-label="Secciones" className="flex-1 overflow-y-auto px-3 pb-4">
                {navigationGroupsFor({ user }).map(({ title, items }) => (
                    <div key={title ?? 'first'} className="not-first:mt-4">
                        {title !== null && (
                            <p
                                id={`${id}-${title}`}
                                className="px-3 pb-1 font-strong text-menu-muted text-note uppercase tracking-wider"
                            >
                                {title}
                            </p>
                        )}
                        <ul
                            aria-labelledby={title === null ? undefined : `${id}-${title}`}
                            className="flex flex-col gap-0.5"
                        >
                            {items.map(({ label, to, icon: Icon }) => (
                                <li key={to}>
                                    <Link
                                        to={to}
                                        activeOptions={{ exact: to === '/' }}
                                        onClick={onNavigate}
                                        className={ITEM}
                                    >
                                        <Icon aria-hidden size={18} />
                                        {label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </nav>
            <div className="border-menu-active border-t p-3">
                <Link to="/mi-cuenta/" onClick={onNavigate} className={`${ITEM} py-2`}>
                    <CircleUserRound aria-hidden size={18} className="shrink-0" />
                    <span className="min-w-0">
                        <span className="block truncate font-emphasis text-on-menu">
                            {user.name}
                        </span>
                        <span className="block text-menu-muted text-note">
                            {ROLE_LABELS[user.role]}
                        </span>
                    </span>
                </Link>
                <button
                    type="button"
                    onClick={() => leave.mutate()}
                    disabled={leave.isPending}
                    className={`${ITEM} w-full`}
                >
                    <LogOut aria-hidden size={18} />
                    Salir
                </button>
            </div>
        </div>
    );
}
