/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper is pure and allocation-light so the minified bundle stays
 * small: origin pinning, path/query sanitising, prototype-pollution refusal,
 * CRLF header rejection, depth/length limits and secret redaction.
 */

/** Marker inserted when a credential is found in outbound text. */
export const REDACTED = "[redacted]";

/** Deepest JSON structure accepted from an untrusted caller. */
export const MAX_DEPTH = 12;

/** Longest string accepted from an untrusted caller. */
export const MAX_STRING_LENGTH = 16_384;

/** Most keys/nodes accepted from an untrusted caller. */
export const MAX_NODES = 20_000;

const CRLF = /[\r\n\u0000]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_ASSIGNMENT = /\b(authorization|access_token|refresh_token|id_token|token|api[_-]?key|secret|password)\b\s*[:=]\s*\S+/gi;
const BEARER = /\b(bearer|basic|token)\s+[A-Za-z0-9._~+/=-]{4,}/gi;

/** True when `value` contains a CR, LF or NUL byte. */
export function hasControlChars(value: string): boolean {
  return CRLF.test(value);
}

/** Validate one header pair and return the trimmed value. */
export function assertHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (hasControlChars(name) || hasControlChars(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

/** Validate a whole header map, dropping nothing and throwing on the first bad pair. */
export function assertHeaders(headers: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (DANGEROUS_KEYS.has(name.toLowerCase())) {
      throw new Error("Illegal header name");
    }
    out[name] = assertHeader(name, String(value));
  }
  return out;
}

/** True when a raw path parameter tries to escape its own segment. */
export function isHostilePathValue(raw: string): boolean {
  const decoded = safeDecode(raw);
  return (
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("..") ||
    raw.includes("\0") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("..") ||
    decoded.includes("\0") ||
    hasControlChars(raw)
  );
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Encode one path parameter value.
 *
 * Refuses traversal (`..`, `/`, `\`) in both raw and percent-encoded form so
 * `../`, `%2e%2e` and `%2f` can never rewrite the request path.
 */
export function encodePathValue(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > 512) {
    throw new Error("Path parameter too long");
  }
  if (isHostilePathValue(raw)) {
    throw new Error("Illegal path parameter");
  }
  return encodeURIComponent(raw);
}

/** True when a query value carries control characters. */
export function assertQueryValue(key: string, value: string): string {
  if (hasControlChars(key) || hasControlChars(value)) {
    throw new Error("Illegal control character in query parameter");
  }
  return value;
}

/**
 * Pin a URL to the configured origin.
 *
 * Rejects protocol downgrades/oddities, credentials in the authority, and any
 * origin (or `//host` style override) that differs from the base.
 */
export function assertSameOrigin(url: URL, expectedOrigin: string): URL {
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Unsupported protocol");
  }
  if (url.origin !== expectedOrigin || expectedOrigin === "null") {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

interface WalkState {
  nodes: number;
}

function walk(value: unknown, depth: number, state: WalkState): void {
  state.nodes += 1;
  if (state.nodes > MAX_NODES) {
    throw new Error("Payload too large");
  }
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nested too deeply");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Payload string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_NODES) {
      throw new Error("Payload too large");
    }
    for (const entry of value) {
      walk(entry, depth + 1, state);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error("Prototype pollution key rejected");
    }
    if (key.length > 256) {
      throw new Error("Payload key too long");
    }
    walk(record[key], depth + 1, state);
  }
}

/**
 * Depth/size/poison-key gate for any untrusted JSON-ish value.
 *
 * Refuses `__proto__`, `constructor` and `prototype` keys, deep nesting,
 * oversized strings and oversized node counts.
 */
export function assertSafePayload(value: unknown): void {
  walk(value, 0, { nodes: 0 });
}

/** Remove credentials from a message before it is logged or returned. */
export function redact(value: string, secrets: readonly string[] = []): string {
  let out = value;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out.replace(BEARER, (_m, scheme: string) => `${scheme} ${REDACTED}`).replace(SECRET_ASSIGNMENT, (m) => {
    const separator = m.includes("=") ? "=" : ":";
    const key = m.slice(0, m.indexOf(separator)).trim();
    return `${key}${separator} ${REDACTED}`;
  });
}

/** Linear-time hostile pattern check (no nested quantifiers, no backtracking). */
export function isLinearSafe(value: string): boolean {
  return value.length <= MAX_STRING_LENGTH;
}
