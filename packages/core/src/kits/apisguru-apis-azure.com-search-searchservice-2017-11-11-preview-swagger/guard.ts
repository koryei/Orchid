/**
 * Hostile-input guards of the Azure Search Service SDK.
 *
 * Everything here treats its argument as untrusted: header values are checked
 * for CR/LF smuggling, path parameters for traversal, and parsed JSON bodies
 * for prototype-pollution keys and absurd nesting.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const UNSAFE_SEGMENT = /^(?:\.|%2e|%2E)*$/;
const TRAVERSAL_MARKERS = /(?:^|[\\/])(?:\.{2}|%2e%2e|%2E%2E)(?:[\\/]|$)/i;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const MAX_NESTING_DEPTH = 64;

/** Raised for a non-2xx response or a malformed payload. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** True when `text` carries a control character that could split a header. */
export function hasControlChars(text: string): boolean {
  return CONTROL_CHARS.test(text);
}

/** True when `key` could rewrite an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Reject CR/LF and other control characters before a value reaches a header. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in header "${name}"`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Decode a path segment as many times as it keeps changing (handles double encoding). */
export function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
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

/** True when a path (raw or still-encoded) contains a `..` segment. */
export function hasTraversal(value: string): boolean {
  return TRAVERSAL_MARKERS.test(value) || TRAVERSAL_MARKERS.test(fullyDecode(value));
}

/** Encode one path parameter, rejecting empty, control and traversal values. */
export function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${key}`);
  }
  if (hasTraversal(value)) {
    throw new Error(`Path traversal segment rejected: ${key}`);
  }
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (UNSAFE_SEGMENT.test(segment) || segment.includes("\\")) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
    encoded.push(encodeURIComponent(segment).replace(/'/g, "%27"));
  }
  return encoded.join("/");
}

/** Walk a parsed payload rejecting prototype-pollution keys and absurd nesting. */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Decode a response body, keeping raw text for a non-2xx malformed payload. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  let failed = false;
  try {
    parsed = JSON.parse(text);
  } catch {
    failed = true;
  }
  if (failed) {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  assertSafePayload(parsed);
  return parsed;
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
