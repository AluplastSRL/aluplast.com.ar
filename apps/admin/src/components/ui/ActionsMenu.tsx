import { EllipsisVertical } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useRef } from 'react';
import { IconButton } from './Button.tsx';

export interface MenuAction {
    readonly label: string;
    readonly onSelect: () => void;
    readonly isDangerous?: boolean;
}

/** Actions of one row. `label` names the row for screen readers. */
export function ActionsMenu({
    label,
    actions
}: {
    readonly label: string;
    readonly actions: readonly MenuAction[];
}) {
    // The action waits until the menu gives the focus back, so a window knows its opener.
    const chosen = useRef<(() => void) | undefined>(undefined);
    return (
        <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
                <IconButton label={label} icon={EllipsisVertical} />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    onCloseAutoFocus={() => {
                        const action = chosen.current;
                        chosen.current = undefined;
                        if (action !== undefined) setTimeout(action);
                    }}
                    className="z-30 min-w-52 rounded-control border border-line bg-surface p-1 shadow-floating"
                >
                    {actions.map(({ label: text, onSelect, isDangerous = false }) => (
                        <DropdownMenu.Item
                            key={text}
                            onSelect={() => {
                                chosen.current = onSelect;
                            }}
                            className={`cursor-pointer rounded-control px-3 py-2.5 text-label outline-none data-[highlighted]:bg-hover ${isDangerous ? 'text-danger' : ''}`}
                        >
                            {text}
                        </DropdownMenu.Item>
                    ))}
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
