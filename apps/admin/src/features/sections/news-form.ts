import {
    type NewsItem,
    type NewsKind,
    newsArticleInsertSchema,
    newsItemInsertSchema,
    newsSocialPostInsertSchema
} from '@repo/schemas';
import { z } from 'zod';

/** One form for both kinds of news. Only the fields of the chosen one are shown and sent. */
export type NewsValues = Pick<
    NewsItem,
    | 'kind'
    | 'site'
    | 'title'
    | 'summary'
    | 'body'
    | 'category'
    | 'socialNetwork'
    | 'publishedAt'
    | 'seoTitle'
    | 'seoDescription'
> & { readonly slug: string; readonly externalUrl: string };

const FIELDS: Readonly<Record<NewsKind, ReadonlySet<string>>> = {
    article: new Set(Object.keys(newsArticleInsertSchema.shape)),
    social_post: new Set(Object.keys(newsSocialPostInsertSchema.shape))
};

/** What the API accepts for one kind. It always asks for the kind, also to edit. */
export function toNewsBody({
    values,
    kind
}: {
    readonly values: Partial<NewsValues>;
    readonly kind: NewsKind;
}): object {
    const own = Object.entries(values).filter(([name]) => FIELDS[kind].has(name));
    return { ...Object.fromEntries(own), kind };
}

/** Checks the values with the rules of their kind, and keeps the rest as they are. */
export const newsFormSchema = z.custom<NewsValues>().transform((values, context) => {
    const result = newsItemInsertSchema.safeParse(toNewsBody({ values, kind: values.kind }));
    if (result.success) return { ...values, ...result.data } as NewsValues;
    // They keep their code, so the panel knows which messages are already written for people.
    for (const issue of result.error.issues) {
        context.issues.push({ ...issue, input: values } as z.core.$ZodRawIssue);
    }
    return z.NEVER;
});
