import type { ComponentProps } from 'react';

/** Small picture of a row. Its row already says what it is. */
export function Thumbnail({ url }: { readonly url: string }) {
    return (
        <img
            src={url}
            alt=""
            loading="lazy"
            className="size-10 rounded-control border border-line object-cover"
        />
    );
}

/** Sample of a color that has no picture. */
export function ColorSample({ color }: { readonly color: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 1 1"
            className="size-10 rounded-control border border-line"
        >
            <rect width="1" height="1" fill={color} />
        </svg>
    );
}

/** Whole picture, without cutting it. */
export function Picture({ url, alt }: { readonly url: string; readonly alt: string }) {
    return (
        <img
            src={url}
            alt={alt}
            className="max-h-60 w-full rounded-control border border-line bg-canvas object-contain"
        />
    );
}

/** Progress of something that is being sent, from 0 to 100. */
export function ProgressBar({
    label,
    ...props
}: { readonly label: string } & Pick<ComponentProps<'progress'>, 'value'>) {
    return <progress {...props} aria-label={label} max={100} className="w-full accent-primary" />;
}
