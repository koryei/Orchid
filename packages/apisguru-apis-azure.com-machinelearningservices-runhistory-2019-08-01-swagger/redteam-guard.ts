/**
 * Hostile payload builders shared by the red-team regression suite.
 *
 * Kept outside `src/` on purpose: these are attack fixtures, never shipped
 * with the SDK.
 */

/** Build a deeply nested object around `leaf` (used for stack/DoS probes). */
export function deepNest(depth: number, leaf: Record<string, unknown>): Record<string, unknown> {
  let current: Record<string, unknown> = leaf;
  for (let i = 0; i < depth; i += 1) {
    current = { nested: current };
  }
  return current;
}

/** A JSON object carrying `__proto__` and `constructor.prototype` payloads. */
export function pollutedObject(): Record<string, unknown> {
  return JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}') as Record<
    string,
    unknown
  >;
}

/** A JSON object whose keys are hostile but whose values are valid strings. */
export function pollutedStringMap(): Record<string, string> {
  return JSON.parse('{"ok":"v","__proto__":"v","constructor":"v"}') as Record<string, string>;
}

/** A string long enough to trip the oversized-payload guard. */
export function oversizedString(length = 9000): string {
  return "a".repeat(length);
}
