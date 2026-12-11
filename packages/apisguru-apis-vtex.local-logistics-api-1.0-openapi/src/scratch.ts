/**
 * Small structural guards shared by the MCP route metadata.
 *
 * They inspect untrusted JSON payloads without ever reading a value through
 * the prototype chain, so a hostile `__proto__` key cannot influence them.
 */

/** Narrow a value to a plain record, ignoring arrays and null. */
export function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** True when a record holds a non-empty string under `key`. */
export function text(value: unknown, key: string): boolean {
  const target = record(value);
  return target !== undefined && typeof target[key] === "string" && (target[key] as string).length > 0;
}

/** True when a record holds a finite number under `key`. */
export function number(value: unknown, key: string): boolean {
  const target = record(value);
  return target !== undefined && typeof target[key] === "number" && Number.isFinite(target[key] as number);
}

/** True when a record holds an array under `key`. */
export function list(value: unknown, key: string): unknown[] | undefined {
  const target = record(value);
  const item = target?.[key];
  return Array.isArray(item) ? item : undefined;
}
