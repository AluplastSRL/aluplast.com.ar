import { type CurrentUserResponse, SITE_LABELS } from '@repo/schemas';
import { DetailList } from '../../components/ui/details.tsx';
import { Card } from '../../components/ui/layout.tsx';
import { FilePicture, Picture } from '../../components/ui/media.tsx';
import { ExternalLink, Quote } from '../../components/ui/text.tsx';
import { formatDay } from '../../lib/dates.ts';
import { SOCIAL_NETWORK_LABELS } from '../../lib/labels.ts';
import { ContentView } from '../content/ContentView.tsx';
import { type NewsRow, newsSection } from './sections.ts';

/** Shows a post as it was published in its network. */
export function SocialPostView({
    row,
    user
}: {
    readonly row: NewsRow;
    readonly user: CurrentUserResponse;
}) {
    const { socialNetwork, externalUrl, summary, publishedAt, site, title, media = [] } = row;
    const network =
        socialNetwork === null ? 'una red social' : SOCIAL_NETWORK_LABELS[socialNetwork];
    return (
        <ContentView
            section={newsSection}
            user={user}
            row={row}
            note={`Viene de ${network}, por eso no se edita acá. Puede elegir si se ve en el sitio.`}
        >
            <Card title="Publicación">
                <DetailList
                    items={[
                        { label: 'Título', value: title },
                        {
                            label: 'Texto',
                            value: summary === null ? 'Sin texto' : <Quote>{summary}</Quote>
                        },
                        { label: 'Red social', value: network },
                        {
                            label: 'Fecha',
                            value:
                                publishedAt === null
                                    ? 'Sin fecha'
                                    : formatDay({ value: publishedAt })
                        },
                        { label: 'Sitio', value: SITE_LABELS[site] },
                        {
                            label: 'Enlace',
                            value: externalUrl && (
                                <ExternalLink href={externalUrl} isNewTab>
                                    Ver la publicación original
                                </ExternalLink>
                            )
                        }
                    ]}
                />
            </Card>
            {media.length > 0 && (
                <Card title="Fotos y videos">
                    <DetailList
                        items={media.map(({ id, kind, url, altText, originalName }, index) => ({
                            id,
                            label: `${kind === 'image' ? 'Foto' : 'Video'} ${index + 1}`,
                            value:
                                kind === 'image' ? (
                                    <Picture url={url} alt={altText ?? originalName} />
                                ) : (
                                    <>
                                        <FilePicture kind={kind} url={url} />
                                        <ExternalLink href={url} isNewTab>
                                            {altText ?? originalName}
                                        </ExternalLink>
                                    </>
                                )
                        }))}
                    />
                </Card>
            )}
        </ContentView>
    );
}
