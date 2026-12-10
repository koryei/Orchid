/**
 * Shared low-level helpers for the Transavia Airports SDK.
 */
import { parseBody } from "./body";

export { parseBody };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Drop `undefined`, `null` and empty-string query values. */
export function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Substitute `{name}` placeholders, URI-encoding each value. */
export function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (token: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key} for ${template}`);
    }
    return encodeURIComponent(value);
  });
}
