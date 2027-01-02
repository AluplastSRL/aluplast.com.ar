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

const IMAGE_WIDTHS = [320, 480, 640, 960, 1280, 1920, 2560] as const;
const DELIVERY = /^(https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/f_auto,q_auto)\//;

/**
 * Sizes of a picture that the browser can choose from, never wider than the original. A picture
 * served by the application has a single size, so it only brings its address.
 */
export function responsiveImage({
    url,
    width
}: {
    readonly url: string;
    readonly width: number | null;
}): { readonly src: string; readonly srcset?: string } {
    const base = DELIVERY.exec(url)?.[1];
    if (base === undefined) return { src: url };
    const path = url.slice(base.length);
    const smaller = IMAGE_WIDTHS.filter((size) => width === null || size < width);
    // An original wider than the last size is never needed.
    const isWider = width === null || smaller.length === IMAGE_WIDTHS.length;
    const sizes = isWider ? smaller : [...smaller, width];
    const srcset = sizes.map((size) => `${base},w_${size}${path} ${size}w`).join(', ');
    return { src: url, srcset };
}
