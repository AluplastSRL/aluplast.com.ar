import type { Money } from '@repo/schemas';

/** Price as people read it in Argentina, for example `$ 1.234,00`. */
export function formatMoney({ amount, currency }: Money): string {
    return new Intl.NumberFormat('es-AR', { style: 'currency', currency }).format(amount / 100);
}
