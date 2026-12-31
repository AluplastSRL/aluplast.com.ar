/**
 * Address of a link as people write it: `ejemplo.com`, an email or `/contacto/`. Answers
 * `null` if it cannot be used, which includes protocols that run code.
 */
export function toWebAddress({ text }: { readonly text: string }): string | null {
    const typed = text.trim();
    if (typed === '' || /\s/.test(typed)) return null;
    if (typed.startsWith('/')) return typed.startsWith('//') ? null : typed;
    if (/^(?:mailto|tel):./i.test(typed)) return typed;
    if (/^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(typed)) return `mailto:${typed}`;
    const full = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    const url = URL.canParse(full) ? new URL(full) : null;
    return url?.hostname.includes('.') && url.username === '' ? full : null;
}
