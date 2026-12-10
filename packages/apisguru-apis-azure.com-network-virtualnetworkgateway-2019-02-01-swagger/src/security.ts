/**
 * Input-hardening helpers shared by the SDK client and the MCP server.
 *
 * Everything here is pure and dependency free: header sanitisation, path and
 * query parameter validation, iterative (stack-safe) structure limits and
 * secret redaction for error messages.
 */

/** Property names that are able to pollute object prototypes. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Header names allowed by the RFC 7230 `token` production. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** C0 control characters plus DEL are never valid inside a header value. */
const CONTROL_CHARS = /[\u0000-\u0008\u000A-\u001F\u007F]/;

/** CR or LF specifically, reported with a dedicated message. */
const CRLF = /[\r\n]/;

/** A `.` or `..` segment delimited by separators, used to detect traversal. */
const DOT_SEGMENT = /(^|[/\\])\.\.?([/\\]|$)/;

/** Pre-encoded dot segments or separators (`%2e`, `%2f`, `%5c`). */
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;

/** Limits applied to untrusted structured input before schema validation. */
export interface StructureLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
  readonly maxArrayLength: number;
}

/** Conservative defaults sized for the Azure Network API payloads. */
export const DEFAULT_STRUCTURE_LIMITS: StructureLimits = {
  maxDepth: 24,
  maxNodes: 10000,
  maxStringLength: 65536,
  maxArrayLength: 500,
};

/** Raised when untrusted input exceeds a hardening limit. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** True when a key is able to pollute a prototype chain. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Validate a header name.
 *
 * @throws when the name is empty or contains separators, spaces or CRLF.
 */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate a header value.
 *
 * @throws on CR/LF (header injection) or on other control characters.
 */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Validate and percent-encode a single path parameter.
 *
 * @throws on control characters, dot segments or pre-encoded separators so a
 * hostile value can never escape its path segment.
 */
export function sanitizePathParam(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (DOT_SEGMENT.test(value)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  if (ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Encoded path separator blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Validate a query-string key. */
export function sanitizeQueryKey(key: string): string {
  if (isForbiddenKey(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Invalid control character in query parameter name");
  }
  return key;
}

/** Validate a query-string value. */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in query parameter value");
  }
  return value;
}

/**
 * Walk untrusted input iteratively (never recursively, so hostile nesting can
 * not overflow the call stack) and reject prototype-polluting keys as well as
 * excessive depth, node count, string length or array length.
 *
 * @throws {UnsafeInputError} when a limit is exceeded.
 */
export function assertSafeStructure(
  value: unknown,
  limits: StructureLimits = DEFAULT_STRUCTURE_LIMITS
): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new UnsafeInputError("Input exceeds the maximum node count");
    }
    if (entry.depth > limits.maxDepth) {
      throw new UnsafeInputError("Input exceeds the maximum nesting depth");
    }
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > limits.maxStringLength) {
        throw new UnsafeInputError("Input string exceeds the maximum length");
      }
      continue;
    }
    if (Array.isArray(node)) {
      if (node.length > limits.maxArrayLength) {
        throw new UnsafeInputError("Input array exceeds the maximum length");
      }
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new UnsafeInputError(`Forbidden object key: ${key}`);
        }
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Patterns whose matches are replaced before a message reaches a caller. */
const REDACTIONS: readonly (readonly [RegExp, string])[] = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]"],
  [
    /("(?:authorizationKey|sharedKey|radiusServerSecret|access_token|token)"\s*:\s*")[^"]*(")/gi,
    "$1[REDACTED]$2",
  ],
  [/([?&](?:token|access_token|api[-_]?key|sig)=)[^&\s"']*/gi, "$1[REDACTED]"],
];

/** Strip credentials from a message before it is surfaced or logged. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
