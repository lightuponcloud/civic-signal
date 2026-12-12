// Motion preference helper. The page background is a static generated tree (img/tree.svg), so there is no animation loop here.
export const prefersReducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
