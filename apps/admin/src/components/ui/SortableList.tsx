import { AutoScroller, Feedback, PointerSensor } from '@dnd-kit/dom';
import { RestrictToElement } from '@dnd-kit/dom/modifiers';
import { DragDropProvider } from '@dnd-kit/react';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { moveItem } from '../../lib/order.ts';
import { IconButton } from './Button.tsx';

/**
 * A row is as wide as its list, so keeping it inside only lets it go up and down. Its place
 * in the page does not change while it is dragged, so its parent is always the list.
 */
const INSIDE_THE_LIST = RestrictToElement.configure({
    element: ({ source }) => source?.element?.parentElement ?? null
});

export interface SortableItem {
    readonly id: string;
    readonly label: string;
    readonly picture?: ReactNode;
    /** Extra data next to the name. */
    readonly detail?: ReactNode;
    /** Buttons of the row, besides the ones that move it. */
    readonly actions?: ReactNode;
}

/**
 * List that is sorted by dragging or with buttons. The buttons are the way for the keyboard
 * and screen readers, so the handle is only for the pointer.
 */
export function SortableList({
    label,
    items,
    isDisabled = false,
    onSort
}: {
    readonly label: string;
    readonly items: readonly SortableItem[];
    readonly isDisabled?: boolean;
    /** Receives every id in the new order. */
    readonly onSort: (ids: readonly string[]) => void;
}) {
    const [announcement, setAnnouncement] = useState('');
    // Until a drag ends, the page shows an order that `items` does not have yet.
    const isDragging = useRef(false);
    const move = ({ from, to }: { readonly from: number; readonly to: number }): void => {
        const item = items[from];
        if (item === undefined || to < 0 || to >= items.length || from === to) return;
        setAnnouncement(`${item.label}: posición ${to + 1} de ${items.length}`);
        onSort(moveItem({ items: items.map(({ id }) => id), from, to }));
    };
    return (
        <DragDropProvider
            sensors={[PointerSensor]}
            plugins={[AutoScroller, Feedback]}
            modifiers={[INSIDE_THE_LIST]}
            onDragStart={() => {
                isDragging.current = true;
            }}
            onDragEnd={({ canceled, operation: { source } }) => {
                isDragging.current = false;
                if (canceled || !isSortable(source)) return;
                move({ from: source.initialIndex, to: source.index });
            }}
        >
            <ol aria-label={label} className="flex flex-col gap-2">
                {items.map((item, index) => (
                    <SortableRow
                        key={item.id}
                        item={item}
                        index={index}
                        total={items.length}
                        isDisabled={isDisabled}
                        onMove={(to) => {
                            if (!isDragging.current) move({ from: index, to });
                        }}
                    />
                ))}
            </ol>
            <p role="status" className="sr-only">
                {announcement}
            </p>
        </DragDropProvider>
    );
}

function SortableRow({
    item: { id, label, picture, detail, actions },
    index,
    total,
    isDisabled,
    onMove
}: {
    readonly item: SortableItem;
    readonly index: number;
    readonly total: number;
    readonly isDisabled: boolean;
    readonly onMove: (to: number) => void;
}) {
    const { ref, handleRef, isDragging } = useSortable({ id, index, disabled: isDisabled });
    // Moving the row in the page takes the focus away from its button.
    const moveAndKeepFocus = (button: HTMLButtonElement, to: number): void => {
        onMove(to);
        requestAnimationFrame(() => button.focus());
    };
    return (
        <li
            ref={ref}
            className={`flex items-center gap-2 rounded-control border border-line bg-surface p-2 ${isDragging ? 'shadow-floating' : ''}`}
        >
            {!isDisabled && (
                <span ref={handleRef} aria-hidden className="cursor-grab touch-none p-1 text-muted">
                    <GripVertical size={18} />
                </span>
            )}
            {picture}
            <span className="min-w-0 flex-1 break-words px-1 text-label">
                {label}
                {detail !== undefined && <span className="block text-muted">{detail}</span>}
            </span>
            {!isDisabled && total > 1 && (
                <>
                    <IconButton
                        label={`Subir ${label}`}
                        icon={ArrowUp}
                        aria-disabled={index === 0}
                        onClick={(event) => moveAndKeepFocus(event.currentTarget, index - 1)}
                    />
                    <IconButton
                        label={`Bajar ${label}`}
                        icon={ArrowDown}
                        aria-disabled={index === total - 1}
                        onClick={(event) => moveAndKeepFocus(event.currentTarget, index + 1)}
                    />
                </>
            )}
            {actions}
        </li>
    );
}
