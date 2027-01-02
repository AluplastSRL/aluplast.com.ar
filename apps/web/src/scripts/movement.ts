/** Whether the visitor accepts movement. */
export const acceptsMovement = (): boolean =>
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
