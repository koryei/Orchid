/**
 * Helpers converting typed query objects into OpenAPI query parameters.
 */
import type { QueryParams } from "./client.js";

type Entries = Array<[string, unknown]>;

function entriesOf(input: object): Entries {
  return Object.entries(input) as Entries;
}

function isQueryScalar(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

/** Drops `undefined`/`null` entries and keeps arrays as repeated parameters. */
export function toQueryParams(input: object): QueryParams {
  const out: { [key: string]: string | number | boolean | readonly (string | number)[] } = {};
  for (const [key, value] of entriesOf(input)) {
    if (value === undefined || value === null) continue;
    if (isQueryScalar(value)) out[key] = value;
    else if (Array.isArray(value)) out[key] = value as readonly (string | number)[];
  }
  return out;
}

/** Removes the listed keys from an object, returning a plain mutable record. */
export function omit(input: object, keys: readonly string[]): { [key: string]: unknown } {
  const blocked = new Set(keys);
  const out: { [key: string]: unknown } = {};
  for (const [key, value] of entriesOf(input)) {
    if (blocked.has(key)) continue;
    out[key] = value;
  }
  return out;
}

/** Renames keys according to `mapping` and drops every key in `drop`. */
export function remap(
  input: object,
  mapping: { readonly [key: string]: string | undefined },
  drop: readonly string[] = []
): { [key: string]: unknown } {
  const entries = entriesOf(input);
  const source: { [key: string]: unknown } = {};
  for (const [key, value] of entries) source[key] = value;
  const out: { [key: string]: unknown } = {};
  const handled = new Set<string>();
  for (const [from, to] of Object.entries(mapping)) {
    handled.add(from);
    const value = source[from];
    if (to === undefined || value === undefined || value === null) continue;
    out[to] = value;
  }
  for (const key of drop) handled.add(key);
  for (const [key, value] of entries) {
    if (handled.has(key)) continue;
    out[key] = value;
  }
  return out;
}
