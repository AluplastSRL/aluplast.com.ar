import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import {
    type DefaultValues,
    type FieldValues,
    type Path,
    type PathValue,
    type Resolver,
    type UseFormReturn,
    useForm
} from 'react-hook-form';
import { applyFieldErrors } from '../../lib/form-errors.ts';

/** Fields that somebody changed, so the changes of another person in the rest are kept. */
export function changedValues<TValues extends FieldValues>({
    initial,
    values
}: {
    readonly initial: Readonly<Record<string, unknown>>;
    readonly values: TValues;
}): Partial<TValues> {
    return Object.fromEntries(
        Object.entries(values).filter(
            ([name, value]) => JSON.stringify(value) !== JSON.stringify(initial[name])
        )
    ) as Partial<TValues>;
}

/**
 * Form of something that is created whole and then saved by its changed fields. When newer
 * data arrives, the fields that nobody touched here show it.
 */
export function useSaveForm<TRow, TValues extends FieldValues>({
    row,
    resolver,
    toValues,
    fields,
    onCreate,
    onUpdate,
    onSaved
}: {
    readonly row: TRow | null;
    readonly resolver: Resolver<TValues>;
    readonly toValues: (row: TRow | null) => DefaultValues<TValues> & TValues;
    /** Names of the fields that can show an error of the API. */
    readonly fields: readonly Path<TValues>[];
    readonly onCreate: (values: TValues) => Promise<TRow>;
    readonly onUpdate: (values: Partial<TValues>) => Promise<TRow>;
    readonly onSaved: (row: TRow) => void;
}): {
    readonly form: UseFormReturn<TValues>;
    readonly submit: () => void;
    readonly isSaving: boolean;
    readonly error: unknown;
} {
    const form = useForm<TValues>({ resolver, defaultValues: toValues(row) });
    // Values from which the person started, to know what they changed.
    const base = useRef(toValues(row));
    const restart = (next: DefaultValues<TValues> & TValues): void => {
        base.current = next;
        form.reset(next);
    };
    const follow = useRef((_: TRow | null): void => undefined);
    useEffect(() => {
        follow.current = (latest) => {
            const next = toValues(latest);
            if (JSON.stringify(next) === JSON.stringify(base.current)) return;
            const own = changedValues({ initial: base.current, values: form.getValues() });
            restart(next);
            for (const [name, value] of Object.entries(own)) {
                form.setValue(name as Path<TValues>, value as PathValue<TValues, Path<TValues>>, {
                    shouldDirty: true
                });
            }
        };
    });
    useEffect(() => follow.current(row), [row]);
    const save = useMutation({
        mutationFn: async (values: TValues): Promise<TRow> => {
            if (row === null) return onCreate(values);
            const changes = changedValues({ initial: base.current, values });
            // Only spaces were added: there is nothing to send.
            return Object.keys(changes).length === 0 ? row : onUpdate(changes);
        },
        onSuccess: (saved) => {
            restart(toValues(saved));
            onSaved(saved);
        },
        onError: (error) => void applyFieldErrors({ error, fields, setError: form.setError })
    });
    return {
        form,
        submit: () => void form.handleSubmit((values) => save.mutate(values))(),
        isSaving: save.isPending,
        error: save.error
    };
}
