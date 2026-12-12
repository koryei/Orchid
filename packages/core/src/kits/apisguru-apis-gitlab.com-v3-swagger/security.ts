/**
 * Hostile-input hardening helpers for the GitLab v3 SDK and MCP server.
 *
 * Every helper is pure, synchronous and dependency-free so the whole module
 * tree-shakes into the client bundle when it is not needed.
 */

/** Maximum nesting depth accepted in tool input payloads. */
export const MAX_INPUT_DEPTH = 8;
/** Maximum length of a single string value accepted in tool input payloads. */
export const MAX_STRING_LENGTH = 8192;
/** Maximum number of scalar values accepted in one tool input payload. */
export const MAX_INPUT_ITEMS = 2048;

const KEY_PART = /^[A-Za-z0-9_-]{1,128}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Error raised when hostile input is rejected. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** True when `key` is safe to use as an object/query/form key. */
export function isSafeKey(key: string): boolean {
  if (DANGEROUS_KEYS.has(key) || !KEY_PART.test(key)) {
    return false;
  }
  return !CONTROL_CHARS.test(key);
}

/** Reject `__proto__` / `constructor` / `prototype` and malformed keys. */
export function assertSafeKey(key: string): string {
  if (!isSafeKey(key)) {
    throw new SecurityError(`Unsafe key rejected: ${JSON.stringify(key.slice(0, 32))}`);
  }
  return key;
}

/** Reject every dangerous key found in a record. */
export function assertSafeKeys(record: Readonly<Record<string, unknown>>): void {
  for (const key of Object.keys(record)) {
    assertSafeKey(key);
  }
}

/** Fully percent-decode a value (bounded passes), rejecting malformed escapes. */
function fullyDecode(name: string, value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 4; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new SecurityError(`Malformed percent-encoding in path parameter ${name}`);
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

/**
 * Normalise a path parameter and reject traversal payloads.
 *
 * Rejects raw slashes/backslashes, `..` (raw, encoded or double-encoded),
 * NUL/control characters, relative `.` prefixes, absolute-URL prefixes and
 * oversized values. Encoded slashes stay inside one segment because the result
 * is re-encoded with `encodeURIComponent`.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new SecurityError(`Empty path parameter: ${name}`);
  }
  if (value.length > 1024) {
    throw new SecurityError(`Oversized path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Control character in path parameter ${name}`);
  }
  if (/[/\\]/.test(value)) {
    throw new SecurityError(`Unsafe path parameter for ${name}: ${value.slice(0, 64)}`);
  }
  const decoded = fullyDecode(name, value);
  if (CONTROL_CHARS.test(decoded)) {
    throw new SecurityError(`Encoded control character in path parameter ${name}`);
  }
  if (decoded.includes("..") || decoded.startsWith(".")) {
    throw new SecurityError(`Unsafe path parameter for ${name}: ${value.slice(0, 64)}`);
  }
  if (SCHEME_PREFIX.test(decoded)) {
    throw new SecurityError(`Scheme-like path parameter for ${name}: ${value.slice(0, 64)}`);
  }
  return encodeURIComponent(value);
}

/** Reject header names that are not RFC 7230 tokens. */
export function assertSafeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,128}$/.test(name)) {
    throw new SecurityError(`Invalid header name: ${JSON.stringify(name.slice(0, 32))}`);
  }
  return name;
}

/** Reject CR/LF (and other control characters) in header values. */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Invalid header value for ${name}: control characters are not allowed`);
  }
  return value;
}

/** Cap a string length, rejecting oversized payloads instead of truncating. */
export function assertBoundedString(value: string, label: string): string {
  if (value.length > MAX_STRING_LENGTH) {
    throw new SecurityError(`Oversized ${label}: ${value.length} > ${MAX_STRING_LENGTH}`);
  }
  return value;
}

/**
 * Walk an arbitrary value once, rejecting prototype-pollution keys, cycles,
 * excessive depth and oversized payloads.
 */
export function assertSafeStructure(value: unknown): void {
  const seen = new WeakSet<object>();
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let items = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    if (depth > MAX_INPUT_DEPTH) {
      throw new SecurityError(`Input nested deeper than ${MAX_INPUT_DEPTH} levels`);
    }
    if (typeof node === "string") {
      assertBoundedString(node, "string value");
      items += 1;
      continue;
    }
    if (node === null || typeof node === "number" || typeof node === "boolean") {
      items += 1;
      continue;
    }
    if (typeof node !== "object") {
      throw new SecurityError(`Unsupported input type: ${typeof node}`);
    }
    if (seen.has(node)) {
      throw new SecurityError("Cyclic input rejected");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      items += node.length;
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
    } else {
      for (const [key, child] of Object.entries(node)) {
        assertSafeKey(key);
        stack.push({ node: child, depth: depth + 1 });
      }
    }
    if (items > MAX_INPUT_ITEMS) {
      throw new SecurityError(`Input larger than ${MAX_INPUT_ITEMS} items`);
    }
  }
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/private[-_ ]?token["']?\s*[:=]\s*["']?[^\s"'&,}]+/gi, "private_token=[redacted]"],
  [/PRIVATE-TOKEN\s*[:=]\s*\S+/gi, "PRIVATE-TOKEN=[redacted]"],
  [/authorization\s*[:=]\s*(?:bearer\s+)?\S+/gi, "authorization=[redacted]"],
  [/bearer\s+[A-Za-z0-9._~+/-]{6,}=*/gi, "bearer [redacted]"],
  [/glpat-[A-Za-z0-9_-]{6,}/g, "glpat-[redacted]"],
  [/(?:access|refresh)[-_]?token["']?\s*[:=]\s*["']?[^\s"'&,}]+/gi, "token=[redacted]"],
];

/** Redact credentials from any text before it is logged or returned. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Redact credentials from every string inside an error payload. */
export function redactDeep(value: unknown): unknown {
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactDeep(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      out[isSafeKey(key) ? key : "redacted_key"] = redactDeep(child);
    }
    return out;
  }
  return value;
}

/** Format an error for a tool result with all credentials redacted. */
export function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown error";
  return redactSecrets(raw).slice(0, 512);
}
