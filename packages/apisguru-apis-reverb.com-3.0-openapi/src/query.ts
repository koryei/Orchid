/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Path parameters of a templated endpoint (missing ones are rejected by the client). */
export type Params = Record<string, PathValue>;

/** Query parameters of an endpoint; array values are comma-joined. */
export type Query = Record<string, QueryValue | readonly (string | number)[]>;

/**
 * Serialise a query object into a URLSearchParams instance, skipping
 * `undefined`, `null` and empty-string values and comma-joining arrays.
 */
export function toSearchParams(query: Query): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      if (value.length > 0) params.set(key, value.join(","));
      continue;
    }
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  return params;
}

/** Fill `{placeholder}` segments of a path template, rejecting missing values. */
export function fillPathTemplate(template: string, params: Params): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${key} (${match})`);
    }
    return encodeURIComponent(String(value));
  });
}
