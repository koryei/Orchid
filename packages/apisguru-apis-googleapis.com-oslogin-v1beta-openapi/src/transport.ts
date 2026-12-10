/**
 * Web-standard transport primitives shared by the OS Login SDK client.
 *
 * Kept out of `client.ts` so the request lifecycle stays readable: path
 * templating, query encoding, header sanitisation and backoff sleep.
 */

/** Value accepted as a query-string parameter. */
export type QueryEntry = string | number | boolean | null | undefined | readonly string[];

/** Percent-encode a path value while preserving `/` separators. */
export function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitute `{param}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string) => {
    const value = values[rawKey];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${rawKey}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Append query entries to `url`, skipping empty values.
 *
 * Google APIs use `style: form` with `explode: true`, so array parameters are
 * repeated rather than comma-joined. `query` is typed structurally so
 * interface-shaped parameter objects (no index signature) are accepted.
 */
export function appendQuery(url: URL, query: object): void {
  const entries = Object.entries(query) as readonly (readonly [string, QueryEntry])[];
  for (const [key, value] of entries) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "string") {
      if (value !== "") {
        url.searchParams.set(key, value);
      }
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, String(value));
      continue;
    }
    for (const item of value) {
      url.searchParams.append(key, item);
    }
  }
}

/** Reject header values carrying CR/LF (header-injection defence). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used for exponential backoff. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
