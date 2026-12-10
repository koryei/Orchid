/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | null
  | undefined;

/**
 * Percent-encodes a single path segment, rejecting traversal and CRLF payloads.
 */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Unsafe path parameter: CRLF sequence");
  }
  if (raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Appends query parameters to a path, preserving any existing query and
 * fragment. Array values are repeated, empty values are dropped.
 */
export function appendQuery(path: string, query: Record<string, QueryValue>): string {
  const hashIndex = path.indexOf("#");
  const fragment = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const head = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const queryIndex = head.indexOf("?");
  const base = queryIndex >= 0 ? head.slice(0, queryIndex) : head;
  const existing = queryIndex >= 0 ? head.slice(queryIndex + 1) : "";
  const parts: string[] = existing.length > 0 ? [existing] : [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  const search = parts.join("&");
  return `${base}${search.length > 0 ? `?${search}` : ""}${fragment}`;
}

/**
 * Resolves a relative path against a base URL, refusing anything that would
 * escape the configured origin (protocol-relative or backslash tricks).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.startsWith("//") || path.startsWith("/\\") || path.includes("\\")) {
    throw new Error(`Refusing to resolve foreign origin path: ${path}`);
  }
  const resolved = new URL(path, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`Refusing to resolve foreign origin: ${resolved.origin}`);
  }
  return resolved.toString();
}
