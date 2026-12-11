/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here either returns a neutralised value or throws a
 * {@link SecurityError}. Error messages are deliberately static: they never
 * echo the offending value, so credentials smuggled inside an attack payload
 * can never end up in a log line or an exception trace.
 */

/** Raised when an input is refused by a hardening check. */
export class SecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

const CONTROL = /[\u0000-\u001f\u007f\u2028\u2029]/;
const TRAVERSAL = /(^|[\\/])\.\.([\\/]|$)|%2e|%2f|%5c|%00/i;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const REDACTED = "[redacted]";

/** Maximum number of nodes a structured payload may contain. */
export const MAX_PAYLOAD_NODES = 10_000;
/** Maximum nesting depth accepted for a structured payload. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Maximum length accepted for a single scalar string. */
export const MAX_STRING_LENGTH = 65_536;

function refuse(code: string, message: string): never {
  throw new SecurityError(code, message);
}

/** Refuses CRLF, NUL and other control characters (header/request splitting). */
export function assertHeaderSafe(value: string, label: string): string {
  if (CONTROL.test(value)) refuse("header-injection", `Unsafe ${label}: control characters are not allowed`);
  return value;
}

/**
 * Validates one path parameter: no traversal segments (raw or percent-encoded),
 * no encoded separators, no control characters.
 */
export function assertPathParam(value: string, label: string): string {
  assertHeaderSafe(value, label);
  if (TRAVERSAL.test(value)) refuse("path-traversal", `Unsafe ${label}: traversal sequences are not allowed`);
  return value;
}

/** Refuses absolute or protocol-relative URLs that would leave the configured origin. */
export function assertRelativeOrigin(value: string, label: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//")) {
    refuse("origin-override", `Unsafe ${label}: only same-origin references are allowed`);
  }
  return value;
}

/** Locks a configured base URL to http/https and strips credentials, query and fragment. */
export function normalizeBaseUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return refuse("invalid-base-url", "Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    refuse("invalid-base-url", `Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) refuse("origin-override", "Base URL must not embed credentials");
  parsed.search = "";
  parsed.hash = "";
  return parsed;
}

/** True when `key` is a prototype-polluting property name. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Assigns an own property, refusing `__proto__`/`constructor`/`prototype`. */
export function safeAssign<T extends Record<string, unknown>>(target: T, key: string, value: unknown): void {
  if (isPollutingKey(key)) refuse("prototype-pollution", `Forbidden property name: ${key}`);
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Walks a payload once, refusing prototype-polluting keys, cycles, oversized
 * graphs and excessive nesting. Returns the same reference when it is safe.
 */
export function assertSafePayload(value: unknown): unknown {
  const seen = new WeakSet<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) refuse("payload-too-large", "Payload exceeds the maximum node count");
    if (depth > MAX_PAYLOAD_DEPTH) refuse("payload-too-deep", "Payload exceeds the maximum nesting depth");
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) refuse("payload-too-large", "Payload string exceeds the maximum length");
      return;
    }
    if (node === null || typeof node !== "object") return;
    if (seen.has(node)) refuse("cyclic-payload", "Payload contains a cycle");
    seen.add(node);
    if (Array.isArray(node)) {
      if (node.length > MAX_PAYLOAD_NODES) refuse("payload-too-large", "Payload array exceeds the maximum length");
      for (const item of node) walk(item, depth + 1);
      return;
    }
    for (const key of Object.keys(node)) {
      if (isPollutingKey(key)) refuse("prototype-pollution", `Forbidden property name: ${key}`);
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
  return value;
}

/** Removes every string that looks like a credential from free-form text. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${REDACTED}`)
    .replace(/((?:api[-_]?key|token|secret|password|authorization|training-key)["']?\s*[:=]\s*["']?)[^\s"',;}]+/gi, `$1${REDACTED}`);
  for (const secret of secrets) {
    if (secret.length >= 4) out = out.split(secret).join(REDACTED);
  }
  return out;
}

/** Redacts secrets inside an error message without mutating the original error. */
export function redactError(error: unknown, secrets: readonly string[] = []): Error {
  const message = error instanceof Error ? error.message : "Request failed";
  const safe = redactSecrets(message, secrets);
  if (error instanceof SecurityError) return new SecurityError(error.code, safe);
  if (error instanceof Error && error.message === safe) return error;
  const wrapped = new Error(safe);
  wrapped.name = error instanceof Error ? error.name : "Error";
  return wrapped;
}
