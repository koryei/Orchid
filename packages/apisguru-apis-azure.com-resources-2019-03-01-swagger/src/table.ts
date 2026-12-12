/**
 * A half-open range `[from, to)` over a sequence of items.
 *
 * The clamp helper is shared: the benchmark and the SDK table both use it.
 */
export interface Slice {
  readonly from: number;
  readonly to: number;
}

/** Clamp a slice to the bounds of a sequence of `size` items. */
export function clampSlice(slice: Slice, size: number): Slice {
  const from = Math.max(0, Math.min(slice.from, size));
  const to = Math.max(from, Math.min(slice.to, size));
  return { from, to };
}
