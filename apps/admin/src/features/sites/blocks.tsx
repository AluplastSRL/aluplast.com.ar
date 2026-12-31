import type { SiteContentData, SiteContentKey } from '@repo/schemas';
import type { ReactNode } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { TextAreaField, TextField } from '../../components/ui/fields.tsx';
import { Card, FieldRow, Stack } from '../../components/ui/layout.tsx';
import { OPTIONAL_TEXT } from '../content/form-controls.tsx';
import { MarkdownControl } from '../content/MarkdownControl.tsx';
import { ImageControl, SeoCard, VideoControl } from '../content/section-fields.tsx';
import { FiguresControl, LinkControl, SocialLinksControl } from './block-controls.tsx';
import { BLOCK_INFO, type BlockInfo } from './block-info.ts';

export interface BlockFields<TValues extends FieldValues> {
    readonly form: UseFormReturn<TValues>;
    readonly isDisabled: boolean;
}

/** Everything that changes between one fixed block and another. */
export interface Block<TValues extends FieldValues> extends BlockInfo {
    /** Values of a block that was never filled. */
    readonly empty: TValues;
    readonly Fields: (fields: BlockFields<TValues>) => ReactNode;
}

function HeroFields({
    form: { control, register, formState },
    isDisabled
}: BlockFields<SiteContentData['hero']>) {
    const { errors } = formState;
    return (
        <>
            <Card title="Textos y botones">
                <Stack>
                    <TextField
                        label="Título"
                        error={errors.title?.message}
                        {...register('title')}
                    />
                    <TextAreaField
                        label="Bajada"
                        hint="Opcional. Texto debajo del título."
                        rows={2}
                        error={errors.subtitle?.message}
                        {...register('subtitle', OPTIONAL_TEXT)}
                    />
                    <LinkControl control={control} name="primaryLink" label="Botón principal" />
                    <LinkControl control={control} name="secondaryLink" label="Segundo botón" />
                </Stack>
            </Card>
            <Card title="Fondo">
                <Stack>
                    <ImageControl
                        control={control}
                        name="imageMediaId"
                        label="Imagen"
                        hint="Se ve mientras carga el video, o siempre si no hay video."
                        isDisabled={isDisabled}
                    />
                    <VideoControl
                        control={control}
                        name="videoMediaId"
                        label="Video"
                        hint="Opcional. Se reproduce de fondo y sin sonido. Conviene que sea corto y liviano."
                        isDisabled={isDisabled}
                    />
                </Stack>
            </Card>
        </>
    );
}

function TrackRecordFields({
    form: { control, register, formState }
}: BlockFields<SiteContentData['track_record']>) {
    return (
        <Card title="Datos">
            <Stack>
                <TextField
                    label="Título"
                    hint="Opcional."
                    error={formState.errors.title?.message}
                    {...register('title', OPTIONAL_TEXT)}
                />
                <FiguresControl control={control} name="figures" />
            </Stack>
        </Card>
    );
}

function DesignBannerFields({
    form: { control, register, formState },
    isDisabled
}: BlockFields<SiteContentData['design_banner']>) {
    const { errors } = formState;
    return (
        <Card title="Datos">
            <Stack>
                <TextField label="Título" error={errors.title?.message} {...register('title')} />
                <TextAreaField
                    label="Texto"
                    hint="Opcional."
                    error={errors.text?.message}
                    {...register('text', OPTIONAL_TEXT)}
                />
                <LinkControl control={control} name="link" label="Botón" />
                <ImageControl
                    control={control}
                    name="imageMediaId"
                    label="Imagen"
                    isDisabled={isDisabled}
                />
            </Stack>
        </Card>
    );
}

function FactoryVideoFields({
    form: { control, register, formState },
    isDisabled
}: BlockFields<SiteContentData['factory_video']>) {
    const { errors } = formState;
    return (
        <Card title="Datos">
            <Stack>
                <TextField
                    label="Título"
                    hint="Opcional."
                    error={errors.title?.message}
                    {...register('title', OPTIONAL_TEXT)}
                />
                <TextAreaField
                    label="Texto"
                    hint="Opcional."
                    error={errors.text?.message}
                    {...register('text', OPTIONAL_TEXT)}
                />
                <VideoControl
                    control={control}
                    name="videoMediaId"
                    label="Video"
                    hasYoutube
                    isDisabled={isDisabled}
                />
                <ImageControl
                    control={control}
                    name="posterMediaId"
                    label="Imagen de tapa"
                    hint="Se ve hasta que la persona reproduce el video."
                    isDisabled={isDisabled}
                />
            </Stack>
        </Card>
    );
}

