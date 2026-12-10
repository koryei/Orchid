/**
 * Security hardening primitives shared by the SDK client and the MCP server.
 *
 * Every guard rejects hostile input by throwing a `TypeError` whose message
 * never echoes the offending value, so credentials cannot leak into logs.
 */

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\r\n\0]/;
const DOT_SEGMENT = /(?:^|[\\/])\.\.?(?:[\\/]|$)/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEYS: readonly string[] = [
  "authorization",
  "proxy-authorization",
  "x-amz-security-token",
  "x-api-key",
  "cookie",
  "set-cookie",
];

const HEADER_SECRET =
  /(authorization|proxy-authorization|x-amz-security-token|x-api-key|cookie|set-cookie)\s*[:=]\s*(?:bearer\s+)?[^\s,;"']+/gi;
const BEARER_SECRET = /\bbearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const AWS_KEY_ID = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;

/** Maximum object nesting accepted in a request body or MCP input. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Maximum number of values visited while walking a payload. */
export const MAX_PAYLOAD_NODES = 20_000;
/** Maximum serialized size of one MCP tool input, in characters. */
export const MAX_MCP_INPUT_CHARS = 2_000_000;

/**
 * Rejects header names outside the RFC 7230 token grammar and header values
 * containing CR, LF or NUL (response-splitting / header injection).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new TypeError("Unsafe header name rejected");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new TypeError("Unsafe header value rejected");
  }
}

/**
 * Walks a payload and rejects prototype-polluting keys plus pathological
 * nesting or breadth that could exhaust memory or the stack.
 */
export function assertSafePayload(value: unknown): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES || entry.depth > MAX_PAYLOAD_DEPTH) {
      throw new TypeError("Payload rejected: nesting or size limit exceeded");
    }
    if (Array.isArray(entry.value)) {
      for (const item of entry.value) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (entry.value !== null && typeof entry.value === "object") {
      const record = entry.value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new TypeError("Payload rejected: forbidden key");
        }
        stack.push({ value: record[key], depth: entry.depth + 1 });
      }
    }
  }
}

/**
 * Validates an MCP tool input before it reaches a Zod schema: no polluting
 * keys, bounded nesting, and a bounded serialized size.
 */
export function assertSafeInput(value: unknown): void {
  assertSafePayload(value);
  let encoded = "";
  try {
    encoded = JSON.stringify(value) ?? "";
  } catch {
    throw new TypeError("MCP input rejected: payload is not serializable");
  }
  if (encoded.length > MAX_MCP_INPUT_CHARS) {
    throw new TypeError("MCP input rejected: payload exceeds the size limit");
  }
}

/**
 * Rejects dot-segments, encoded slashes and encoded dot-segments in the path
 * portion of a request target. Query strings and fragments are untouched.
 */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path)) {
    throw new TypeError("Refusing unsafe path: control characters");
  }
  const head = path.split(/[?#]/)[0] ?? "";
  let decoded = head;
  try {
    decoded = decodeURIComponent(head);
  } catch {
    decoded = head;
  }
  if (DOT_SEGMENT.test(decoded) || ENCODED_TRAVERSAL.test(head)) {
    throw new TypeError("Refusing unsafe path: traversal sequence detected");
  }
}

/**
 * Validates a base URL: HTTP(S) only, no embedded credentials, no control
 * characters. Returns the parsed URL.
 */
export function assertSafeBaseUrl(raw: string): URL {
  if (CONTROL_CHARS.test(raw)) {
    throw new TypeError("Refusing unsafe base URL");
  }
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new TypeError("Refusing base URL with an unsupported protocol");
  }
  if (url.username !== "" || url.password !== "") {
    throw new TypeError("Refusing base URL with embedded credentials");
  }
  return url;
}

/**
 * Removes credentials from free-form text before it is put into an error
 * message or a log line.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(HEADER_SECRET, (_match: string, name: string) => `${name}: [REDACTED]`)
    .replace(BEARER_SECRET, "Bearer [REDACTED]")
    .replace(AWS_KEY_ID, "[REDACTED]");
}

/** Recursively redacts credential-bearing strings and keys of a JSON value. */
export function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (key === "__proto__") {
        continue;
      }
      out[key] = SECRET_KEYS.includes(key.toLowerCase()) ? "[REDACTED]" : redactValue(entry);
    }
    return out;
  }
  return value;
}

/**
 * Deduplicates concurrent refreshes of a short-lived credential so parallel
 * requests cannot race a token refresh (single-flight).
 */
export class SingleFlightToken {
  private readonly provider: () => string | Promise<string>;
  private pending: Promise<string> | null = null;

  constructor(provider: () => string | Promise<string>) {
    this.provider = provider;
  }

  /** Resolves the credential, sharing one in-flight refresh across callers. */
  get(): Promise<string> {
    if (this.pending === null) {
      this.pending = Promise.resolve()
        .then(() => this.provider())
        .then((token) => String(token))
        .finally(() => {
          this.pending = null;
        });
    }
    return this.pending;
  }
}
