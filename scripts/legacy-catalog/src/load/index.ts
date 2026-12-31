import {
    productPublicListResponseSchema,
    productPublicResponseSchema,
    projectPublicListResponseSchema,
    SITES
} from '@repo/schemas';
import type { LoadApi } from './api.ts';
import { completeFiles } from './complete-files.ts';
import { createMediaLoader, type FileSource } from './files.ts';
import type { Journal } from './journal.ts';
import { loadCatalog } from './load-catalog.ts';
import { loadContent } from './load-content.ts';
import type { Manifests } from './manifests.ts';
import { type CatalogPlan, planCatalog } from './plan-catalog.ts';
import { type ContentPlan, planContent } from './plan-content.ts';
import { loadTestUsers } from './users.ts';

export { createLoadApi, type FetchFn } from './api.ts';
export type { FileSource } from './files.ts';
export { createJournal } from './journal.ts';
export { readManifests } from './manifests.ts';
export { testEmail } from './users.ts';

export interface LoadPlan {
    readonly catalog: CatalogPlan;
    readonly content: ContentPlan;
}

/** Everything that would be loaded, without contacting anybody. */
export const createLoadPlan = ({ manifests }: { readonly manifests: Manifests }): LoadPlan => ({
    catalog: planCatalog({ manifests }),
    content: planContent({ manifests })
});

/**
 * Reads what was loaded as a visitor would, through the public routes. What is missing is only
 * told, because somebody may have hidden it on purpose.
 */
async function checkPublicSites({
    api,
    plan,
    journal
}: {
    readonly api: LoadApi;
    readonly plan: LoadPlan;
    readonly journal: Journal;
}): Promise<void> {
    for (const site of SITES) {
        const path = `/sites/${site}/products`;
        const visible = await api.listAll({ path, schema: productPublicListResponseSchema });
        const slugs = new Set(visible.map(({ slug }) => slug));
        for (const product of plan.catalog.products) {
            if (product.site !== site || !product.isPublished) continue;
            if (slugs.has(product.slug)) {
                await api.send({
                    method: 'GET',
                    path: `${path}/${product.slug}`,
                    schema: productPublicResponseSchema
                });
            } else {
                journal.note(`No está publicado: ${site}/${product.slug}`);
            }
        }
    }
    const projects = await api.listAll({
        path: '/sites/institutional/projects',
        schema: projectPublicListResponseSchema
    });
    for (const { values } of plan.content.projects) {
        if (projects.some(({ slug }) => slug === values.slug)) continue;
        journal.note(`No está publicado: obra ${values.slug}`);
    }
}

/**
 * Loads the data of the old site and the test users through the API. It only adds what is
 * missing: running it again does not repeat nor change anything.
 */
export async function runLoad({
    api,
    plan,
    source,
    usersPassword,
    journal
}: {
    readonly api: LoadApi;
    readonly plan: LoadPlan;
    /** Files of the old site, or `null` to load only the texts. */
    readonly source: FileSource | null;
    readonly usersPassword: string;
    readonly journal: Journal;
}): Promise<void> {
    await loadTestUsers({ api, password: usersPassword, journal });
    const media = await createMediaLoader({ api, source, journal });
    const context = { api, media, journal };
    await loadCatalog({ context, plan: plan.catalog });
    await loadContent({ context, plan: plan.content });
    if (source !== null) await completeFiles({ context, ...plan });
    await checkPublicSites({ api, plan, journal });
}
