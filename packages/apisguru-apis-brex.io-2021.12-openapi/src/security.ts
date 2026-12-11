/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure Web Standards TypeScript with zero runtime
 * dependencies so it can be tree-shaken into small bundles:
 *
 * - path / origin validation (SSRF and path-traversal defence)
 * - prototype-pollution safe record handling
 * - header name / value validation (CRLF injection defence)
 * - bounded-input validation (oversized / deeply nested payload defence)
 * - secret redaction for error messages
 * - single-flight de-duplication for concurrent token refreshes
 */

/** Object keys that can mutate a prototype chain when assigned. */
export const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:\/\//i;
const DOT_SEGMENT = /(?:^|[/])\.\.?(?:[/]|$)/;
const MAX_DECODE_ROUNDS = 4;
const REDACTED = "[REDACTED]";
const SECRET_PATTERN =
  /\b(?:user_key|authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|token|secret|password|bearer)\b\s*[:=]?\s*[A-Za-z0-9._~+/=-]{4,}/gi;

/** True when `key` is one of the prototype-mutating keys. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/** Throw when `key` could mutate a prototype chain. */
export function assertSafeKey(key: string): void {
  if (isDangerousKey(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/** Copy a record while dropping prototype-mutating keys. */
export function sanitizeRecord<T>(
  record: Record<string, T> | undefined
): Record<string, T> | undefined {
  if (record === undefined) {
    return undefined;
  }
  const out: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) {
    if (isDangerousKey(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Deep copy of a JSON value with prototype-mutating keys removed. */
export function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > 64) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafeKeys(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = stripUnsafeKeys(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Mask credentials in a message before it is thrown or logged. */
export function redactSecrets(text: string, extra: readonly string[] = []): string {
  let out = text.replace(SECRET_PATTERN, (match: string) => {
    const separator = match.search(/[:=\s]/);
    return separator > 0 ? `${match.slice(0, separator)}=${REDACTED}` : REDACTED;
  });
  for (const secret of extra) {
    if (secret.length >= 4) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/** Validate an HTTP header name. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.length} characters`);
  }
}

/** Reject CRLF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Decode a percent-encoded string repeatedly (bounded). */
export function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}

/** Reason a path fragment is unsafe, or `null` when it is fine. */
export function unsafePathReason(value: string): string | null {
  const decoded = decodeFully(value);
  if (CONTROL_CHARS.test(decoded)) {
    return "control character";
  }
  if (decoded.includes("\\")) {
    return "backslash";
  }
  if (DOT_SEGMENT.test(decoded)) {
    return "dot segment";
  }
  if (ABSOLUTE_URL.test(decoded)) {
    return "absolute URL";
  }
  if (decoded.startsWith("//")) {
    return "protocol-relative path";
  }
  return null;
}

/** Validate a path template before it is joined onto the API root. */
export function assertSafePathTemplate(template: string): void {
  if (!template.startsWith("/")) {
    throw new Error("Path template must start with '/'");
  }
  const reason = unsafePathReason(template.replace(/\{[^}]+\}/g, "param"));
  if (reason !== null) {
    throw new Error(`Unsafe path template rejected: ${reason}`);
  }
}

/** Limits applied to untrusted structured input. */
export interface InputLimits {
  readonly maxDepth?: number;
  readonly maxKeys?: number;
  readonly maxString?: number;
  readonly maxNodes?: number;
}

const DEFAULT_LIMITS: Required<InputLimits> = {
  maxDepth: 12,
  maxKeys: 256,
  maxString: 8192,
  maxNodes: 2048,
};

/**
 * Walk `value` iteratively (no recursion, so deep input cannot overflow the
 * stack) and throw as soon as a limit is exceeded.
 */
export function assertBoundedInput(value: unknown, limits: InputLimits = {}): void {
  const maxDepth = limits.maxDepth ?? DEFAULT_LIMITS.maxDepth;
  const maxKeys = limits.maxKeys ?? DEFAULT_LIMITS.maxKeys;
  const maxString = limits.maxString ?? DEFAULT_LIMITS.maxString;
  const maxNodes = limits.maxNodes ?? DEFAULT_LIMITS.maxNodes;

  const queue: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  let keys = 0;

  while (queue.length > 0) {
    const item = queue.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Input rejected: too many values");
    }
    if (item.depth > maxDepth) {
      throw new Error("Input rejected: nesting too deep");
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > maxString) {
        throw new Error("Input rejected: string too long");
      }
      continue;
    }
    if (Array.isArray(current)) {
      keys += current.length;
      if (keys > maxKeys) {
        throw new Error("Input rejected: too many entries");
      }
      for (const entry of current) {
        queue.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    if (current !== null && typeof current === "object") {
      const entries = Object.entries(current as Record<string, unknown>);
      keys += entries.length;
      if (keys > maxKeys) {
        throw new Error("Input rejected: too many keys");
      }
      for (const [key, entry] of entries) {
        if (isDangerousKey(key)) {
          throw new Error(`Unsafe object key rejected: ${key}`);
        }
        if (key.length > 128) {
          throw new Error("Input rejected: key too long");
        }
        queue.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
}

/**
 * De-duplicates concurrent work: while a refresh is in flight every caller
 * shares the same promise, so a burst of 401s triggers exactly one refresh.
 */
export class SingleFlight<T> {
  private readonly factory: () => Promise<T>;
  private pending: Promise<T> | null = null;

  constructor(factory: () => Promise<T>) {
    this.factory = factory;
  }

  /** True while a refresh is in flight. */
  get inFlight(): boolean {
    return this.pending !== null;
  }

  /** Run the factory once for all concurrent callers. */
  run(): Promise<T> {
    const existing = this.pending;
    if (existing !== null) {
      return existing;
    }
    const created = this.factory();
    this.pending = created;
    const clear = (): void => {
      if (this.pending === created) {
        this.pending = null;
      }
    };
    created.then(clear, clear);
    return created;
  }
}
