/**
 * Defensive input guards shared by the SDK and the MCP server.
 *
 * Every untrusted value that reaches a request (path parameters, query values,
 * JSON bodies, header names/values, OAuth tokens) passes through one of these
 * helpers so hostile input is refused or neutralised in exactly one place.
 */

/** Keys that can mutate an object prototype when merged. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted from an untrusted payload. */
export const MAX_DEPTH = 8;
/** Maximum number of entries accepted in one object or array. */
export const MAX_ENTRIES = 200;
/** Maximum length accepted for one untrusted string. */
export const MAX_STRING = 4096;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** True when `key` is a prototype-mutating property name. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Refuses strings carrying NUL, CR, LF or any other control character.
 *
 * @throws Error when the value contains a control character.
 */
export function assertNoControlChars(value: string, label: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing control characters in ${label}`);
  }
  return value;
}

/**
 * Deep-copies an untrusted value while dropping prototype-mutating keys and
 * enforcing depth, entry-count and string-length limits.
 *
 * @throws Error when the payload is too deep, too wide or too large.
 */
export function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Refusing deeply nested payload");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
      throw new Error("Refusing oversized payload");
    }
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean" || value === null) {
    return value;
  }
  if (typeof value !== "object") {
    return undefined;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ENTRIES) {
      throw new Error("Refusing oversized payload");
    }
    return value.map((entry) => sanitizeValue(entry, depth + 1));
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ENTRIES) {
    throw new Error("Refusing oversized payload");
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of entries) {
    if (isUnsafeKey(key)) {
      continue;
    }
    out[key] = sanitizeValue(entry, depth + 1);
  }
  return out;
}

/** Sanitises a record and narrows it to a plain JSON object. */
export function sanitizeRecord(value: unknown): Record<string, unknown> {
  const clean = sanitizeValue(value ?? {});
  if (clean === null || typeof clean !== "object" || Array.isArray(clean)) {
    throw new Error("Refusing non-object payload");
  }
  return clean as Record<string, unknown>;
}

/**
 * Validates header names and values, refusing CRLF injection and
 * prototype-mutating names.
 *
 * @throws Error when a header is unsafe.
 */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name) || isUnsafeKey(name.toLowerCase())) {
      throw new Error("Refusing unsafe header name");
    }
    if (typeof value !== "string" || CONTROL_CHARS.test(value)) {
      throw new Error(`Refusing control characters in header ${name}`);
    }
    out[name] = value;
  }
  return out;
}

/**
 * Validates an OAuth token before it is placed in a header. The token itself is
 * never echoed in the error message.
 *
 * @throws Error when the token carries control characters.
 */
export function assertSafeToken(token: string): string {
  if (CONTROL_CHARS.test(token)) {
    throw new Error("Refusing unsafe access token");
  }
  return token;
}

/** Replaces every secret occurrence in `text` with a fixed marker. */
export function redact(text: string, secrets: Iterable<string>): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/**
 * Measures the nesting depth of an untrusted value without recursing into a
 * cycle-prone structure, stopping as soon as `limit` is exceeded.
 */
export function nestingDepth(value: unknown, limit = MAX_DEPTH): number {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let deepest = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    if (depth > deepest) {
      deepest = depth;
    }
    if (deepest > limit) {
      return deepest;
    }
    if (node !== null && typeof node === "object") {
      const children: unknown[] = Array.isArray(node)
        ? (node as unknown[])
        : Object.values(node as Record<string, unknown>);
      if (children.length > MAX_ENTRIES) {
        throw new Error("Refusing oversized payload");
      }
      for (const child of children) {
        stack.push({ node: child, depth: depth + 1 });
      }
    }
  }
  return deepest;
}

/**
 * Bounds an untrusted MCP tool input before any Zod parsing happens: refuses
 * oversized serialisations, excessive nesting and prototype-mutating keys.
 *
 * @throws Error when the payload is hostile.
 */
export function boundedInput(input: unknown): Record<string, unknown> {
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    for (const key of Object.keys(input)) {
      if (isUnsafeKey(key)) {
        throw new Error("Refusing prototype-mutating key in tool input");
      }
    }
  }
  let serialized = "";
  try {
    serialized = JSON.stringify(input ?? {}) ?? "";
  } catch {
    throw new Error("Refusing cyclic tool input");
  }
  if (serialized.length > MAX_SERIALIZED) {
    throw new Error("Refusing oversized payload");
  }
  if (nestingDepth(input) > MAX_DEPTH) {
    throw new Error("Refusing deeply nested payload");
  }
  return (input ?? {}) as Record<string, unknown>;
}

/** Maximum serialised size accepted from an untrusted payload. */
export const MAX_SERIALIZED = 65_536;
