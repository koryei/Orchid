/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Every helper refuses hostile input by throwing an {@link Error} whose message
 * describes the rule that was violated but never echoes the offending value, so
 * credentials or injected payloads can not leak through error text or logs.
 */

/** Maximum depth accepted while sanitising a JSON payload. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Maximum number of values accepted while sanitising a JSON payload. */
export const MAX_PAYLOAD_NODES = 20_000;
/** Maximum length accepted for a single scalar. */
export const MAX_SCALAR_LENGTH = 65_536;
/** Maximum length accepted for a path or query parameter value. */
export const MAX_PARAMETER_LENGTH = 2_048;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|252e|252f)/i;

interface Budget {
  nodes: number;
}

function refuse(rule: string): never {
  throw new Error(`Unsafe input rejected: ${rule}`);
}

/** Reject a key that would pollute an object prototype when merged. */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
    refuse("forbidden object key");
  }
  return key;
}

function sanitizeScalar(value: string | number | boolean | null, budget: Budget): string | number | boolean | null {
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) {
    refuse("payload is too large");
  }
  if (typeof value === "string") {
    if (value.length > MAX_SCALAR_LENGTH) {
      refuse("string value is too long");
    }
    if (CONTROL_CHARS.test(value)) {
      refuse("control characters are not allowed");
    }
  }
  return value;
}

/**
 * Deep-copy a JSON payload into plain objects with a null prototype, refusing
 * prototype-polluting keys, accessor properties, excessive depth and size.
 */
export function sanitizePayload(value: unknown, depth = 0, budget: Budget = { nodes: 0 }): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    refuse("payload is nested too deeply");
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return sanitizeScalar(value, budget);
  }
  if (Array.isArray(value)) {
    budget.nodes += 1;
    if (budget.nodes > MAX_PAYLOAD_NODES) {
      refuse("payload is too large");
    }
    if (value.length > MAX_PAYLOAD_NODES) {
      refuse("array is too long");
    }
    return value.map((item) => sanitizePayload(item, depth + 1, budget));
  }
  if (typeof value !== "object") {
    refuse("unsupported value type");
  }
  const source = value as Record<string, unknown>;
  const proto: unknown = Object.getPrototypeOf(source);
  if (proto !== null && proto !== Object.prototype) {
    refuse("unsupported object type");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) {
    refuse("payload is too large");
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    assertSafeKey(key);
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (descriptor && (descriptor.get || descriptor.set)) {
      refuse("accessor properties are not allowed");
    }
    out[key] = sanitizePayload(descriptor?.value, depth + 1, budget);
  }
  return out;
}

/**
 * Validate one path parameter value: bounded length, no control characters and
 * no traversal sequence in any encoding.
 */
export function safePathParameter(name: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (text.length > MAX_PARAMETER_LENGTH) {
    throw new Error(`Path parameter is too long: ${name}`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Path parameter contains control characters: ${name}`);
  }
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    throw new Error(`Path parameter is not valid percent encoding: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(text) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(decoded.replace(/\\/g, "/"))) {
    throw new Error(`Path parameter contains a path traversal sequence: ${name}`);
  }
  return text;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function safeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value: no CR/LF and no other control characters. */
export function safeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAMETER_LENGTH) {
    throw new Error("Header value is too long");
  }
  return value;
}

/** Validate a query parameter key and value before it reaches the URL. */
export function safeQueryEntry(key: string, value: string): readonly [string, string] {
  assertSafeKey(key);
  if (CONTROL_CHARS.test(key) || key.length > MAX_PARAMETER_LENGTH) {
    throw new Error("Invalid query parameter name");
  }
  if (CONTROL_CHARS.test(value) || value.length > MAX_SCALAR_LENGTH) {
    throw new Error("Invalid query parameter value");
  }
  return [key, value] as const;
}

const PRIVATE_HOST =
  /^(?:localhost|0\.0\.0\.0|\[?::1?\]?|\[?::\]?|10\.\d+\.\d+\.\d+|127\.\d+\.\d+\.\d+|169\.254\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/i;

/**
 * Validate and normalise the API base URL.
 *
 * Refuses non-HTTP(S) schemes, embedded credentials (`user@host` origin
 * overrides), loopback, link-local, private and internal host names.
 */
export function safeBaseUrl(base: string): string {
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (parsed.hostname === "") {
    throw new Error("Base URL must contain a host");
  }
  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOST.test(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Base URL host is not a public origin (SSRF blocked)");
  }
  const suffix = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
  return `${parsed.origin}${suffix}`;
}

const BEARER_TOKEN = /\b(bearer)\s+[A-Za-z0-9._~+/=-]{4,}/gi;
const KEYED_SECRET =
  /\b(authorization|api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password)\b(\s*[:=]\s*|\s+)(?!\[redacted\])[^\s"',;}\]]{4,}/gi;

/** Remove credentials and token-shaped substrings from text before logging it. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  out = out.replace(BEARER_TOKEN, "$1 [redacted]");
  out = out.replace(KEYED_SECRET, (_match, key: string, separator: string) => `${key}${separator}[redacted]`);
  return out;
}

/**
 * Collapse concurrent calls into a single in-flight run, so a burst of
 * unauthorised responses triggers exactly one OAuth token refresh.
 */
export function createSingleFlight<T>(work: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (pending === null) {
      pending = work().finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}
