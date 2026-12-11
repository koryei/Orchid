/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper refuses hostile input instead of trying to repair it, so an
 * attack is neutralised before a request or a tool call leaves the process.
 */

/** Error thrown when input tries to escape the sandbox or poison an object. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Longest accepted value of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 2048;
/** Deepest accepted JSON nesting of a request body or tool input. */
export const MAX_JSON_DEPTH = 32;
/** Largest accepted number of JSON values in a request body or tool input. */
export const MAX_JSON_NODES = 20_000;

/** Percent-decodes twice, returning `null` when the input is malformed. */
function decodeTwice(value: string): string | null {
  let decoded = value;
  for (let pass = 0; pass < 2; pass += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) {
        return decoded;
      }
      decoded = next;
    } catch {
      return null;
    }
  }
  return decoded;
}

/**
 * Explains why `path` could be used to override the request origin, or returns
 * `null` when the path is a plain same-origin relative path.
 */
export function originOverrideReason(path: string): string | null {
  if (path.startsWith("//")) {
    return "protocol-relative path";
  }
  if (path.includes("\\")) {
    return "backslash in path";
  }
  if (CONTROL_CHARS.test(path)) {
    return "control character in path";
  }
  const pathOnly = path.split(/[?#]/)[0] ?? path;
  if (pathOnly.includes("://")) {
    return "absolute URL in path";
  }
  const decoded = decodeTwice(pathOnly);
  if (decoded === null) {
    return "malformed percent-encoding";
  }
  if (decoded.includes("\u0000") || decoded.includes("\\")) {
    return "encoded backslash or NUL";
  }
  if (decoded.startsWith("//") || decoded.includes("://")) {
    return "encoded origin override";
  }
  if (decoded.split("/").includes("..")) {
    return "path traversal";
  }
  return null;
}

/**
 * Validates one path parameter before it is percent-encoded into the URL.
 * Returns the value unchanged so it can be used inline.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new SecurityError(`Path parameter ${name} must not be empty`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new SecurityError(`Path parameter ${name} is longer than ${MAX_PATH_PARAM_LENGTH}`);
  }
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    throw new SecurityError(`Refusing control characters in path parameter ${name}`);
  }
  if (value.includes("://") || value.startsWith("//")) {
    throw new SecurityError(`Refusing origin override in path parameter ${name}`);
  }
  const decoded = decodeTwice(value);
  if (decoded === null) {
    throw new SecurityError(`Refusing malformed percent-encoding in path parameter ${name}`);
  }
  if (decoded.includes("..") || decoded.includes("\\") || decoded.startsWith("//")) {
    throw new SecurityError(`Refusing path traversal in path parameter ${name}`);
  }
  return value;
}

/** Rejects query keys that would poison an object prototype. */
export function assertSafeQueryKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new SecurityError(`Refusing unsafe query key: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new SecurityError("Refusing control characters in a query key");
  }
  return key;
}

/** Rejects query values carrying CRLF or other control characters. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Refusing control characters in query value ${key}`);
  }
  return value;
}

/**
 * Validates header names and values, refusing CRLF injection, NUL bytes and
 * prototype-poisoning names. Returns a clean copy of the map.
 */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (UNSAFE_KEYS.has(key) || !HEADER_NAME.test(key)) {
      throw new SecurityError(`Refusing invalid header name: ${key.slice(0, 32)}`);
    }
    if (CONTROL_CHARS.test(value)) {
      throw new SecurityError(`Refusing control characters in header ${key}`);
    }
    clean[key] = value;
  }
  return clean;
}

/**
 * Walks a JSON value and refuses prototype-poisoning keys, excessive nesting and
 * oversized payloads, which keeps the Zod schemas safe from denial of service.
 */
export function assertSafeJson(
  value: unknown,
  limits: { maxDepth?: number; maxNodes?: number } = {}
): void {
  const maxDepth = limits.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = limits.maxNodes ?? MAX_JSON_NODES;
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new SecurityError(`Payload exceeds the maximum of ${maxNodes} values`);
    }
    if (entry.depth > maxDepth) {
      throw new SecurityError(`Payload exceeds the maximum nesting depth of ${maxDepth}`);
    }
    if (entry.node === null || typeof entry.node !== "object") {
      continue;
    }
    for (const [key, child] of Object.entries(entry.node as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new SecurityError(`Refusing unsafe object key: ${key}`);
      }
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(bearer\s+)[^\s,;]+/gi, "$1[REDACTED]"],
  [
    /((?:authorization|token|secret|password|credential|api[_-]?key)["']?\s*[:=]\s*["']?)[^&\s"',;}]+/gi,
    "$1[REDACTED]",
  ],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[REDACTED]"],
];

/** Removes credentials from a message before it is thrown or logged. */
export function redactSecrets(text: string): string {
  let clean = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean;
}

/** Single-flight credential holder. */
export interface TokenRefresher {
  getToken(): Promise<string>;
}

/**
 * Coalesces concurrent refreshes into one in-flight request so a burst of
 * parallel calls cannot race on the same credential, and redacts failures.
 */
export function createTokenRefresher(refresh: () => Promise<string>): TokenRefresher {
  let pending: Promise<string> | null = null;
  let cached: string | null = null;
  return {
    getToken(): Promise<string> {
      if (cached !== null) {
        return Promise.resolve(cached);
      }
      if (pending !== null) {
        return pending;
      }
      const attempt = (async (): Promise<string> => {
        try {
          const token = await refresh();
          if (typeof token !== "string" || token.length === 0) {
            throw new SecurityError("Token refresh returned an empty credential");
          }
          cached = token;
          return token;
        } catch (error) {
          const reason = error instanceof Error ? error.message : "unknown refresh failure";
          throw new SecurityError(`Token refresh failed: ${redactSecrets(reason)}`);
        } finally {
          pending = null;
        }
      })();
      pending = attempt;
      return attempt;
    },
  };
}
