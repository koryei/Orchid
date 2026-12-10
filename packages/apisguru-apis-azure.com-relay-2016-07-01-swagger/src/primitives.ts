/** Compact shared primitives used by every generated operation. */

/** HTTP status codes that are safe to retry. */
export const RETRYING: readonly number[] = [429, 502, 503, 504];

/** Reject header values containing CRLF sequences (header injection). */
export function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal sequences and percent-encode a path parameter. */
export function pathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || /[\/\\]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Promise-based timer used by the retry backoff. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
