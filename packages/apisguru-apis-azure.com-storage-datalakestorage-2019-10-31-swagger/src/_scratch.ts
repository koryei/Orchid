/**
 * Internal request helpers shared by the SDK client.
 */

/** Rejects header values containing CR/LF (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Drops undefined and empty header/query entries. */
export function compact(entries: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Lower-cased plain record of the response headers. */
export function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

/** Percent-encodes one required path parameter. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Percent-encodes every segment of a file or directory path. */
export function encodePath(value: string): string {
  const segments = value.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Missing required path parameter: path");
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}
