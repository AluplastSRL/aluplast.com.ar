import type { CurrentUserResponse } from '@repo/schemas';
import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleUserRound, LogOut, Menu } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { type ReactNode, useState } from 'react';
import logoUrl from '../../assets/logo.png';
import { signOut } from '../../features/session/session.ts';
import { describeError } from '../../lib/api-error.ts';
import { ROLE_LABELS } from '../../lib/labels.ts';
import { Button } from '../ui/Button.tsx';
import { useNotify } from '../ui/messages.tsx';
import { navigationFor } from './navigation.ts';

const ITEM =
    'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-black/5 aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-brand';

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
        <div className="min-h-dvh lg:pl-64">
            <a
                href="#contenido"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3"
            >
                Ir al contenido
            </a>
            <aside className="fixed inset-y-0 left-0 hidden w-64 border-line border-r bg-white lg:block">
                {menu}
            </aside>
            <header className="sticky top-0 z-20 flex items-center gap-3 border-line border-b bg-white px-4 py-2 lg:hidden">
                <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
                    <Dialog.Trigger asChild>
                        <Button variant="ghost" aria-label="Abrir el menú" className="px-2">
                            <Menu aria-hidden size={22} />
                        </Button>
                    </Dialog.Trigger>
                    <Dialog.Portal>
                        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
                        <Dialog.Content
                            aria-describedby={undefined}
                            className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white"
                        >
                            <Dialog.Title className="sr-only">Menú</Dialog.Title>
                            {menu}
                        </Dialog.Content>
                    </Dialog.Portal>
                </Dialog.Root>
                <img src={logoUrl} alt="Aluplast" width={550} height={128} className="h-7 w-auto" />
            </header>
            <main
                id="contenido"
                tabIndex={-1}
                className="mx-auto max-w-6xl p-4 outline-none sm:p-8"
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
    const notify = useNotify();
    const leave = useMutation({
        mutationFn: signOut,
        onSuccess: onSignedOut,
        onError: (error) => notify(describeError({ error }))
    });
    return (
        <div className="flex h-full flex-col gap-6 overflow-y-auto p-4">
            <img
                src={logoUrl}
                alt="Aluplast"
                width={550}
                height={128}
                className="mx-3 mt-2 h-auto w-40"
            />
            <nav aria-label="Secciones" className="flex-1">
                <ul className="flex flex-col gap-1">
                    {navigationFor({ user }).map(({ label, to, icon: Icon }) => (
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
            </nav>
            <div className="border-line border-t pt-4">
                <Link to="/mi-cuenta/" onClick={onNavigate} className={`${ITEM} py-2`}>
                    <CircleUserRound aria-hidden size={18} className="shrink-0" />
                    <span className="min-w-0">
                        <span className="block truncate font-medium">{user.name}</span>
                        <span className="block text-muted text-xs">{ROLE_LABELS[user.role]}</span>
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
