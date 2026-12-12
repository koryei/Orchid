/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper is pure, allocation-light and dependency free so it survives
 * tree-shaking into the published bundle.
 */

/** Keys that would mutate an object prototype when merged or assigned. */
export const POLLUTED_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

const SECRET_KEY = /token|secret|password|authorization|credential|api[-_]?key/i;
const SECRET_PATTERN = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /Basic\s+[A-Za-z0-9+/=]+/gi,
  /(?:access|refresh|id)[_-]?token["']?\s*[:=]\s*["']?[A-Za-z0-9._~+/=-]+/gi,
  /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /\b(?:sk|pk|rk|ghp|gho|xox[abp])[-_][A-Za-z0-9._-]{8,}/gi,
] as const;

const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const ENCODED_BYTE = /%[0-9a-f]{2}/i;

/** Maximum accepted depth of a structured payload. */
export const MAX_DEPTH = 32;
/** Maximum accepted length of a single string value. */
export const MAX_STRING = 64 * 1024;
/** Maximum accepted number of nodes in a structured payload. */
export const MAX_NODES = 20_000;
/** Maximum accepted length of one path segment. */
export const MAX_SEGMENT = 1024;

/** True when the key could be used for prototype pollution. */
export function isDangerousKey(key: string): boolean {
  return POLLUTED_KEYS.includes(key);
}

/** Remove token-looking material from a message before it is surfaced. */
export function redactSecret(message: string): string {
  let out = message;
  for (const pattern of SECRET_PATTERN) {
    out = out.replace(pattern, "[redacted]");
  }
  return out;
}

/** Redact every token-shaped value of a parsed response body. */
export function redactBody(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[truncated]";
  }
  if (typeof value === "string") {
    return redactSecret(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactBody(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = SECRET_KEY.test(key) ? "[redacted]" : redactBody(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Reject path segments that could escape the intended resource path.
 *
 * `..`, encoded dots/slashes/backslashes, double-encoded sequences, NUL bytes
 * and CRLF are refused before the value is percent-encoded, so the final URL
 * can never smuggle a traversal sequence into the request line.
 */
export function safeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  const decoded = safeDecode(value);
  const raw = value.toLowerCase();
  if (
    raw.includes("..") ||
    raw.includes("\\") ||
    raw.includes("%2e") ||
    raw.includes("%2f") ||
    raw.includes("%5c") ||
    raw.includes("%00")
  ) {
    throw new Error(`Invalid path parameter (traversal or separator rejected): ${label}`);
  }
  if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\u0000")) {
    throw new Error(`Invalid path parameter (traversal or separator rejected): ${label}`);
  }
  if (decoded.split("/").some((part) => part === "." || part === "..")) {
    throw new Error(`Invalid path parameter (dot segment rejected): ${label}`);
  }
  if (ENCODED_BYTE.test(decoded)) {
    throw new Error(`Invalid path parameter (double-encoded value rejected): ${label}`);
  }
  return encodeURIComponent(value);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Reject CR/LF, NUL and every other control character in a header value or
 * name (a lone tab is the only control a header value may legally carry).
 */
export function safeHeader(value: string, label = "header"): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label} value`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label} value`);
  }
  return value;
}

/** True when the URL stays on the configured origin. */
export function isSameOrigin(base: string, url: URL): boolean {
  return new URL(base).origin === url.origin;
}

/**
 * Validate a structured payload: bounded depth, bounded size, no prototype
 * pollution keys. Throws with a redacted message on any violation.
 */
export function assertSafePayload(value: unknown, label = "body"): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop()!;
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`${label} rejected: too many nodes`);
    }
    if (current.depth > MAX_DEPTH) {
      throw new Error(`${label} rejected: nesting too deep`);
    }
    const node = current.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        throw new Error(`${label} rejected: string too long`);
      }
      continue;
    }
    if (typeof node === "number" && !Number.isFinite(node)) {
      throw new Error(`${label} rejected: non-finite number`);
    }
    if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      const proto = Object.getPrototypeOf(node);
      if (proto !== Object.prototype && proto !== null) {
        throw new Error(`${label} rejected: unexpected object prototype`);
      }
      for (const key of Object.keys(node as Record<string, unknown>)) {
        if (isDangerousKey(key)) {
          throw new Error(`${label} rejected: forbidden key ${key}`);
        }
        stack.push({ node: (node as Record<string, unknown>)[key], depth: current.depth + 1 });
      }
    }
  }
}

/** Copy a record without prototype-polluting keys. */
export function safeRecord(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (isDangerousKey(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}
