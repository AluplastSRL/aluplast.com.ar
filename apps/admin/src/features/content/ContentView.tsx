import type { CurrentUserResponse } from '@repo/schemas';
import type { ReactNode } from 'react';
import { Callout } from '../../components/ui/Badge.tsx';
import { Stack } from '../../components/ui/layout.tsx';
import { ContentHeader } from './ContentHeader.tsx';
import type { ContentRow } from './content.api.ts';
import type { ContentKind } from './content-section.ts';

/** Page of something that comes from another place: it is shown and published, not edited. */
export function ContentView<TRow extends ContentRow>({
    section,
    user,
    row,
    note,
    isBlocked = false,
    children
}: {
    readonly section: ContentKind<TRow>;
    readonly user: CurrentUserResponse;
    readonly row: TRow;
    /** Why it cannot be edited. */
    readonly note: string;
    /** True while something of the page is not saved. */
    readonly isBlocked?: boolean;
    readonly children: ReactNode;
}) {
    return (
        <>
            <ContentHeader section={section} user={user} row={row} isBlocked={isBlocked} />
            <Stack>
                <Callout tone="info">{note}</Callout>
                {children}
            </Stack>
        </>
    );
}
