/**
 * Web-Standards transport helpers shared by the SDK client.
 *
 * Only `URL`, `URLSearchParams`, `Headers`, `AbortController` and `fetch` are
 * used, so the client stays zero-dependency and runs on any modern runtime.
 */

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape that origin.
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
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values are repeated once per item.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Encodes one path segment so a value can never escape its slot. */
export function segment(value: string): string {
  return encodeURIComponent(value);
}

/** Path parameter values accepted by {@link fillPath}. */
export type PathValue = string | number | boolean | undefined;

/**
 * Substitutes `{name}` placeholders in an OpenAPI path template.
 *
 * @throws Error when a placeholder has no supplied value.
 */
export function fillPath(template: string, params: Record<string, PathValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return segment(String(value));
  });
}

/** Statuses worth retrying with backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Parses a response body, falling back to raw text for non-JSON payloads. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Computes the backoff delay for `attempt`, honouring a `Retry-After` header
 * (in seconds) and otherwise growing linearly from `baseDelayMs`.
 */
export function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Deterministic, dependency-free hash used for request idempotency tokens. */
export function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
