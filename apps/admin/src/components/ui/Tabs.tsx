import { Tabs as RadixTabs } from 'radix-ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';

export interface Tab<TId extends string> {
    readonly id: TId;
    readonly label: string;
    /** Marks that something in it is not saved yet. */
    readonly hasChanges?: boolean;
    readonly content: ReactNode;
}

/**
 * Parts of a page, one at a time. A part loads when it is opened and then stays, so what
 * somebody wrote is not lost by looking at another one.
 */
export function Tabs<TId extends string>({
    label,
    value,
    tabs,
    onChange
}: {
    readonly label: string;
    readonly value: TId;
    readonly tabs: readonly Tab<TId>[];
    readonly onChange: (id: TId) => void;
}) {
    const [opened, setOpened] = useState<ReadonlySet<TId>>(new Set([value]));
    if (!opened.has(value)) setOpened(new Set([...opened, value]));
    const list = useRef<HTMLDivElement>(null);
    // On a narrow screen the open one can be outside of the visible part of the list.
    // biome-ignore lint/correctness/useExhaustiveDependencies: it runs when another one opens
    useEffect(() => {
        const open = list.current?.querySelector<HTMLElement>('[data-state=active]');
        if (list.current && open)
            list.current.scrollLeft = open.offsetLeft - list.current.offsetLeft;
    }, [value]);
    return (
        <RadixTabs.Root
            value={value}
            onValueChange={(chosen) => {
                const tab = tabs.find(({ id }) => id === chosen);
                if (tab !== undefined) onChange(tab.id);
            }}
        >
            <RadixTabs.List
                ref={list}
                aria-label={label}
                className="mb-gap flex overflow-x-auto rounded-card border border-line bg-surface px-2 shadow-card"
            >
                {tabs.map(({ id, label: text, hasChanges = false }) => (
                    <RadixTabs.Trigger
                        key={id}
                        value={id}
                        className="-outline-offset-2 min-h-touch shrink-0 border-transparent border-b-2 px-4 font-emphasis text-label text-muted hover:text-ink data-[state=active]:border-primary data-[state=active]:text-primary"
                    >
                        {text}
                        {hasChanges && (
                            <>
                                <span aria-hidden> •</span>
                                <span className="sr-only"> (sin guardar)</span>
                            </>
                        )}
                    </RadixTabs.Trigger>
                ))}
            </RadixTabs.List>
            {tabs.map(({ id, content }) => (
                <RadixTabs.Content
                    key={id}
                    value={id}
                    forceMount
                    className="data-[state=inactive]:hidden"
                >
                    {(id === value || opened.has(id)) && content}
                </RadixTabs.Content>
            ))}
        </RadixTabs.Root>
    );
}
