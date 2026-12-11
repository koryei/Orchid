/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every guard refuses an attack by throwing a {@link SecurityError}. No guard
 * ever echoes a credential back into its message: header values, tokens and
 * authorization material are redacted before they can reach a log or an error.
 */

/** Maximum object nesting accepted in a request payload. */
export const MAX_JSON_DEPTH = 24;
/** Maximum number of values accepted in a request payload. */
export const MAX_JSON_NODES = 20000;
/** Maximum length of a single string accepted in a request payload. */
export const MAX_STRING_LENGTH = 1000000;

/** Keys that would let a payload reach an object prototype. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Header names allowed on the wire (RFC 7230 token). */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Characters that would split a header value into a smuggled second header. */
const HEADER_BREAK = /[\r\n\0]/;

/** Control characters that must never appear in a request path. */
const PATH_CONTROL = /[\u0000-\u001f\u007f]/;

/** Raised when hostile input is refused. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [redacted]"],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, "[redacted]"],
  [
    /((?:x-amz-security-token|authorization|awsaccesskeyid|awssecretaccesskey|sessiontoken|password|secret|token)\s*[:=]\s*)["']?[^\s,;&"']+/gi,
    "$1[redacted]",
  ],
];

/**
 * Removes credentials from free text before it is stored in an error, a log
 * line or a telemetry event.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Refuses a header whose name is not a valid token or whose value contains CR,
 * LF or NUL, which would otherwise smuggle a second header onto the wire.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError(`Refusing header with an invalid name: ${redactSecrets(name).slice(0, 64)}`);
  }
  if (HEADER_BREAK.test(value)) {
    throw new SecurityError(`Refusing header "${name}" because its value contains CR, LF or NUL`);
  }
}

/** Validates every entry of a header map. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Walks `value` and refuses prototype-polluting keys, pathological nesting,
 * oversized strings and node-count bombs before any schema or JSON encoder
 * touches the payload. The walk is iterative, so a deeply nested payload can
 * never overflow the call stack.
 */
export function assertNoPrototypePollution(value: unknown): void {
  const seen = new WeakSet<object>();
  const pending: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (pending.length > 0) {
    const item = pending.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new SecurityError("Refusing payload with too many values");
    }
    const node = item.node;
    if (node === null || typeof node !== "object") {
      if (typeof node === "string" && node.length > MAX_STRING_LENGTH) {
        throw new SecurityError("Refusing payload with an oversized string");
      }
      continue;
    }
    if (seen.has(node)) {
      continue;
    }
    seen.add(node);
    if (item.depth > MAX_JSON_DEPTH) {
      throw new SecurityError("Refusing payload nested too deeply");
    }
    const entries: Iterable<[string | number, unknown]> = Array.isArray(node)
      ? (node as unknown[]).entries()
      : Object.entries(node as Record<string, unknown>);
    for (const [key, child] of entries) {
      if (FORBIDDEN_KEYS.has(String(key))) {
        throw new SecurityError(
          `Refusing payload key "${String(key)}" that could pollute a prototype`
        );
      }
      pending.push({ node: child, depth: item.depth + 1 });
    }
  }
}

/** Decodes a value up to three times so double or triple encoding cannot hide a segment. */
function decodeRepeatedly(value: string): string {
  let current = value;
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Refuses control characters, backslashes, traversal segments (`..`, `.`) and
 * encoded slashes inside a request path, so a hostile path parameter can never
 * climb out of the configured origin.
 */
export function assertSafePath(path: string): void {
  if (PATH_CONTROL.test(path)) {
    throw new SecurityError("Refusing a path that contains control characters");
  }
  if (path.includes("\\")) {
    throw new SecurityError("Refusing a path that contains a backslash");
  }
  const hashAt = path.indexOf("#");
  const queryAt = path.indexOf("?");
  let end = path.length;
  if (queryAt >= 0) {
    end = Math.min(end, queryAt);
  }
  if (hashAt >= 0) {
    end = Math.min(end, hashAt);
  }
  for (const segment of path.slice(0, end).split("/")) {
    const decoded = decodeRepeatedly(segment);
    if (decoded === "." || decoded === "..") {
      throw new SecurityError("Refusing a path containing a traversal segment");
    }
    if (decoded.includes("/") || decoded.includes("\\")) {
      throw new SecurityError("Refusing a path segment containing an encoded slash");
    }
  }
}

/**
 * Runs one async task at a time and shares its result with every concurrent
 * caller, so a credential refresh happens exactly once under load instead of
 * racing and invalidating itself.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;
  private readonly task: () => Promise<T>;

  constructor(task: () => Promise<T>) {
    this.task = task;
  }

  /** Executes the task, or joins the run already in flight. */
  run(): Promise<T> {
    if (this.pending === null) {
      this.pending = this.task().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}
