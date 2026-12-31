/**
 * Part of PDFKit 0.21 that the API uses. The package has no types and the ones published
 * by the community describe an older version, without the font registry.
 */
declare module 'pdfkit' {
    export class PDFDocument {
        constructor(options?: {
            readonly size?: string;
            readonly layout?: 'portrait' | 'landscape';
            readonly margins?: Readonly<Record<'top' | 'right' | 'bottom' | 'left', number>>;
            readonly bufferPages?: boolean;
            readonly font?: string;
            readonly lang?: string;
            readonly info?: { readonly Title?: string };
        });
        readonly y: number;
        readonly page: {
            readonly width: number;
            readonly height: number;
            readonly margins: Record<'top' | 'right' | 'bottom' | 'left', number>;
        };
        font(name: string, size?: number): this;
        fillColor(color: string): this;
        moveDown(lines?: number): this;
        text(
            text: string,
            x?: number,
            y?: number,
            options?: {
                readonly width?: number;
                readonly align?: 'left' | 'right';
                readonly lineBreak?: boolean;
            }
        ): this;
        heightOfString(text: string, options: { readonly width: number }): number;
        rect(x: number, y: number, width: number, height: number): this;
        fill(color: string): this;
        addPage(): this;
        bufferedPageRange(): { readonly start: number; readonly count: number };
        switchToPage(page: number): this;
        on(event: 'data', listener: (chunk: Uint8Array) => void): this;
        on(event: 'end', listener: () => void): this;
        on(event: 'error', listener: (error: Error) => void): this;
        end(): void;
    }

    export function registerStdFonts(...fonts: readonly unknown[]): void;
}

declare module 'pdfkit/standard-fonts/*' {
    const font: unknown;
    // biome-ignore lint/style/noDefaultExport: the package exports it like this
    export default font;
}
