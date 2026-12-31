import { useQueries } from '@tanstack/react-query';
import { Card, Row } from '../../components/ui/layout.tsx';
import { ErrorMessage, LoadingState } from '../../components/ui/messages.tsx';
import { LineList } from '../../components/ui/ShortList.tsx';
import { Hint, TextLink } from '../../components/ui/text.tsx';
import {
    branchSection,
    faqSection,
    newsSection,
    partnerSection,
    projectSection,
    reviewSection,
    serviceSection
} from '../sections/sections.ts';

const SECTIONS = [
    projectSection,
    newsSection,
    serviceSection,
    branchSection,
    partnerSection,
    faqSection,
    reviewSection
] as const;

const DRAFTS = { estado: 'draft' } as const;

/** Content that was created and never published, by section. */
export function ContentDrafts() {
    const counts = useQueries({
        queries: SECTIONS.map(({ api }) => api.countQuery({ status: 'draft' }))
    });
    const error = counts.find((count) => count.error !== null)?.error;
    const isPending = counts.some((count) => count.isPending);
    const items = SECTIONS.flatMap(({ path, texts: { title } }, index) => {
        const total = counts[index]?.data ?? 0;
        if (total === 0) return [];
        return {
            id: path,
            content: (
                <Row>
                    <TextLink to={path} search={DRAFTS}>
                        {title}
                    </TextLink>
                    <Hint>{total === 1 ? '1 borrador' : `${total} borradores`}</Hint>
                </Row>
            )
        };
    });
    return (
        <Card title="Contenido sin publicar">
            <ErrorMessage error={error} />
            {isPending ? (
                <LoadingState />
            ) : (
                <>
                    {items.length === 0 && error === undefined && (
                        <Hint>No hay borradores de contenido.</Hint>
                    )}
                    <LineList items={items} />
                </>
            )}
        </Card>
    );
}
