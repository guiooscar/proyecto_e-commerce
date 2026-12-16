/**
 * Sistema centralizado de Motion Design para ATELIER.
 *
 * Escala de duraciones:
 * - micro: 120–200 ms (hover de iconos, swatches, contadores, press)
 * - button: 150–250 ms (transiciones de botones y CTA)
 * - reveal: 250–450 ms (aparición de títulos, tarjetas, secciones)
 * - panel: 250–350 ms (drawers, menús móviles, barras fijas)
 */
export const MOTION_DURATION = {
  micro: 160,
  button: 200,
  panel: 300,
  reveal: 380,
  image: 420,
} as const;

export const MOTION_EASING = {
  /** Curva editorial desacelerada para entradas y paneles */
  editorial: "cubic-bezier(0.22, 1, 0.36, 1)",
  /** Curva estándar para interacciones bidireccionales */
  standard: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

export const MOTION_STAGGER = {
  categoryMs: 45,
  productMs: 55,
  maxDelayMs: 320,
} as const;

export function getStaggerDelay(index: number, stepMs: number): number {
  return Math.min(index * stepMs, MOTION_STAGGER.maxDelayMs);
}
