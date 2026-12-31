import { EllipsisVertical } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useRef } from 'react';
import { Button } from './Button.tsx';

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
                <Button variant="ghost" aria-label={label} className="px-2">
                    <EllipsisVertical aria-hidden size={20} />
                </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    onCloseAutoFocus={() => {
                        const action = chosen.current;
                        chosen.current = undefined;
                        if (action !== undefined) setTimeout(action);
                    }}
                    className="z-30 min-w-52 rounded-lg border border-line bg-white p-1 shadow-lg"
                >
                    {actions.map(({ label: text, onSelect, isDangerous = false }) => (
                        <DropdownMenu.Item
                            key={text}
                            onSelect={() => {
                                chosen.current = onSelect;
                            }}
                            className={`cursor-pointer rounded-md px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-canvas ${isDangerous ? 'text-danger' : ''}`}
                        >
                            {text}
                        </DropdownMenu.Item>
                    ))}
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
