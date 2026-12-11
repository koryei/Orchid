/**
 * Hostile-input hardening shared by the SDK client, the OAuth wrapper and
 * the MCP server.
 *
 * Every helper is a pure function: it returns a neutralised value or throws a
 * {@link SecurityError} whose message names the attack class without ever
 * echoing a credential or a raw payload.
 */

/** Error raised when an input would escape the trust boundary. */
export class SecurityError extends Error {
  /** Stable machine-readable code of the rejected vector. */
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

/** Longest accepted path, query or header value. */
export const MAX_PARAM_LENGTH = 2048;
/** Maximum character length of an OData filter expression. */
export const MAX_FILTER_LENGTH = 1024;
/** Maximum object/array nesting accepted in a request body. */
export const MAX_DEPTH = 16;
/** Maximum number of JSON nodes accepted in a request body. */
export const MAX_NODES = 2000;

const HOSTILE_NAME = /^(?:__proto__|prototype|constructor)$/;
const TRAVERSAL = /\.{2,}|\/|\\/;
const TRAVERSAL_ALL = /\.{2,}|\/|\\/g;
const CONTROL = /[\u0000-\u001f\u007f\u2028\u2029]/;
/** A parenthesised class followed by a quantifier that is then repeated. */
const REPEATED_CLASS = /\(([^()]{1,12})\)[*+]\1[*+]/;
const NESTED_QUANTIFIER = /\([^()]*[*+][^()]*\)[*+]/;
const LONG_RUN = /(.)\1{63,}/s;

/** True when `key` is a prototype-pollution property name. */
export function isHostileKey(key: string): boolean {
  return HOSTILE_NAME.test(key);
}

/** Reject a hostile property name (prototype pollution vector). */
export function assertSafeKey(key: string): void {
  if (isHostileKey(key)) {
    throw new SecurityError("PROTOTYPE_POLLUTION", `Hostile key rejected: ${key}`);
  }
}

/** Decode a value repeatedly so double/triple-encoded payloads are visible. */
function decodeFully(text: string): string {
  let out = text;
  for (let round = 0; round < 5; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(out);
    } catch {
      break;
    }
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * Normalise one path parameter.
 *
 * Separators and dot segments (raw, percent-encoded or multiply encoded) are
 * stripped so a value can never climb out of its URL segment, while harmless
 * characters such as CRLF stay in place and are percent-encoded later.
 */
export function safePathParam(name: string, value: unknown): string {
  assertSafeKey(name);
  const text = typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
  if (text === "") {
    throw new SecurityError("MISSING_PARAM", `Missing path parameter: ${name}`);
  }
  if (text.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("OVERSIZED", `Path parameter too long: ${name}`);
  }
  const decoded = decodeFully(text);
  if (!TRAVERSAL.test(decoded)) {
    return text;
  }
  const cleaned = decoded.replace(TRAVERSAL_ALL, "");
  if (cleaned === "") {
    throw new SecurityError("PATH_TRAVERSAL", `Path traversal blocked in parameter: ${name}`);
  }
  return cleaned;
}

/** Validate a query parameter value (never a path segment). */
export function safeQueryValue(name: string, value: string | number | boolean): string {
  assertSafeKey(name);
  const text = String(value);
  if (text.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("OVERSIZED", `Query value too long: ${name}`);
  }
  if (CONTROL.test(text)) {
    throw new SecurityError("CRLF_INJECTION", `Control characters blocked in query value: ${name}`);
  }
  return text;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function safeHeaderName(name: string): string {
  assertSafeKey(name);
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new SecurityError("HEADER_INJECTION", "Invalid header name");
  }
  return name;
}

/** Validate a header value: no CRLF, no NUL and no oversized payload. */
export function safeHeaderValue(name: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("OVERSIZED", `Header value too long: ${name}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError("HEADER_INJECTION", `Invalid CRLF sequence in header: ${name}`);
  }
  return value;
}

/**
 * True when an OData filter is safe to forward.
 *
 * Rejects control characters, oversized expressions and the classic
 * catastrophic-backtracking shapes so the expression can never become a
 * ReDoS payload for an upstream regex engine.
 */
export function isSafeFilter(filter: string): boolean {
  if (filter.length > MAX_FILTER_LENGTH) return false;
  if (CONTROL.test(filter)) return false;
  if (REPEATED_CLASS.test(filter) || NESTED_QUANTIFIER.test(filter) || LONG_RUN.test(filter)) return false;
  return true;
}

/** Guard one string scalar of a JSON payload. */
function guardString(value: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("OVERSIZED", "Payload string too long");
  }
  if (/[\u0000\u2028\u2029]/.test(value)) {
    throw new SecurityError("PAYLOAD_INJECTION", "Forbidden control characters in payload");
  }
}

/** A JSON-serialisable value that survived {@link cleanPayload}. */
export type SafePayload = string | number | boolean | null | SafePayload[] | { [key: string]: SafePayload };

/**
 * Copy a payload into null-prototype containers.
 *
 * Prototype-pollution keys are dropped instead of copied, and excessive
 * nesting, node counts or string sizes are refused, so a hostile body can
 * neither pollute the process nor exhaust the stack.
 */
export function cleanPayload(value: unknown): SafePayload {
  let nodes = 0;
  const copy = (node: unknown, depth: number): SafePayload => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new SecurityError("OVERSIZED", "Payload has too many nodes");
    }
    if (depth > MAX_DEPTH) {
      throw new SecurityError("DEEP_NESTING", "Payload nesting depth exceeded");
    }
    if (typeof node === "string") {
      guardString(node);
      return node;
    }
    if (node === null || typeof node !== "object") {
      return typeof node === "number" || typeof node === "boolean" ? node : null;
    }
    if (Array.isArray(node)) {
      return node.map((item) => copy(item, depth + 1));
    }
    const target = Object.create(null) as Record<string, SafePayload>;
    for (const key of Object.keys(node)) {
      if (isHostileKey(key)) continue;
      target[key] = copy((node as Record<string, unknown>)[key], depth + 1);
    }
    return target;
  };
  return copy(value, 0);
}

/** Common shapes of bearer credentials that must never be echoed back. */
const TOKEN_SHAPES: readonly RegExp[] = [
  /\bBearer\s+[^\s"',;]+/gi,
  /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g,
  /\b[A-Za-z0-9_~+=-]{32,}={0,2}\b/g,
];

/** Remove every credential-looking substring from a message. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const shape of TOKEN_SHAPES) {
    out = out.replace(shape, "[redacted]");
  }
  return out;
}
