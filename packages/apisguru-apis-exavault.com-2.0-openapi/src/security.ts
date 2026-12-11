/**
 * Defensive primitives shared by the ExaVault SDK client and MCP server.
 *
 * Pure Web Standards only, so the helpers stay zero-dependency and tree-shake
 * cleanly into the gzipped bundle.
 */

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE_VALUE = /[\r\n\0]/;
const MAX_DECODE_PASSES = 3;
const MAX_KEY_LENGTH = 512;

/** Object keys that could mutate a prototype chain if merged into a target. */
export const DANGEROUS_KEYS: ReadonlySet<string> = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);

/** Hard resource ceilings applied to every inbound MCP payload and SDK body. */
export const PAYLOAD_LIMITS = {
  maxDepth: 16,
  maxNodes: 5_000,
  maxStringLength: 262_144,
  maxArrayLength: 1_000,
  maxKeyLength: MAX_KEY_LENGTH,
} as const;

/** Validates a header name/value pair and rejects CRLF/NUL injection. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Unsafe header name");
  if (UNSAFE_VALUE.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/** Rejects CRLF/NUL injection in a query parameter value. */
export function assertSafeQueryValue(value: string): string {
  if (UNSAFE_VALUE.test(value)) throw new Error("Unsafe characters in query parameter");
  return value;
}

function decodeFully(value: string): string {
  let current = value;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) return current;
    current = next;
  }
  return current;
}

/**
 * Encodes a single path parameter, rejecting traversal payloads in raw,
 * percent-encoded (`%2e%2e`, `%2f`, `%5c`) and double-encoded forms.
 */
export function encodePathSegment(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  const decoded = decodeFully(value);
  if (
    decoded.length === 0 ||
    decoded === "." ||
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    UNSAFE_VALUE.test(decoded)
  ) {
    throw new Error("Unsafe path parameter");
  }
  const encoded = encodeURIComponent(value);
  if (/%2e|%2f|%5c|%00|%0d|%0a/i.test(encoded)) throw new Error("Unsafe path parameter");
  return encoded;
}

/** Validates a client base URL against SSRF-style origin overrides. */
export function assertSafeBaseUrl(raw: string): URL {
  if (UNSAFE_VALUE.test(raw)) throw new Error("Unsafe characters in base URL");
  if (raw.includes("\\") || raw.includes("/../") || raw.endsWith("/..")) {
    throw new Error("Unsafe base URL path");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not include a query or fragment");
  }
  if (url.pathname.includes("\\") || url.pathname.includes("..")) {
    throw new Error("Unsafe base URL path");
  }
  return url;
}

/**
 * Walks an arbitrary payload and rejects prototype-polluting keys, excessive
 * nesting, oversized strings/arrays and runaway node counts.
 */
export function assertSafePayload(value: unknown, depth = 0, state: { nodes: number } = { nodes: 0 }): void {
  state.nodes += 1;
  if (state.nodes > PAYLOAD_LIMITS.maxNodes) throw new Error("Payload exceeds the maximum node count");
  if (depth > PAYLOAD_LIMITS.maxDepth) throw new Error("Payload exceeds the maximum nesting depth");
  if (value === null || value === undefined) return;
  if (typeof value === "string") {
    if (value.length > PAYLOAD_LIMITS.maxStringLength) throw new Error("Payload contains an oversized string");
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    if (value.length > PAYLOAD_LIMITS.maxArrayLength) throw new Error("Payload contains an oversized array");
    for (const item of value) assertSafePayload(item, depth + 1, state);
    return;
  }
  if (typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) throw new Error(`Unsafe object key: ${key}`);
      if (key.length > MAX_KEY_LENGTH) throw new Error("Payload contains an oversized key");
      assertSafePayload(nested, depth + 1, state);
    }
    return;
  }
  throw new Error(`Unsupported payload value type: ${typeof value}`);
}

/** Removes credentials from any message before it reaches a caller or log. */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length < 4) continue;
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}
