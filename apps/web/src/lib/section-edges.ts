/** Background of a section: the one of the page, white, or a photo. */
export type SectionTone = 'canvas' | 'surface' | 'dark';

/** Section of a page, in the order they are shown. */
export interface SectionOfPage<TName extends string> {
    readonly name: TName;
    readonly tone: SectionTone;
    /** False if it has no content, so the next one takes its place. */
    readonly isShown: boolean;
}

/** Background of what comes after a section. The footer starts with its own curve on the page. */
export function toneAfter<TName extends string>({
    sections,
    name
}: {
    readonly sections: readonly SectionOfPage<TName>[];
    readonly name: TName;
}): SectionTone {
    const index = sections.findIndex((section) => section.name === name);
    return sections.slice(index + 1).find(({ isShown }) => isShown)?.tone ?? 'canvas';
}
