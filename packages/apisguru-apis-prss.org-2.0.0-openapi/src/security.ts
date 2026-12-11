/**
 * Hardening primitives shared by the ContentDepot SDK client and MCP server:
 * origin pinning, path/query/header sanitisation, prototype-pollution and
 * payload-size guards, secret redaction and a single-flight token mutex.
 */

/** Largest JSON payload accepted from a caller (256 KiB). */
export const MAX_PAYLOAD_BYTES = 262_144;

/** Deepest object nesting accepted from a caller. */
export const MAX_PAYLOAD_DEPTH = 12;

/** Longest single string accepted from a caller. */
export const MAX_STRING_LENGTH = 8_192;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const PATH_SEGMENT = /^[A-Za-z0-9._~:@!$&'()*+,;=-]+$/;
const QUERY_NAME = /^[A-Za-z0-9._~-]+$/;
const BEARER = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const KEYED_SECRET = /((?:x-api-key|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret)["']?\s*[:=]\s*["']?)[A-Za-z0-9._~+/=-]{8,}/gi;

/**
 * Validate an absolute request URL: only http(s), no embedded credentials and
 * exactly the origin the client was configured with (blocks SSRF overrides).
 */
export function assertSafeUrl(url: URL, expectedOrigin: string): URL {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed");
  }
  if (url.origin !== expectedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Encode one path parameter, refusing traversal and encoded separators. */
export function sanitizePathParam(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > 512) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw) || raw.includes("..") || raw.includes("%") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Rejected path traversal sequence in parameter: ${name}`);
  }
  if (!PATH_SEGMENT.test(raw)) {
    throw new Error(`Rejected unsafe characters in parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Validate a header name against the RFC 7230 token production. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Reject CRLF and control characters that would split a header. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value.replace(/\t/g, ""))) {
    throw new Error("Invalid control character or CRLF sequence in header value");
  }
  return value;
}

/** Validate a query parameter name and value before it reaches the URL. */
export function assertSafeQuery(name: string, value: string): void {
  if (DANGEROUS_KEYS.has(name) || !QUERY_NAME.test(name)) {
    throw new Error(`Rejected query parameter name: ${name.slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Rejected control characters in query parameter: ${name.slice(0, 32)}`);
  }
}

/**
 * Walk a caller supplied value and reject prototype-polluting keys, excessive
 * nesting, oversized strings and cycles before it is trusted or serialised.
 */
export function assertSafePayload(value: unknown, label = "payload"): void {
  const seen = new Set<object>();
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  for (;;) {
    const entry = stack.pop();
    if (entry === undefined) {
      return;
    }
    const { node, depth } = entry;
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error(`Rejected ${label}: nesting deeper than ${MAX_PAYLOAD_DEPTH}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new Error(`Rejected ${label}: string longer than ${MAX_STRING_LENGTH}`);
      }
      continue;
    }
    if (node === null || typeof node !== "object" || seen.has(node)) {
      continue;
    }
    seen.add(node);
    for (const key of Object.keys(node)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Rejected ${label}: unsafe key ${key}`);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}

/** Serialise a JSON request body after validating it. */
export function toJsonBody(value: unknown): string {
  assertSafePayload(value, "request body");
  const text = JSON.stringify(value);
  if (text === undefined) {
    throw new Error("Request body is not serialisable");
  }
  if (text.length > MAX_PAYLOAD_BYTES) {
    throw new Error(`Rejected request body: exceeds ${MAX_PAYLOAD_BYTES} bytes`);
  }
  return text;
}

/** Remove bearer tokens, keyed secrets and one known secret from text. */
export function redactSecrets(text: string, secret?: string): string {
  const withoutKnown = secret !== undefined && secret.length > 0 ? text.split(secret).join("[REDACTED]") : text;
  return withoutKnown.replace(BEARER, "$1[REDACTED]").replace(KEYED_SECRET, "$1[REDACTED]");
}

/** Wrap any thrown value into an Error whose message carries no secrets. */
export function toSafeError(error: unknown, secret?: string): Error {
  const message = error instanceof Error ? error.message : "Request failed";
  const wrapped = new Error(redactSecrets(message, secret));
  wrapped.name = error instanceof Error ? error.name : "Error";
  return wrapped;
}

/**
 * Single-flight mutex for OAuth token refreshes: concurrent callers share one
 * in-flight refresh, and a rejected refresh releases the lock for the next try.
 */
export class TokenMutex {
  private pending: Promise<string> | null = null;

  /** True while a refresh is in flight. */
  get refreshing(): boolean {
    return this.pending !== null;
  }

  /** Run `load` once for all concurrent callers and return its token. */
  async refresh(load: () => Promise<string>): Promise<string> {
    const current = this.pending;
    if (current !== null) {
      return current;
    }
    const next = load();
    this.pending = next;
    try {
      return await next;
    } finally {
      this.pending = null;
    }
  }
}
