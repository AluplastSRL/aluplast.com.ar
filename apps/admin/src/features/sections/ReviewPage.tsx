import { type CurrentUserResponse, REVIEW_SOURCES } from '@repo/schemas';
import { useQuery } from '@tanstack/react-query';
import { Controller } from 'react-hook-form';
import { SelectField, TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, FieldRow, Stack } from '../../components/ui/layout.tsx';
import { REVIEW_SOURCE_LABELS } from '../../lib/labels.ts';
import { ContentEditor } from '../content/ContentEditor.tsx';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { DateControl } from '../content/section-fields.tsx';
import { unknownBranch } from './page-texts.ts';
import { branchSection, reviewSection } from './sections.ts';

const RATINGS = [5, 4, 3, 2, 1];

/** Creates or edits a review. `id` is `null` for a new one. */
export function ReviewPage({
    id,
    user
}: {
    readonly id: string | null;
    readonly user: CurrentUserResponse;
}) {
    const branches = useQuery(branchSection.api.allQuery());
    return (
        <ContentEditor id={id} section={reviewSection} user={user}>
            {({ form: { register, control, formState } }) => (
                <Card title="Datos">
                    <Stack>
                        <TextField
                            label="Autor"
                            hint="Como figura en la reseña."
                            autoComplete="off"
                            error={formState.errors.authorName?.message}
                            {...register('authorName')}
                        />
                        <FieldRow>
                            <Controller
                                control={control}
                                name="rating"
                                render={({ field, fieldState }) => (
                                    <SelectField
                                        label="Puntaje"
                                        error={fieldState.error && 'Elija el puntaje.'}
                                        ref={field.ref}
                                        value={Number.isNaN(field.value) ? '' : field.value}
                                        onBlur={field.onBlur}
                                        onChange={({ target }) =>
                                            field.onChange(
                                                target.value === ''
                                                    ? Number.NaN
                                                    : Number(target.value)
                                            )
                                        }
                                    >
                                        <option value="">Elija un puntaje</option>
                                        {RATINGS.map((rating) => (
                                            <option key={rating} value={rating}>
                                                {`${rating} de 5`}
                                            </option>
                                        ))}
                                    </SelectField>
                                )}
                            />
                            <DateControl
                                control={control}
                                name="reviewedAt"
                                label="Fecha"
                                hint="Opcional."
                            />
                        </FieldRow>
                        <TextAreaField
                            label="Texto"
                            hint="Opcional. Cópielo sin cambios: es la opinión de otra persona."
                            error={formState.errors.text?.message}
                            {...register('text', OPTIONAL_TEXT)}
                        />
                        <SelectField
                            label="Origen"
                            error={formState.errors.source && 'Elija el origen.'}
                            {...register('source')}
                        >
                            <option value="">Elija un origen</option>
                            {REVIEW_SOURCES.map((source) => (
                                <option key={source} value={source}>
                                    {REVIEW_SOURCE_LABELS[source]}
                                </option>
                            ))}
                        </SelectField>
                        <TextField
                            label="Enlace a la reseña"
                            hint="Opcional."
                            spellCheck={false}
                            error={formState.errors.sourceUrl?.message}
                            {...register('sourceUrl', OPTIONAL_TEXT)}
                        />
                        <Controller
                            control={control}
                            name="branchId"
                            render={({ field, fieldState }) => (
                                <SelectField
                                    label="Sucursal"
                                    hint="Opcional."
                                    error={fieldState.error?.message}
                                    ref={field.ref}
                                    value={field.value ?? ''}
                                    onBlur={field.onBlur}
                                    onChange={({ target }) =>
                                        field.onChange(target.value === '' ? null : target.value)
                                    }
                                >
                                    <option value="">Ninguna</option>
                                    {typeof field.value === 'string' &&
                                        !branches.data?.some((row) => row.id === field.value) && (
                                            <option value={field.value}>
                                                {unknownBranch(branches)}
                                            </option>
                                        )}
                                    {branches.data?.map(({ id: branchId, name }) => (
                                        <option key={branchId} value={branchId}>
                                            {name}
                                        </option>
                                    ))}
                                </SelectField>
                            )}
                        />
                    </Stack>
                </Card>
            )}
        </ContentEditor>
    );
}
