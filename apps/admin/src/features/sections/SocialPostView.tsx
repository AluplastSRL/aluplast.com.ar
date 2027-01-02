import { buildPagePath, type CurrentUserResponse, SITE_LABELS } from '@repo/schemas';
import { useState } from 'react';
import { DetailList } from '../../components/ui/details.tsx';
import { Card } from '../../components/ui/layout.tsx';
import { ExternalLink, Quote } from '../../components/ui/text.tsx';
import { formatDay } from '../../lib/dates.ts';
import { SOCIAL_NETWORK_LABELS } from '../../lib/labels.ts';
import { ContentView } from '../content/ContentView.tsx';
import { GalleryCard } from './GalleryCard.tsx';
import { type NewsRow, newsSection } from './sections.ts';

/** Shows a post as it was published in its network. Only its photos and videos can be changed. */
export function SocialPostView({
    row,
    user
}: {
    readonly row: NewsRow;
    readonly user: CurrentUserResponse;
}) {
    const { socialNetwork, externalUrl, summary, publishedAt, site, slug, title } = row;
    const [isDirty, setIsDirty] = useState(false);
    const canWrite = user.permissions.includes(newsSection.permissions.write);
    const network =
        socialNetwork === null ? 'una red social' : SOCIAL_NETWORK_LABELS[socialNetwork];
    return (
        <ContentView
            section={newsSection}
            user={user}
            row={row}
            isBlocked={isDirty}
            note={`Viene de ${network}, por eso su texto no se edita acá. Puede elegir si se ve en el sitio y qué fotos la acompañan.`}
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
                            label: 'Dirección en el sitio',
                            value: buildPagePath({ kind: 'news', slug })
                        },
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
            <GalleryCard
                api={newsSection.api}
                row={row}
                isReadOnly={!canWrite || row.deletedAt !== null}
                onDirty={setIsDirty}
            />
        </ContentView>
    );
}
