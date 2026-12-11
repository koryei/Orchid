/**
 * Hardening primitives shared by the SDK client: SSRF and path-traversal
 * guards, header-injection filters, prototype-pollution and payload-size
 * limits, plus secret redaction for error messages.
 */

/** Maximum nesting depth accepted for a JSON request body or query bag. */
export const MAX_JSON_DEPTH = 10;

/** Maximum number of nodes accepted for a JSON request body or query bag. */
export const MAX_JSON_NODES = 5000;

/** Maximum length accepted for a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set(["host", "content-length", "connection", "transfer-encoding"]);
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function decodeRepeatedly(value: string, rounds: number): string {
  let current = value;
  for (let index = 0; index < rounds; index += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Validate an API root: HTTP(S) only, no embedded credentials, no query or fragment. */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/** Encode one path parameter after rejecting traversal, separator and control characters. */
export function assertSafePathValue(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  const decoded = decodeRepeatedly(value, 3);
  if (decoded === "." || decoded === "..") {
    throw new Error(`Path traversal blocked in parameter: ${label}`);
  }
  if (/[/\\?#]/.test(decoded)) {
    throw new Error(`Illegal character in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Reject header values that could smuggle a second header line. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject malformed or connection-level header names. */
export function assertHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
}

/** Reject prototype-pollution keys and unbounded (deep or huge) JSON payloads. */
export function assertSafeJson(value: unknown, label: string): void {
  const pending: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) {
      break;
    }
    visited += 1;
    if (visited > MAX_JSON_NODES) {
      throw new Error(`JSON payload too large: ${label}`);
    }
    if (current.depth > MAX_JSON_DEPTH) {
      throw new Error(`JSON payload nested too deeply: ${label}`);
    }
    const node = current.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        pending.push({ node: item, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution blocked in ${label}: ${key}`);
        }
        pending.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
}

/** Remove secrets from a message before it reaches a caller or a log. */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;
