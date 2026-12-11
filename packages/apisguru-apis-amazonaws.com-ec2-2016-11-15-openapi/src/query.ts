/**
 * Wire helpers for the AWS Query protocol: parameter flattening and
 * origin-locked URL construction.
 */

/** Parameters of one API call: nested objects and arrays are allowed. */
export type Ec2Params = Record<string, unknown>;

function flattenInto(prefix: string, value: unknown, out: Array<[string, string]>): void {
  if (value === undefined || value === null) {
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      flattenInto(`${prefix}.${index + 1}`, item, out);
    });
    return;
  }
  if (typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      flattenInto(prefix.length === 0 ? key : `${prefix}.${key}`, nested, out);
    }
    return;
  }
  out.push([prefix, String(value)]);
}

/**
 * Flattens `params` into an AWS Query string: lists become `Name.1`,
 * `Name.2`, structures become `Name.Member`, and empty values are dropped.
 */
export function serializeParams(params: Ec2Params): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    flattenInto(key, value, entries);
  }
  return new URLSearchParams(entries).toString();
}

/** Inserts `query` before the `#fragment` of `path`, keeping the selector intact. */
export function appendQuery(path: string, query: string): string {
  if (query.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${query}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the configured origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
