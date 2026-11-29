/** ¿El usuario pidió reducir el movimiento? (desplazamientos suaves pasan a instantáneos). */
export const movimientoReducido = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
