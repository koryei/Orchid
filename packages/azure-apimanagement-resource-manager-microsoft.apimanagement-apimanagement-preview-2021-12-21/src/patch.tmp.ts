/**
 * Request-hardening helpers shared by the SDK client.
 *
 * Every path segment and header value that reaches `fetch` passes through
 * these guards so hostile input cannot smuggle path-traversal segments, NUL
 * bytes or CRLF sequences into an outbound request.
 */

/** Path values accepted by the OpenAPI operations of this package. */
export type PathValue = string | number;

/** Read a path parameter, accepting only strings and numbers. */
export function pathValue(params: object, key: string): PathValue | undefined {
  const value: unknown = Reflect.get(params, key);
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  return undefined;
}

/**
 * Validate and percent-encode one path segment.
 *
 * Rejects separators (`/`, `\`), dot segments and NUL bytes before encoding so
 * the resulting URL can never escape the intended ARM resource path.
 */
export function sanitizePathSegment(key: string, value: PathValue): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("\u0000") || raw === "." || raw === "..") {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(raw);
}

/** Substitute the `{name}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: object): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = pathValue(params, key);
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathSegment(key, value);
  });
}

/** Reject CRLF sequences that would split a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}
