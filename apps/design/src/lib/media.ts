import { mediaEnvSchema, parseEnv } from '@repo/config';
import { resolveImageUrl } from '@repo/media';

/** Resolves the URL of the provisional image according to the media settings. */
export function getPlaceholderImageUrl(): string {
    const env = parseEnv({ schema: mediaEnvSchema, source: process.env });
    return resolveImageUrl({
        publicId: 'placeholder',
        mode: env.MEDIA_MODE,
        cloudName: env.CLOUDINARY_CLOUD_NAME
    });
}
