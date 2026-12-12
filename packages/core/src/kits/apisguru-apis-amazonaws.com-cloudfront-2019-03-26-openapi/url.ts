/**
 * Origin-locked URL construction, path expansion and query building for the
 * Amazon CloudFront SDK (2019-03-26).
 *
 * Every request URL is derived from a configured base origin, path values are
 * traversal-checked, and query names are restricted to a safe charset.
 */

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const QUERY_KEY_PATTERN = /^[A-Za-z0-9_.-]+$/;

/** Rejects path parameter values that could escape their path segment. */
export function assertSafePathValue(name: string, value: string): void {
  let decoded = value;
  for (let round = 0; round < 4; round += 1) {
    if (/[/\\]/.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    if (decoded === "." || decoded === "..") {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      next = decoded;
    }
    if (next === decoded) break;
    decoded = next;
  }
  if (/[/\\]/.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`unsafe path parameter: ${name}`);
  }
}

/** Substitutes `{Name}` placeholders, rejecting empty or unsafe values. */
export function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`missing path parameter: ${name}`);
    }
    assertSafePathValue(name, value);
    return encodeURIComponent(value);
  });
}

/** Query entries with `undefined` values are dropped. */
export function appendQuery(
  path: string,
  query: Record<string, string | number | boolean | undefined>
): string {
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (!QUERY_KEY_PATTERN.test(key) || FORBIDDEN_KEYS.has(key)) {
      throw new Error(`invalid query parameter name: ${key}`);
    }
    params.append(key, String(value));
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${qs}${hash}`;
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("refusing to resolve a path containing control characters");
  }
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (normalized.startsWith("//") || normalized.startsWith("/\\")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  if (resolved.protocol !== base.protocol) {
    throw new Error(`refusing to resolve a foreign protocol path: ${path}`);
  }
  return resolved.toString();
}
