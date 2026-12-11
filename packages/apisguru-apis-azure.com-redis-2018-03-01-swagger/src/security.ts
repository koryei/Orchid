/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Everything here is pure and dependency-free: SSRF/base-URL validation, path
 * traversal detection (including encoded and double-encoded payloads), header
 * and CRLF validation, prototype-pollution scrubbing, payload size/nesting
 * bounds, and secret redaction for error messages.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const MAX_DEPTH = 8;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_STRING = 8_192;
const MAX_KEY = 256;

/** True when an object key could poison a prototype chain. */
export function unsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Decode a value at most twice so double-encoded traversal payloads are seen. */
export function decodeParam(raw: string): string {
  let out = raw;
  for (let round = 0; round < 2; round += 1) {
    try {
      out = decodeURIComponent(out);
    } catch {
      return out;
    }
  }
  return out;
}

/**
 * Reject path parameter values that could escape their segment.
 *
 * The value is never echoed back, so a secret passed by mistake cannot leak
 * through the thrown error.
 */
export function assertPathValue(key: string, raw: string): void {
  const probe = decodeParam(raw).replace(/\\/g, "/");
  if (probe.includes("..") || probe.includes("/") || CONTROL.test(probe) || CONTROL.test(raw)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

/** Validate a header value, refusing CRLF and other control characters. */
export function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a base URL, blocking credential-based origin override. */
export function assertBaseUrl(base: URL): void {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing base URL with embedded credentials (SSRF blocked)");
  }
  if (base.hostname === "" || CONTROL.test(base.href)) {
    throw new Error("Refusing malformed base URL (SSRF blocked)");
  }
}

/** Deep-copy a request body while dropping prototype-poisoning keys. */
export function cleanPayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => cleanPayload(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (unsafeKey(key)) continue;
      out[key] = cleanPayload(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Replace every occurrence of a secret inside a string. */
export function redact(text: string, secret: string | undefined): string {
  if (!secret) return text;
  return text.split(secret).join("[REDACTED]");
}

/** Recursively redact a secret from an arbitrary decoded value. */
export function scrub(value: unknown, secret: string): unknown {
  if (typeof value === "string") return redact(value, secret);
  if (Array.isArray(value)) return value.map((item) => scrub(item, secret));
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = scrub(item, secret);
    }
    return out;
  }
  return value;
}

/**
 * Return an error whose message (and string body) never contains the token.
 *
 * The prototype is preserved, so an `ApiError` stays an `ApiError` and callers
 * can still read `status` and the redacted `body`.
 */
export function sanitizeError(error: unknown, secret: string | undefined): unknown {
  if (!secret || !(error instanceof Error)) return error;
  const source = error as Error & { status?: unknown; body?: unknown };
  const next = Object.create(Object.getPrototypeOf(source)) as Error & { status?: unknown; body?: unknown };
  next.name = source.name;
  next.message = redact(source.message, secret);
  if (source.status !== undefined) next.status = source.status;
  if (source.body !== undefined) next.body = scrub(source.body, secret);
  return next;
}

/**
 * Bound untrusted MCP input: maximum nesting depth, node count, string length
 * and key length, and no prototype-poisoning keys.
 */
export function boundedInput(value: unknown): boolean {
  let nodes = 0;
  const walk = (node: unknown, depth: number): boolean => {
    nodes += 1;
    if (nodes > MAX_NODES || depth > MAX_DEPTH) return false;
    if (typeof node === "string") return node.length <= MAX_STRING;
    if (Array.isArray(node)) return node.every((item) => walk(item, depth + 1));
    if (node !== null && typeof node === "object") {
      return Object.entries(node as Record<string, unknown>).every(
        ([key, item]) => !unsafeKey(key) && key.length <= MAX_KEY && walk(item, depth + 1)
      );
    }
    return true;
  };
  return walk(value, 0);
}
