import type { BranchPublicResponse, SocialNetwork } from '@repo/schemas';

export const NETWORK_NAMES: Readonly<Record<SocialNetwork, string>> = {
    facebook: 'Facebook',
    instagram: 'Instagram',
    youtube: 'YouTube',
    tiktok: 'TikTok'
};

/** Digits of a phone without the trunk zero, which is not part of an international number. */
const digitsOf = (phone: string): string => phone.replace(/\D/g, '').replace(/^(549?)0/, '$1');

/** Address that opens a conversation in WhatsApp, with the message already written if given. */
export function whatsappHref({
    phone,
    message
}: {
    readonly phone: string;
    readonly message?: string;
}): string {
    const address = `https://wa.me/${digitsOf(phone)}`;
    return message === undefined ? address : `${address}?text=${encodeURIComponent(message)}`;
}

/** Address that calls a phone. A number with country code carries its plus sign. */
export function phoneHref({ phone }: { readonly phone: string }): string {
    return `tel:${phone.trim().startsWith('+') ? '+' : ''}${digitsOf(phone)}`;
}

/** Street of a branch, without the postcode, town and province that its name already says. */
export function streetOf({ address }: Pick<BranchPublicResponse, 'address'>): string | null {
    return address?.replace(/, [A-Z]\d{4} .*$/, '') ?? null;
}
