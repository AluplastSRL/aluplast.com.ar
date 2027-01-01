/** Message that a visitor sends about a product, with only what was chosen. */
export function inquiryMessage({
    product,
    choices
}: {
    readonly product: string;
    readonly choices: readonly { readonly title: string; readonly name: string }[];
}): string {
    const chosen = choices.map(({ title, name }) => ` ${title}: ${name}.`).join('');
    return `Hola, quiero consultar por ${product}.${chosen}`;
}
