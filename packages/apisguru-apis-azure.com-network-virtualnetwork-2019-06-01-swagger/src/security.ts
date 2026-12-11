/**
 * Hostile-input hardening shared by the SDK client, the MCP server and the
 * OAuth helpers: path traversal, prototype pollution, CRLF header injection,
 * oversized/deeply nested payloads and secret redaction.
 */

/** Longest accepted single path parameter or header value. */
export const MAX_SEGMENT_LENGTH = 128;

/** Largest accepted JSON payload, in characters. */
export const MAX_PAYLOAD_LENGTH = 262_144;

/** Deepest accepted JSON nesting level. */
export const MAX_DEPTH = 8;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PRE_ENCODED = /%(?:25|2e|2f|5c)/i;
const UNSAFE_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /((?:(?:access|refresh|id)[-_]?token|api[-_]?key|client[-_]?secret|sharedaccesskey|password|sig(?:nature)?)"?\s*[:=]\s*"?)[^&\s",}]+/gi,
];

/** True for keys that can pollute an object prototype when assigned. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.indexOf(key) >= 0;
}

/**
 * Remove every credential-looking value from a message before it is surfaced
 * to a caller, an MCP tool result or a log line.
 */
export function redact(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "$1[REDACTED]");
  }
  return out;
}

/** Replace one exact secret (for example a bearer token) inside a message. */
export function redactSecret(text: string, secret: string | undefined): string {
  const redacted = redact(text);
  if (!secret || secret.length < 4) {
    return redacted;
  }
  return redacted.split(secret).join("[REDACTED]");
}

/**
 * Reject a raw path parameter carrying percent-encoded dots, slashes,
 * backslashes or percents: those can only be decoded again by an upstream
 * server and are the only way `../` survives `encodeURIComponent`.
 */
export function assertSafePathValue(value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Unsafe path parameter (control characters blocked)");
  }
  if (PRE_ENCODED.test(value)) {
    throw new Error("Unsafe path parameter (path traversal blocked)");
  }
}

/**
 * Reject path traversal in an already expanded URL path: a `.`/`..` segment, a
 * literal backslash or a control character can move the request outside the
 * templated prefix. Encoded slashes stay opaque here because URL parsers do not
 * decode `%2F`.
 */
export function assertSafeUrlPath(pathname: string): void {
  for (const segment of pathname.split("/")) {
    if (segment === "") {
      continue;
    }
    if (segment === "." || segment === "..") {
      throw new Error("Unsafe path segment (path traversal blocked)");
    }
    if (/\\/.test(segment) || CONTROL_CHARS.test(segment)) {
      throw new Error("Unsafe path segment (path traversal blocked)");
    }
  }
}

/** Reject a base URL carrying userinfo, which hides the real request host. */
export function assertSafeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  return baseUrl;
}

/** Validate a header name and value, refusing CRLF / control-character injection. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH * 64) {
    throw new Error(`Header value too long: ${name}`);
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping prototype-polluting keys and refusing
 * nesting deeper than {@link MAX_DEPTH}.
 */
export function sanitizeJson(value: unknown, depth = 0, max = MAX_DEPTH): unknown {
  if (depth > max) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1, max));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    out[key] = sanitizeJson(item, depth + 1, max);
  }
  return out;
}

/**
 * Iteratively measure nesting depth (explicit stack, never recursion) so a
 * hostile payload cannot blow the call stack before it is refused.
 */
export function payloadDepth(value: unknown, stopAfter = MAX_DEPTH): number {
  let deepest = 0;
  const stack: { current: unknown; depth: number }[] = [{ current: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    if (entry.current === null || typeof entry.current !== "object") {
      continue;
    }
    if (entry.depth > deepest) {
      deepest = entry.depth;
    }
    if (deepest > stopAfter) {
      return deepest;
    }
    for (const child of Object.values(entry.current as Record<string, unknown>)) {
      stack.push({ current: child, depth: entry.depth + 1 });
    }
  }
  return deepest;
}

/** Refuse payloads that are nested too deeply for a bounded parse. */
export function assertPayloadDepth(value: unknown, max = MAX_DEPTH): void {
  if (payloadDepth(value, max) > max) {
    throw new Error("Payload nesting too deep");
  }
}

/**
 * Guard a tool payload before a schema walks it: the iterative depth check runs
 * first so a hostile payload is refused before any recursive work happens.
 */
export function guardPayload(value: unknown, maxDepth = MAX_DEPTH): void {
  if (value === null || value === undefined) {
    return;
  }
  assertPayloadDepth(value, maxDepth);
  if (typeof value === "string" && value.length > MAX_PAYLOAD_LENGTH) {
    throw new Error("Payload too large");
  }
  if (typeof value === "object" && JSON.stringify(value).length > MAX_PAYLOAD_LENGTH) {
    throw new Error("Payload too large");
  }
}

/** Serialise a JSON body after sanitising it and enforcing the size ceiling. */
export function serializeBody(value: unknown, max = MAX_PAYLOAD_LENGTH): string {
  assertPayloadDepth(value);
  const text = JSON.stringify(sanitizeJson(value));
  if (text === undefined) {
    throw new Error("Payload is not serialisable");
  }
  if (text.length > max) {
    throw new Error("Payload too large");
  }
  return text;
}
