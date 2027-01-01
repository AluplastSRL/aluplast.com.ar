import {
    type CategoryPublicResponse,
    type FaqPublicResponse,
    faqPublicListResponseSchema
} from '@repo/schemas';
import { readSite } from './api.ts';

const clean = (text: string): string => text.trim().toLocaleLowerCase('es-AR');

/**
 * Questions of a page. The ones whose topic is the name of a category go in that category, and
 * the others in the home.
 */
export function selectFaqs({
    faqs,
    categories,
    category
}: {
    readonly faqs: readonly FaqPublicResponse[];
    readonly categories: readonly CategoryPublicResponse[];
    readonly category: CategoryPublicResponse | null;
}): FaqPublicResponse[] {
    const names = new Set(categories.map(({ name }) => clean(name)));
    return faqs.filter(({ topic }) => {
        const isOfCategory = topic !== null && names.has(clean(topic));
        return category === null
            ? !isOfCategory
            : topic !== null && clean(topic) === clean(category.name);
    });
}

/** Loads the questions. Without them the page is complete all the same. */
export async function loadFaqs({
    categories,
    category
}: {
    readonly categories: readonly CategoryPublicResponse[];
    readonly category: CategoryPublicResponse | null;
}): Promise<FaqPublicResponse[]> {
    const list = await readSite({ path: '/faqs', schema: faqPublicListResponseSchema });
    return selectFaqs({ faqs: list?.items ?? [], categories, category });
}
