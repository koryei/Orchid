/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws an error whose
 * message never contains the rejected payload (so credentials, tokens and
 * attacker supplied strings cannot leak through logs or error surfaces).
 */

const UNSAFE_CHARS = /[\r\n\0]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const REDACTED_HEADERS = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
  "x-api-key",
  "api-key",
  "x-auth-token",
  "x-access-token",
  "x-subq-api-key",
]);
const SENSITIVE_QUERY =
  /((?:access|refresh|id|auth|bearer|api)?[_-]?token|api[_-]?key|secret|password|passwd|authorization|credential|signature)=([^&\s"']+)/gi;
const BEARER_VALUE = /(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{4,}/gi;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_STRING = 1_000_000;
const MAX_DECODE_PASSES = 3;

/** Deep-nesting / oversized payload denial-of-service limits. */
export interface Limits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxString?: number;
}

export function isUnsafeText(value: string): boolean {
  return UNSAFE_CHARS.test(value);
}

/** Rejects a header whose name is malformed or whose value can split the message. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name) || isUnsafeText(value)) {
    throw new Error(`Unsafe header rejected: ${HEADER_NAME.test(name) ? "invalid value" : "invalid name"}`);
  }
  return value;
}

/** True when the header carries a credential that must be redacted. */
export function isSensitiveHeader(name: string): boolean {
  return REDACTED_HEADERS.has(name.trim().toLowerCase());
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Decodes repeatedly so double-encoded payloads cannot slip through. */
export function fullyDecode(value: string): string {
  let current = value;
  for (let i = 0; i < MAX_DECODE_PASSES; i += 1) {
    const next = safeDecode(current);
    if (next === current) return current;
    current = next;
  }
  return current;
}

/** Percent-encodes one path segment, refusing traversal and separator injection. */
export function encodePathSegment(value: string): string {
  const decoded = fullyDecode(value);
  const hostile =
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    isUnsafeText(value) ||
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    isUnsafeText(decoded);
  if (hostile) throw new Error("Unsafe path parameter rejected");
  return encodeURIComponent(value);
}

/** Forces the resolved URL to stay on the configured origin. */
export function assertSameOrigin(resolved: URL, base: URL): URL {
  if (resolved.origin !== base.origin || resolved.protocol !== base.protocol) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return resolved;
}

/** Rejects non http(s) base URLs so a hostile config cannot reach other schemes. */
export function assertSupportedProtocol(base: URL): URL {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Unsupported protocol rejected");
  }
  return base;
}

/** True when a key would pollute an object prototype. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Returns a copy of a plain object with prototype-polluting keys removed. */
export function sanitizeRecord<T>(input: { readonly [key: string]: T }): { [key: string]: T } {
  const out: { [key: string]: T } = {};
  for (const [key, value] of Object.entries(input)) {
    if (isPollutingKey(key)) continue;
    Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true });
  }
  return out;
}

/** Validates a JSON-ish value for depth, node count and string size. */
export function assertBounded(value: unknown, limits: Limits = {}): unknown {
  const maxDepth = limits.maxDepth ?? MAX_DEPTH;
  const maxNodes = limits.maxNodes ?? MAX_NODES;
  const maxString = limits.maxString ?? MAX_STRING;
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) throw new Error("Payload rejected: too many nodes");
    if (depth > maxDepth) throw new Error("Payload rejected: nesting too deep");
    if (typeof node === "string") {
      if (node.length > maxString) throw new Error("Payload rejected: string too long");
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node as { [key: string]: unknown })) {
        if (isPollutingKey(key)) throw new Error("Payload rejected: prototype pollution key");
        walk(item, depth + 1);
      }
    }
  };
  walk(value, 0);
  return value;
}

/** Removes credential material from any string that may reach a log or an error. */
export function redactSecrets(text: string): string {
  return text.replace(BEARER_VALUE, "$1 [redacted]").replace(SENSITIVE_QUERY, (_m, key: string) => `${key}=[redacted]`);
}

/** Builds an error whose message has been scrubbed of secrets. */
export function safeError(message: string): Error {
  return new Error(redactSecrets(message));
}

/** Cheap, linear-time guard against pathological ReDoS-shaped input. */
export function assertLinearInput(value: string, maxLength = 4096): string {
  if (value.length > maxLength) throw new Error("Input rejected: too long");
  const runs = value.match(/(.)\1{2047,}/);
  if (runs) throw new Error("Input rejected: repetitive payload");
  return value;
}
