/**
 * Request-header construction: user headers, content negotiation and the
 * bearer token, each value sanitized before it is set.
 */

import { sanitizeHeaderName, sanitizeHeaderValue, ValidationError } from "./sanitize";

/** Build the headers of one request, refusing reserved or hostile values. */
export function buildHeaders(
  custom: Readonly<Record<string, string>>,
  accessToken: string | undefined,
  hasBody: boolean
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(custom)) {
    const name = sanitizeHeaderName(key);
    if (name.toLowerCase() === "authorization" || name.toLowerCase() === "host") {
      throw new ValidationError(`Header not allowed: ${name}`);
    }
    headers.set(name, sanitizeHeaderValue(value, name));
  }
  headers.set("Accept", "application/json");
  if (hasBody) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken !== undefined) {
    if (/[\r\n]/.test(accessToken)) {
      throw new ValidationError("Invalid CRLF sequence in header value: Authorization");
    }
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return headers;
}
