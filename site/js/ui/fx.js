// Motion preference helper. The page background is a static contour map (img/topo.svg), so there is no animation loop here.
export const prefersReducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