function AboutFields({
    form: { control, register, formState },
    isDisabled
}: BlockFields<SiteContentData['about']>) {
    return (
        <Card title="Datos">
            <Stack>
                <TextField
                    label="Título"
                    error={formState.errors.title?.message}
                    {...register('title')}
                />
                <MarkdownControl
                    control={control}
                    name="body"
                    label="Texto"
                    isDisabled={isDisabled}
                />
                <ImageControl
                    control={control}
                    name="imageMediaId"
                    label="Imagen"
                    isDisabled={isDisabled}
                />
            </Stack>
        </Card>
    );
}

function ContactFields({
    form: { control, register, formState }
}: BlockFields<SiteContentData['contact']>) {
    const { errors } = formState;
    return (
        <Card title="Datos">
            <Stack>
                <FieldRow>
                    <TextField
                        label="Teléfono"
                        hint="Opcional."
                        type="tel"
                        autoComplete="off"
                        error={errors.phone?.message}
                        {...register('phone', OPTIONAL_TEXT)}
                    />
                    <TextField
                        label="WhatsApp"
                        hint="Opcional."
                        type="tel"
                        autoComplete="off"
                        error={errors.whatsapp?.message}
                        {...register('whatsapp', OPTIONAL_TEXT)}
                    />
                </FieldRow>
                <TextField
                    label="Correo"
                    hint="Opcional."
                    type="email"
                    autoComplete="off"
                    error={errors.email?.message}
                    {...register('email', OPTIONAL_TEXT)}
                />
                <TextField
                    label="Domicilio"
                    hint="Opcional."
                    autoComplete="off"
                    error={errors.address?.message}
                    {...register('address', OPTIONAL_TEXT)}
                />
                <SocialLinksControl control={control} name="socialLinks" />
            </Stack>
        </Card>
    );
}

function OrderMessagesFields({
    form: { register, formState }
}: BlockFields<SiteContentData['order_messages']>) {
    const { errors } = formState;
    return (
        <Card title="Datos">
            <Stack>
                <TextAreaField
                    label="Texto antes del formulario"
                    hint="Opcional."
                    error={errors.introduction?.message}
                    {...register('introduction', OPTIONAL_TEXT)}
                />
                <TextAreaField
                    label="Texto de confirmación"
                    hint="Lo que ve la persona después de enviar el pedido."
                    error={errors.confirmation?.message}
                    {...register('confirmation')}
                />
            </Stack>
        </Card>
    );
}

function HomeSeoFields({ form }: BlockFields<SiteContentData['home_seo']>) {
    return (
        <SeoCard
            form={form}
            titleHint="Opcional. Título de la página de inicio en los resultados de búsqueda."
            summaryHint="Opcional. Texto que aparece debajo del título en los resultados."
        />
    );
}

/** Fixed blocks. The API and the sites have the same keys. */
export const BLOCKS: { readonly [Key in SiteContentKey]: Block<SiteContentData[Key]> } = {
    hero: {
        ...BLOCK_INFO.hero,
        empty: {
            title: '',
            subtitle: null,
            imageMediaId: null,
            videoMediaId: null,
            primaryLink: null,
            secondaryLink: null
        },
        Fields: HeroFields
    },
    track_record: {
        ...BLOCK_INFO.track_record,
        empty: { title: null, figures: [] },
        Fields: TrackRecordFields
    },
    design_banner: {
        ...BLOCK_INFO.design_banner,
        empty: { title: '', text: null, imageMediaId: null, link: null },
        Fields: DesignBannerFields
    },
    factory_video: {
        ...BLOCK_INFO.factory_video,
        empty: { title: null, text: null, videoMediaId: null, posterMediaId: null },
        Fields: FactoryVideoFields
    },
    about: {
        ...BLOCK_INFO.about,
        empty: { title: '', body: '', imageMediaId: null },
        Fields: AboutFields
    },
    contact: {
        ...BLOCK_INFO.contact,
        empty: { phone: null, whatsapp: null, email: null, address: null, socialLinks: [] },
        Fields: ContactFields
    },
    order_messages: {
        ...BLOCK_INFO.order_messages,
        empty: { introduction: null, confirmation: '' },
        Fields: OrderMessagesFields
    },
    home_seo: {
        ...BLOCK_INFO.home_seo,
        empty: { seoTitle: null, seoDescription: null },
        Fields: HomeSeoFields
    }
};
