/** Place on the map. `NaN` stands for something written that is not a place. */
export interface Coordinates {
    readonly latitude: number | null;
    readonly longitude: number | null;
}

/** Reads what maps copy, for example `-32.4825, -58.2372`. */
export function parseCoordinates({ text }: { readonly text: string }): Coordinates {
    if (text.trim() === '') return { latitude: null, longitude: null };
    const match = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
    const [latitude, longitude] = [Number(match?.[1]), Number(match?.[2])];
    const isPlace = Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
    return isPlace ? { latitude, longitude } : { latitude: Number.NaN, longitude: Number.NaN };
}

/** Text of a place, or empty if it is not complete. */
export function formatCoordinates({ latitude, longitude }: Coordinates): string {
    if (latitude === null || longitude === null) return '';
    return Number.isNaN(latitude) || Number.isNaN(longitude) ? '' : `${latitude}, ${longitude}`;
}
