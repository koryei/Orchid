/**
 * Hostile-input guards shared by generated Azure resource-provider SDKs.
 *
 * Everything here treats its argument as untrusted: a base URL may not carry
 * credentials or a foreign protocol, a path parameter may not climb out of its
 * segment (even double-encoded), a header may not smuggle a second line, a JSON
 * payload may not rewrite a prototype or nest without bound, and a secret is
 * scrubbed from anything that can reach an error message.
 */
import { DATASHARE_DECODE_ROUNDS, DATASHARE_MAX_JSON_DEPTH, DATASHARE_MAX_JSON_NODES, DATASHARE_MAX_PATH_PARAM_LENGTH } from "./datashare-kit";

/** Object keys that would rewrite a prototype if they were merged. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** Header names that would let a caller rewrite the request framing. */
const CONNECTION_HEADERS: ReadonlySet<string> = new Set(["host", "content-length", "connection", "transfer-encoding"]);
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const HEADER_TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Value accepted as a query-string parameter. */
export type RpQueryValue = string | number | boolean | null | undefined;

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

/**
 * Validates an API root: HTTP(S) only, no embedded credentials and no query or
 * fragment that could redirect the request elsewhere.
 */
export function assertSafeApiBaseUrl(raw: string): URL {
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

/**
 * Encodes one path parameter after rejecting traversal, separators, control
 * characters and oversized values. Decoding is repeated so a double-encoded
 * payload is judged in its final form.
 */
export function assertSafePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > DATASHARE_MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${label}`);
  }
  const decoded = decodeRepeatedly(value, DATASHARE_DECODE_ROUNDS);
  if (decoded === "." || decoded === "..") {
    throw new Error(`Path traversal blocked in parameter: ${label}`);
  }
  if (/[/\\?#]/.test(decoded)) {
    throw new Error(`Illegal character in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Rejects header values carrying CR, LF or NUL, which would split the request. */
export function assertCleanHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects malformed header names and connection-level headers. */
export function assertRequestHeaderName(name: string): void {
  if (!HEADER_TOKEN.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (CONNECTION_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
}

/**
 * Rejects prototype-pollution keys and unbounded (deep or huge) JSON payloads.
 * The walk is iterative so a hostile payload cannot exhaust the call stack.
 */
export function assertSafeJsonPayload(value: unknown, label: string): void {
  const pending: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) {
      break;
    }
    visited += 1;
    if (visited > DATASHARE_MAX_JSON_NODES) {
      throw new Error(`JSON payload too large: ${label}`);
    }
    if (current.depth > DATASHARE_MAX_JSON_DEPTH) {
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
        if (POLLUTION_KEYS.has(key)) {
          throw new Error(`Prototype pollution blocked in ${label}: ${key}`);
        }
        pending.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
}

/** Removes known secrets from a message before it reaches a caller or a log. */
export function redactWithSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output;
}
