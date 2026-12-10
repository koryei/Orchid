/** Small URL helpers shared by the SDK client. Zero dependencies. */

/** A value accepted in a query string slot. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | undefined
  | null;

/** Query string parameters keyed by name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters keyed by the placeholder name used in the OpenAPI path. */
export type PathParams = Record<string, string | number>;

/** Appends `params` to `path`, keeping any existing query string and fragment. */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      search.append(key, String(item));
    }
  }
  const encoded = search.toString();
  if (encoded.length === 0) return path;
  const hashIndex = path.indexOf("#");
  const head = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const tail = hashIndex >= 0 ? path.slice(hashIndex) : "";
  return `${head}${head.includes("?") ? "&" : "?"}${encoded}${tail}`;
}

/** Substitutes `{name}` placeholders with percent-encoded values. */
export function fillPath(path: string, params: PathParams = {}): string {
  return path.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : encodeURIComponent(String(value));
  });
}

/** Drops the `#fragment` marker that OpenAPI uses to disambiguate shared paths. */
export function requestPath(path: string): string {
  const hashIndex = path.indexOf("#");
  return hashIndex >= 0 ? path.slice(0, hashIndex) : path;
}

/** Resolves `path` against `baseUrl`, refusing to escape the base origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const target = new URL(path, base);
  if (target.origin !== base.origin) {
    throw new Error(`refusing to call foreign origin ${target.origin} (expected ${base.origin})`);
  }
  return target.toString();
}
