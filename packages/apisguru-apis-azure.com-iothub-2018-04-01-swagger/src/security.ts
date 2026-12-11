/**
 * Security primitives shared by the SDK client and the MCP server:
 * header sanitising, secret redaction, prototype-safe copies, bounded JSON
 * validation and single-flight token refresh.
 */

/** Object keys that can mutate a prototype when assigned. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters (CR, LF, NUL, ...) that enable header injection. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token of a legal header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Longest path parameter accepted by the SDK and the MCP schemas. */
export const MAX_PATH_PARAM = 2048;

/** True when the string carries a control character (CRLF injection vector). */
export function hasControlChars(value: string): boolean {
  return CONTROL.test(value);
}

/** Validate a header name, rejecting CRLF and separator injection. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, rejecting CRLF and other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * True when a path parameter is a single, encodable segment. Values are later
 * percent-encoded (`/`, `\` and `%` included), so a value can never introduce a
 * new path segment; bare dot segments and pre-encoded dots are refused.
 */
export function isSafePathValue(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_PARAM) {
    return false;
  }
  if (hasControlChars(value)) {
    return false;
  }
  const lower = value.toLowerCase();
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c")) {
    return false;
  }
  return lower !== "." && lower !== "..";
}

const SECRETS: readonly (readonly [RegExp, string])[] = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]"],
  [/SharedAccessSignature\s+[^"',}\s]+/gi, "SharedAccessSignature [REDACTED]"],
  [/\bsig=[^&"'\s]+/gi, "sig=[REDACTED]"],
  [/\b(?:sk|pk)-[A-Za-z0-9]{8,}/g, "[REDACTED]"],
];

/** Mask bearer tokens, SAS signatures and API keys inside free text. */
export function redact(text: string): string {
  let out = text;
  for (const entry of SECRETS) {
    out = out.replace(entry[0], entry[1]);
  }
  return out;
}

/**
 * True when a JSON value carries a key that could pollute a prototype.
 * Iterative, so hostile nesting cannot exhaust the stack.
 */
export function containsUnsafeKey(value: unknown): boolean {
  const queue: unknown[] = [value];
  let visited = 0;
  while (queue.length > 0 && visited < 100_000) {
    const entry = queue.pop();
    visited += 1;
    if (Array.isArray(entry)) {
      for (const child of entry) {
        queue.push(child);
      }
    } else if (entry !== null && typeof entry === "object") {
      for (const [key, child] of Object.entries(entry as Record<string, unknown>)) {
        if (UNSAFE_KEYS.has(key)) {
          return true;
        }
        queue.push(child);
      }
    }
  }
  return false;
}

/** Deep copy of a JSON value with secrets masked and prototype keys dropped. */
export function redactValue(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    return redact(value);
  }
  if (depth > 32) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = redactValue(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Limits applied to untrusted JSON payloads before they are parsed. */
export interface JsonBounds {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxString: number;
  readonly maxKey: number;
}

/** Default DoS guards: shallow, small and short strings only. */
export const DEFAULT_BOUNDS: JsonBounds = { maxDepth: 16, maxNodes: 5000, maxString: 65536, maxKey: 256 };

/**
 * True when a value is plain JSON within the given bounds. The walk stops at
 * `maxDepth`, so pathological nesting cannot exhaust the stack or the CPU.
 */
export function isBoundedJson(value: unknown, bounds: JsonBounds = DEFAULT_BOUNDS): boolean {
  let nodes = 0;
  const walk = (entry: unknown, depth: number): boolean => {
    nodes += 1;
    if (nodes > bounds.maxNodes || depth > bounds.maxDepth) {
      return false;
    }
    if (typeof entry === "string") {
      return entry.length <= bounds.maxString;
    }
    if (entry === null || typeof entry === "number" || typeof entry === "boolean") {
      return true;
    }
    if (Array.isArray(entry)) {
      return entry.every((child) => walk(child, depth + 1));
    }
    if (typeof entry === "object") {
      for (const [key, child] of Object.entries(entry as Record<string, unknown>)) {
        if (key.length > bounds.maxKey || UNSAFE_KEYS.has(key)) {
          return false;
        }
        if (!walk(child, depth + 1)) {
          return false;
        }
      }
      return true;
    }
    return false;
  };
  return walk(value, 0);
}

/**
 * Async credential source that refreshes at most once for concurrent callers,
 * so parallel requests cannot stampede an OAuth refresh endpoint.
 */
export class TokenProvider {
  private cached: string | undefined;
  private pending: Promise<string> | null = null;
  private readonly refresh: () => Promise<string>;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Current token, sharing one in-flight refresh between all callers. */
  get(): Promise<string> {
    if (this.cached !== undefined) {
      return Promise.resolve(this.cached);
    }
    if (this.pending === null) {
      this.pending = this.refresh().then(
        (token) => {
          this.cached = token;
          this.pending = null;
          return token;
        },
        (error: unknown) => {
          this.pending = null;
          throw error instanceof Error ? error : new Error("Token refresh failed");
        }
      );
    }
    return this.pending;
  }

  /** Drop the cached token, for example after an HTTP 401. */
  invalidate(): void {
    this.cached = undefined;
  }
}
