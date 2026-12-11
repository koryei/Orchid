/**
 * Shared hardening primitives used by both the zero-dependency SDK client and
 * the semantic MCP server.
 *
 * Every helper either returns a sanitised value or throws a {@link SecurityError}
 * whose message never contains the rejected value of a secret.
 */

/** Error raised when hostile or malformed input is refused. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Maximum nesting depth accepted for request bodies and MCP tool inputs. */
export const MAX_DEPTH = 24;
/** Maximum number of values accepted for request bodies and MCP tool inputs. */
export const MAX_NODES = 5_000;
/** Maximum serialised size (characters) of an MCP tool input payload. */
export const MAX_INPUT_CHARS = 262_144;
/** Maximum length of a single path parameter. */
export const MAX_SEGMENT = 512;

/** Refuse object keys that can rewrite a prototype chain. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new SecurityError(`Unsafe object key rejected: ${key}`);
  }
}

/** Deeply validate a payload for prototype-pollution keys, depth and node count. */
export function assertSafePayload(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: 0 }
): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new SecurityError("Payload has too many values");
  }
  if (depth > MAX_DEPTH) {
    throw new SecurityError("Payload nesting is too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      assertSafeKey(key);
      assertSafePayload(child, depth + 1, budget);
    }
  }
}

/** Validate an untrusted MCP tool input before it reaches a Zod schema. */
export function guardInput(input: unknown): void {
  let text: string;
  try {
    text = JSON.stringify(input) ?? "";
  } catch {
    throw new SecurityError("Input is not serialisable");
  }
  if (text.length > MAX_INPUT_CHARS) {
    throw new SecurityError("Input payload is too large");
  }
  assertSafePayload(input);
}

/** Remove every secret occurrence from a message before it is surfaced. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Encode one path parameter, refusing traversal, control characters and over-long values. */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT) {
    throw new SecurityError(`Path parameter is too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Illegal control character in path parameter: ${label}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new SecurityError(`Illegal control character in path parameter: ${label}`);
  }
  if (decoded.includes("..") || decoded.includes("\\")) {
    throw new SecurityError(`Path traversal rejected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name rejected");
  }
  return name;
}

/** Validate a header value, refusing CRLF and every other control character. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid control character in header value");
  }
  return value;
}

/** Strip bearer credentials from a message before it is surfaced to a caller. */
export function redactBearer(message: string): string {
  return message.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
}
