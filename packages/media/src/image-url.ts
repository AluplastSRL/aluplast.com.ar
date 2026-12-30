export type MediaMode = 'local' | 'cloudinary';

const PUBLIC_ID_PATTERN = /^[\w-]+(\/[\w-]+)*$/;

/**
 * Single entry point for image delivery URLs. In `local` mode it returns a placeholder
 * served by the application, so development, tests and CI never reach a provider.
 * The Cloudinary SDK, if ever needed, must live only in this package.
 */
export function resolveImageUrl({
    publicId,
    mode,
    cloudName,
    width,
    placeholderPath = '/placeholder.svg'
}: {
    readonly publicId: string;
    readonly mode: MediaMode;
    readonly cloudName?: string | undefined;
    readonly width?: number;
    readonly placeholderPath?: string;
}): string {
    if (mode === 'local') return placeholderPath;
    if (!cloudName) throw new Error('A cloud name is required in cloudinary mode');
    if (!PUBLIC_ID_PATTERN.test(publicId)) throw new Error('Invalid media public id');

    const transforms = ['f_auto', 'q_auto', ...(width ? [`w_${width}`] : [])].join(',');
    return `https://res.cloudinary.com/${cloudName}/image/upload/${transforms}/${publicId}`;
}
