/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Every untrusted value (path parameter, header, JSON body, MCP tool input)
 * passes through one of these guards before it can reach the network, so the
 * same hardening applies to direct SDK calls and to tool calls.
 */

/** Deepest object nesting accepted from untrusted input. */
export const MAX_DEPTH = 32;

/** Largest serialized payload accepted from untrusted input (characters). */
export const MAX_PAYLOAD_BYTES = 65_536;

/** Longest single string accepted as a path parameter or identifier. */
export const MAX_SEGMENT_LENGTH = 1_024;

const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const BAD_PERCENT = /%(?![0-9A-Fa-f]{2})/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const BEARER = /Bearer\s+[^\s"']+/gi;

/** Whether a string carries NUL, CR, LF or another control character. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Every decoding of a value a downstream URL parser might apply. A URL
 * normalizes `..`, `%2e%2e` and `%252e%252e` as dot segments, so all of them
 * are inspected. Malformed percent escapes stop the walk immediately.
 */
function decodeVariants(value: string): readonly string[] {
  const variants: string[] = [value];
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    variants.push(next);
    current = next;
  }
  return variants;
}

/** Whether one path segment is free of traversal, control characters and overlong input. */
export function isSafeSegment(value: string): boolean {
  if (value.length > MAX_SEGMENT_LENGTH || value.includes("\\") || BAD_PERCENT.test(value)) {
    return false;
  }
  const hasRawSlash = value.includes("/");
  for (const variant of decodeVariants(value)) {
    if (hasControlChars(variant)) {
      return false;
    }
    for (const part of variant.split("/")) {
      if (part === "." || part === "..") {
        return false;
      }
    }
    if (!hasRawSlash && variant.includes("/")) {
      return false;
    }
  }
  return true;
}

/** Throw unless a path segment is safe to interpolate into a URL path. */
export function assertSafeSegment(value: string, label: string): void {
  if (!isSafeSegment(value)) {
    throw new Error(`Unsafe path parameter rejected: ${label}`);
  }
}

/** Throw on prototype-polluting keys, excessive nesting or oversized values. */
export function assertSafeValue(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload rejected: nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_PAYLOAD_BYTES) {
      throw new Error("Payload rejected: string too large");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_BYTES) {
      throw new Error("Payload rejected: array too large");
    }
    for (const item of value) {
      assertSafeValue(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (BLOCKED_KEYS.has(key)) {
      throw new Error(`Prototype pollution blocked: ${key}`);
    }
    assertSafeValue(record[key], depth + 1);
  }
}

/** Throw when the serialized form of a value exceeds the payload budget. */
export function assertPayloadSize(value: unknown): void {
  let text: string;
  try {
    text = JSON.stringify(value) ?? "";
  } catch {
    throw new Error("Payload rejected: not serializable");
  }
  if (text.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload rejected: too large");
  }
}

/** Throw on header names or values that could split a request (CRLF injection). */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || hasControlChars(value)) {
    throw new Error(`Unsafe header rejected: ${name}`);
  }
}

/** Remove every occurrence of a secret from a message before it is surfaced. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

/** Hide bearer credentials that a downstream message might echo. */
export function redactAuth(text: string): string {
  return text.replace(BEARER, "Bearer [redacted]");
}
