import { sanitizeHeaderValue } from "./_scratch";

/** RFC 7230 token characters allowed in a header field name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Rejects header names that could smuggle a second header or a newline. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/** Copies a caller supplied header map, validating every name and value. */
export function safeHeaders(source: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(source)) {
    out[assertHeaderName(name)] = sanitizeHeaderValue(String(value));
  }
  return out;
}
