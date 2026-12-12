/**
 * Hostile-input hardening shared by the Honeycode SDK and its MCP server.
 *
 * Every helper here is pure and dependency free: it either returns a value that
 * is safe to put on the wire or throws a descriptive error that never contains
 * the offending secret.
 */

/** Object keys that JavaScript prototype chains treat specially. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Deepest object or array nesting accepted from a caller. */
export const MAX_DEPTH = 16;

/** Default largest serialized request body accepted, in characters. */
export const MAX_PAYLOAD_CHARS = 1_048_576;

/** URL schemes that would let a path parameter point at another origin. */
const HOSTILE_SCHEME = /^(https?|wss?|ftp|file|gopher|data|javascript|jar|ldap|dict):/i;

/** Fails when `value` is not a plain finite number in `[min, max]`. */
export function assertSafeNumber(name: string, value: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`Invalid numeric value for ${name}`);
  }
  return value;
}

/**
 * Rejects control characters (including CR and LF) that would let a value break
 * out of a header line, a log line or a path segment.
 */
export function assertNoControlChars(name: string, value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in ${name}`);
  }
  return value;
}

/**
 * Rejects a value carrying a URL scheme or a protocol-relative prefix of its
 * own, the shape an origin-override (SSRF) attempt takes when smuggled into a
 * path segment. ARNs such as `arn:aws:...` are not URL schemes and are allowed.
 */
export function assertNoScheme(name: string, value: string): string {
  if (HOSTILE_SCHEME.test(value) || value.startsWith("//") || value.startsWith("\\\\")) {
    throw new Error(`Refusing absolute or protocol-relative value for ${name}`);
  }
  return value;
}

/**
 * Returns `value` unchanged when no object key along its graph is
 * `__proto__`, `constructor` or `prototype`, and throws otherwise so a parsed
 * JSON payload can never pollute `Object.prototype`.
 */
export function assertNoPrototypePollution<T>(value: T): T {
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): void => {
    if (node === null || typeof node !== "object") {
      return;
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Input is nested too deeply");
    }
    if (seen.has(node)) {
      return;
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node as unknown[]) {
        walk(item, depth + 1);
      }
      return;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Refusing prototype-polluting input");
      }
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
  return value;
}

/**
 * Refuses payloads that are too large or nested too deeply, the two shapes of a
 * denial-of-service attempt against a schema parser.
 */
export function assertPayloadBudget(
  value: unknown,
  maxChars: number = MAX_PAYLOAD_CHARS
): unknown {
  const serialized = safeStringify(value);
  if (serialized.length > maxChars) {
    throw new Error(`Payload exceeds ${maxChars} characters`);
  }
  const walk = (node: unknown, level: number): void => {
    if (level > MAX_DEPTH) {
      throw new Error("Input is nested too deeply");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node as unknown[]) {
        walk(item, level + 1);
      }
      return;
    }
    for (const child of Object.values(node as Record<string, unknown>)) {
      walk(child, level + 1);
    }
  };
  walk(value, 0);
  return value;
}

/**
 * `JSON.stringify` that tolerates cycles and `BigInt`, so the size check can
 * never itself throw on hostile input.
 */
export function safeStringify(value: unknown): string {
  const seen = new Set<object>();
  return (
    JSON.stringify(value, (_key: string, inner: unknown) => {
      if (typeof inner === "bigint") {
        return inner.toString();
      }
      if (inner !== null && typeof inner === "object") {
        if (seen.has(inner)) {
          return "[Circular]";
        }
        seen.add(inner);
      }
      return inner;
    }) ?? ""
  );
}

/**
 * Removes anything that looks like a credential from a message that is about
 * to be shown to a user or written to a log.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g, "[redacted]")
    .replace(
      /\b(aws_secret_access_key|secretAccessKey|sessionToken|accessKeyId|x-amz-security-token)\b\s*[=:]\s*("[^"]*"|'[^']*'|\S+)/gi,
      "$1=[redacted]"
    )
    .replace(
      /\b(token|password|passwd|secret|api[_-]?key|authorization)\b\s*[=:]\s*("[^"]*"|'[^']*'|[^\s&,;]+)/gi,
      "$1=[redacted]"
    );
}

/**
 * Rejects dot segments and percent-encoded separators in a path value, which is
 * how a path parameter tries to climb out of its segment.
 */
export function assertNoTraversal(decodedPath: string): string {
  for (const segment of decodedPath.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Refusing path traversal in request path");
    }
  }
  if (/%2e%2e|%2f|%5c/i.test(decodedPath)) {
    throw new Error("Refusing encoded path traversal in request path");
  }
  return decodedPath;
}
