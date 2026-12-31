import { type SiteContentData, SOCIAL_NETWORKS } from '@repo/schemas';
import { type Control, type FieldValues, type Path, useController } from 'react-hook-form';
import { Button } from '../../components/ui/Button.tsx';
import { FieldGroup, SelectField, TextField } from '../../components/ui/fields.tsx';
import { FieldRow, RemovableBox, Row } from '../../components/ui/layout.tsx';
import { messageAt } from '../../lib/form-errors.ts';
import { SOCIAL_NETWORK_LABELS } from '../../lib/labels.ts';
import { withFinalSlash } from '../../lib/site-path.ts';

type Link = NonNullable<SiteContentData['hero']['primaryLink']>;
type Figure = SiteContentData['track_record']['figures'][number];
type SocialLink = SiteContentData['contact']['socialLinks'][number];

interface ControlProps<TValues extends FieldValues> {
    readonly control: Control<TValues>;
    readonly name: Path<TValues>;
}

/** Limits of the shared schemas. */
const MAX_FIGURES = 6;
const MAX_SOCIAL_LINKS = 10;

/** Text and destination of a button. Without both, there is no button. */
export function LinkControl<TValues extends FieldValues>({
    label,
    ...props
}: ControlProps<TValues> & { readonly label: string }) {
    const { field, fieldState } = useController(props);
    const link: Link = field.value ?? { label: '', href: '' };
    const change = (next: Link) =>
        field.onChange(next.label.trim() === '' && next.href.trim() === '' ? null : next);
    const tidy = () => change({ ...link, href: withFinalSlash({ text: link.href }) });
    const errorOf = (name: keyof Link) =>
        messageAt({ errors: fieldState.error, path: [name], isDeep: true });
    return (
        <FieldGroup label={label} hint="Opcional. Vacío, no se muestra.">
            <FieldRow>
                <TextField
                    label={`${label}: texto`}
                    autoComplete="off"
                    error={errorOf('label')}
                    value={link.label}
                    onChange={({ target }) => change({ ...link, label: target.value })}
                />
                <TextField
                    label={`${label}: destino`}
                    hint="Una página del sitio, como /contacto/, o una dirección con https://."
                    autoComplete="off"
                    spellCheck={false}
                    error={errorOf('href')}
                    value={link.href}
                    onChange={({ target }) => change({ ...link, href: target.value })}
                    onBlur={tidy}
                    // Enter sends the form without leaving the field.
                    onKeyDown={({ key }) => {
                        if (key === 'Enter') tidy();
                    }}
                />
            </FieldRow>
        </FieldGroup>
    );
}

/** Company figures, such as «Más de 50» «años». */
export function FiguresControl<TValues extends FieldValues>(props: ControlProps<TValues>) {
    const { field, fieldState } = useController(props);
    const figures: readonly Figure[] = field.value;
    return (
        <FieldGroup
            label="Cifras"
            hint="Cargue solo datos confirmados por la empresa."
            error={messageAt({ errors: fieldState.error, path: [] })}
        >
            {figures.map((figure, index) => {
                const change = (next: Figure) => field.onChange(figures.with(index, next));
                const errorOf = (name: keyof Figure) =>
                    messageAt({ errors: fieldState.error, path: [index, name] });
                return (
                    <RemovableBox
                        // biome-ignore lint/suspicious/noArrayIndexKey: they have no other identity
                        key={index}
                        label={`Cifra ${index + 1}`}
                        onRemove={() =>
                            field.onChange(figures.filter((_, position) => position !== index))
                        }
                    >
                        <FieldRow>
                            <TextField
                                label="Cifra"
                                hint="Por ejemplo: 5.000 m²."
                                autoComplete="off"
                                error={errorOf('value')}
                                value={figure.value}
                                onChange={({ target }) =>
                                    change({ ...figure, value: target.value })
                                }
                            />
                            <TextField
                                label="Qué indica"
                                hint="Por ejemplo: de planta industrial."
                                autoComplete="off"
                                error={errorOf('label')}
                                value={figure.label}
                                onChange={({ target }) =>
                                    change({ ...figure, label: target.value })
                                }
                            />
                        </FieldRow>
                    </RemovableBox>
                );
            })}
            {figures.length < MAX_FIGURES && (
                <Row>
                    <Button
                        variant="secondary"
                        onClick={() => field.onChange([...figures, { value: '', label: '' }])}
                    >
                        Agregar una cifra
                    </Button>
                </Row>
            )}
        </FieldGroup>
    );
}

/** Accounts of the company in the social networks. */
export function SocialLinksControl<TValues extends FieldValues>(props: ControlProps<TValues>) {
    const { field, fieldState } = useController(props);
    const links: readonly SocialLink[] = field.value;
    return (
        <FieldGroup
            label="Redes sociales"
            hint="Opcional."
            error={messageAt({ errors: fieldState.error, path: [] })}
        >
            {links.map((link, index) => {
                const change = (next: SocialLink) => field.onChange(links.with(index, next));
                return (
                    <RemovableBox
                        // biome-ignore lint/suspicious/noArrayIndexKey: they have no other identity
                        key={index}
                        label={`Red ${index + 1}`}
                        onRemove={() =>
                            field.onChange(links.filter((_, position) => position !== index))
                        }
                    >
                        <FieldRow>
                            <SelectField
                                label="Red social"
                                value={link.network}
                                onChange={({ target }) => {
                                    const network = SOCIAL_NETWORKS.find(
                                        (value) => value === target.value
                                    );
                                    if (network !== undefined) change({ ...link, network });
                                }}
                            >
                                {SOCIAL_NETWORKS.map((network) => (
                                    <option key={network} value={network}>
                                        {SOCIAL_NETWORK_LABELS[network]}
                                    </option>
                                ))}
                            </SelectField>
                            <TextField
                                label="Dirección de la cuenta"
                                autoComplete="off"
                                spellCheck={false}
                                error={messageAt({
                                    errors: fieldState.error,
                                    path: [index, 'url']
                                })}
                                value={link.url}
                                onChange={({ target }) => change({ ...link, url: target.value })}
                            />
                        </FieldRow>
                    </RemovableBox>
                );
            })}
            {links.length < MAX_SOCIAL_LINKS && (
                <Row>
                    <Button
                        variant="secondary"
                        onClick={() =>
                            field.onChange([...links, { network: 'instagram', url: '' }])
                        }
                    >
                        Agregar una red
                    </Button>
                </Row>
            )}
        </FieldGroup>
    );
}
