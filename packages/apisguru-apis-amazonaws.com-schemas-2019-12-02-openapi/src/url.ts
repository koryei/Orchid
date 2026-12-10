/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path or path parameter can never redirect a request to a foreign host.
 */

/** Value a query parameter may carry. */
export type QueryValue = string | number | boolean | readonly (string | number)[];

/** Map of query parameter names to (optionally absent) values. */
export type QueryParams = Record<string, QueryValue | undefined>;

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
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
  url.hash = "";
  return url.toString();
}

/**
 * Replaces `{name}` placeholders in a path template with URI-encoded values.
 *
 * Values are percent-encoded, so a resource ARN's `/` and `:` can never escape
 * its path segment. Only `..` traversal sequences are rejected outright,
 * because dots survive encoding.
 *
 * @throws Error when a placeholder has no value or a value is a traversal.
 */
export function substitutePathParams(
  template: string,
  params: Record<string, string | number> = {}
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw.includes("..")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values repeat the key.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  const { path: head, fragment } = splitFragment(path);
  const tail = fragment.length > 0 ? `#${fragment}` : "";
  if (qs.length === 0) {
    return `${head}${tail}`;
  }
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Splits a documented path like `/x#type` into its path and fragment parts. */
export function splitFragment(path: string): { path: string; fragment: string } {
  const at = path.indexOf("#");
  return at < 0
    ? { path, fragment: "" }
    : { path: path.slice(0, at), fragment: path.slice(at + 1) };
}
