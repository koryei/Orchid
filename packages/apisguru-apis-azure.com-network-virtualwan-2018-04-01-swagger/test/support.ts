/**
 * Small collection of hostile-input helpers used by the red-team suite to
 * build attack payloads without type suppression directives.
 */

/** Parse a JSON literal into an untyped value (used to forge hostile objects). */
export function parseHostile(json: string): unknown {
  return JSON.parse(json);
}

/** Build a nested object of `depth` levels (denial-of-service probe). */
export function deeplyNested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { nested: value };
  }
  return value;
}

/** Build an array of `count` strings of `size` characters (oversized payload). */
export function oversized(count: number, size: number): unknown {
  return Array.from({ length: count }, () => "a".repeat(size));
}

/** Repeat `unit` until the result is at least `length` characters. */
export function repeatTo(unit: string, length: number): string {
  return unit.repeat(Math.ceil(length / unit.length) + 1).slice(0, length);
}
