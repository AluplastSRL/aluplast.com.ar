import { Button } from '../../components/ui/Button.tsx';
import { Card, Row, Stack } from '../../components/ui/layout.tsx';
import { ErrorMessage } from '../../components/ui/messages.tsx';
import { Hint } from '../../components/ui/text.tsx';
import type { ListDraft } from './use-list-draft.ts';

/** Text of the button that saves: what is published changes at once. */
export const saveLabel = ({ isPublic }: { readonly isPublic: boolean }): string =>
    isPublic ? 'Guardar y publicar cambios' : 'Guardar';

/** Saves or drops the changes of a list. */
export function DraftActions<TItem>({
    draft: { isDirty, isSaving, error, save, discard },
    isPublic,
    isBlocked = false
}: {
    readonly draft: ListDraft<TItem>;
    readonly isPublic: boolean;
    /** Something in the list is wrong and says why. */
    readonly isBlocked?: boolean;
}) {
    return (
        <Stack>
            <ErrorMessage
                error={error}
                overrides={{
                    conflict:
                        'Otra persona cambió esta lista mientras usted la editaba. Si guarda de nuevo, queda la suya. Si descarta sus cambios, ve la de la otra persona.',
                    validation_failed:
                        'Algo de la lista ya no se puede usar. Descarte los cambios y vuelva a hacerlos.'
                }}
            />
            <Row>
                <Button disabled={!isDirty || isBlocked} isBusy={isSaving} onClick={save}>
                    {saveLabel({ isPublic })}
                </Button>
                {isDirty && (
                    <Button variant="secondary" disabled={isSaving} onClick={discard}>
                        Descartar los cambios
                    </Button>
                )}
            </Row>
        </Stack>
    );
}

/** Side box with the explanation of a list and the buttons that save it. */
export function DraftCard<TItem>({
    hint,
    isReadOnly,
    ...actions
}: Parameters<typeof DraftActions<TItem>>[0] & {
    readonly hint: string;
    readonly isReadOnly: boolean;
}) {
    return (
        <Card title={isReadOnly ? 'Sobre esta lista' : 'Guardar'}>
            <Stack>
                <Hint>{hint}</Hint>
                {!isReadOnly && <DraftActions {...actions} />}
            </Stack>
        </Card>
    );
}
