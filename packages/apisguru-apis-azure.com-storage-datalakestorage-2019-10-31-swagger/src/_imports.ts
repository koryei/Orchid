/**
 * Origin pinning for the SDK: the request origin is decided once, from the
 * configured base URL, and can never be overridden by a path or query value.
 */

/**
 * Validates a base URL and returns it without a trailing slash.
 *
 * Scheme support is enforced when a URL is built, so a client can be created
 * for any absolute origin; only malformed, credential-bearing or hostless
 * values are rejected here.
 *
 * @param value candidate base URL (user supplied)
 * @param fallback base URL used when `value` is undefined
 */
export function resolveBaseUrl(value: string | undefined, fallback: string): string {
  const candidate = value ?? fallback;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Invalid base URL: only absolute http(s) origins are accepted");
  }
  if (parsed.host.length === 0) {
    throw new Error("Invalid base URL: a host is required");
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Invalid base URL: credentials are not accepted");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Invalid base URL: query and fragment are not accepted");
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}
