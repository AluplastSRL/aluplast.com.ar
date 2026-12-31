import { SITE_LABELS, SITES, type Site } from '@repo/schemas';
import { type FieldValues, useController } from 'react-hook-form';
import { Badge, type Tone } from '../../components/ui/Badge.tsx';
import { CheckboxField, FieldGroup } from '../../components/ui/fields.tsx';
import { Row } from '../../components/ui/layout.tsx';
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx';
import type { ControlledField } from './section-fields.tsx';

const TONES: Readonly<Record<Site, Tone>> = { institutional: 'info', design: 'accent' };

/** Sites where something applies. Each one always has the same color. */
export function SiteBadges({ sites }: { readonly sites: readonly Site[] }) {
    return (
        <Row>
            {SITES.filter((site) => sites.includes(site)).map((site) => (
                <Badge key={site} tone={TONES[site]}>
                    {SITE_LABELS[site]}
                </Badge>
            ))}
        </Row>
    );
}

const OPTIONS = [
    { value: 'all', label: 'Todos' },
    ...SITES.map((site) => ({ value: site, label: SITE_LABELS[site] }))
] as const;

/** Chooses the site of a list. It is always in sight. */
export function SiteFilter({
    value,
    onChange
}: {
    readonly value: Site | undefined;
    readonly onChange: (site: Site | undefined) => void;
}) {
    return (
        <SegmentedControl<Site | 'all'>
            label="Sitio"
            value={value ?? 'all'}
            options={OPTIONS}
            onChange={(site) => onChange(site === 'all' ? undefined : site)}
        />
    );
}

/** Sites where something shared applies. At least one. */
export function SitesField<TValues extends FieldValues>({
    control,
    name,
    hint
}: ControlledField<TValues> & { readonly hint: string }) {
    const { field, fieldState } = useController({ control, name });
    const chosen: readonly Site[] = field.value ?? [];
    return (
        <FieldGroup
            label="Dónde se usa"
            hint={hint}
            error={fieldState.error && 'Elija al menos un sitio.'}
        >
            <Row>
                {SITES.map((site) => (
                    <CheckboxField
                        key={site}
                        label={SITE_LABELS[site]}
                        checked={chosen.includes(site)}
                        onChange={({ target }) =>
                            // Always in the same order, so going back is not a change.
                            field.onChange(
                                SITES.filter((other) =>
                                    other === site ? target.checked : chosen.includes(other)
                                )
                            )
                        }
                    />
                ))}
            </Row>
        </FieldGroup>
    );
}
