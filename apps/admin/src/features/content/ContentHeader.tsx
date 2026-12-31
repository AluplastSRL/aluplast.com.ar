import type { CurrentUserResponse } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Row } from '../../components/ui/layout.tsx';
import { ErrorState, LoadingState } from '../../components/ui/messages.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { TextLink } from '../../components/ui/text.tsx';
import { ContentStatus } from './ContentStatus.tsx';
import type { ContentAction, ContentRow } from './content.api.ts';
import {
    ACTION_ICONS,
    ACTION_LABELS,
    type ContentKind,
    contentActions,
    DANGEROUS_ACTIONS,
    type SectionPath
} from './content-section.ts';
import { useContentAction } from './use-content-action.tsx';

/** Link to the list of a section. */
export function BackLink({ path, title }: { readonly path: SectionPath; readonly title: string }) {
    return <TextLink to={path}>Volver a {title.toLowerCase()}</TextLink>;
}

/** Buttons that change the state of something. They only take the red of a danger in its text. */
export function ActionButtons({
    actions,
    isDisabled,
    onStart
}: {
    readonly actions: readonly ContentAction[];
    readonly isDisabled: boolean;
    readonly onStart: (action: ContentAction) => void;
}) {
    return (
        <Row>
            {actions.map((action) => (
                <Button
                    key={action}
                    icon={ACTION_ICONS[action]}
                    variant={DANGEROUS_ACTIONS.has(action) ? 'quietDanger' : 'secondary'}
                    disabled={isDisabled}
                    onClick={() => onStart(action)}
                >
                    {ACTION_LABELS[action]}
                </Button>
            ))}
        </Row>
    );
}

/** Name, state and actions of a row, at the top of its page. */
export function ContentHeader<TRow extends ContentRow>({
    section,
    user,
    row,
    isBlocked = false
}: {
    readonly section: ContentKind<TRow>;
    readonly user: CurrentUserResponse;
    readonly row: TRow;
    /** Something is not saved yet. */
    readonly isBlocked?: boolean;
}) {
    const { path, texts, permissions } = section;
    const navigate = useNavigate();
    const { start, isBusy, dialog } = useContentAction({
        section,
        onDone: (action) => {
            if (action === 'purge') void navigate({ to: path, ignoreBlocker: true });
        }
    });
    return (
        <>
            <PageHeader
                title={row.name}
                back={<BackLink path={path} title={texts.title} />}
                status={<ContentStatus row={row} />}
                action={
                    <ActionButtons
                        actions={contentActions({ row, user, permissions })}
                        isDisabled={isBusy || isBlocked}
                        onStart={(action) => start({ action, row })}
                    />
                }
            />
            {dialog}
        </>
    );
}

/** Loads a row and explains why it cannot be shown. */
export function ContentLoader<TRow extends ContentRow>({
    id,
    section: { api, path, texts },
    children
}: {
    readonly id: string;
    readonly section: ContentKind<TRow>;
    readonly children: (row: TRow) => ReactNode;
}) {
    const { data, error, isPending, refetch } = useQuery(api.detailQuery({ id }));
    if (data !== undefined) return children(data);
    return (
        <>
            <PageHeader title={texts.title} back={<BackLink path={path} title={texts.title} />} />
            {isPending ? (
                <LoadingState />
            ) : (
                <ErrorState
                    error={error}
                    overrides={{
                        not_found: 'No existe. Es posible que lo hayan borrado.',
                        validation_failed: 'La dirección de esta página no es válida.'
                    }}
                    onRetry={() => void refetch()}
                />
            )}
        </>
    );
}
