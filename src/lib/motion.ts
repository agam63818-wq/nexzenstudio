/** Shared motion tokens: fast, transform/opacity only, under 600ms. */
export const EASE = [0.22, 1, 0.36, 1] as const;

export const DUR = { fast: 0.32, base: 0.45, slow: 0.6 } as const;

export const fadeUp = (y = 18) => ({
  hidden: { opacity: 0, y },
  visible: { opacity: 1, y: 0 },
});

export const stagger = (i: number, step = 0.06, base = 0.05) => ({
  delay: base + i * step,
});
