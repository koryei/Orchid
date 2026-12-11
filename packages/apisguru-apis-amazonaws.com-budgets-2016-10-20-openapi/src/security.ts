/**
 * Hardening primitives shared by the SDK transport and the MCP server.
 *
 * Every helper either refuses hostile input outright or neutralises it. Error
 * messages are deliberately generic: they never echo the offending value, so a
 * credential can never end up in a log or an exception message.
 */

/** Message used whenever a request would leave the configured origin. */
export const FOREIGN_ORIGIN_MESSAGE = "Refusing to send a request to a foreign origin";

/** Largest serialised request body accepted by the transport. */
export const MAX_PAYLOAD_BYTES = 256 * 1024;

/** Deepest JSON nesting accepted in a request body. */
export const MAX_JSON_DEPTH = 24;

/** Largest number of JSON nodes accepted in a request body. */
export const MAX_JSON_NODES = 10_000;

/** Keys that can rewrite an object prototype when merged or assigned. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const REDACTED = "[redacted]";

const SECRET_HEADERS: ReadonlySet<string> = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "x-api-key",
  "x-amz-security-token",
]);

const TOKEN_PATTERNS: readonly RegExp[] = [
  /(AWS4-HMAC-SHA256)[^\s"',]*/g,
  /(Bearer)\s+[A-Za-z0-9._~+/=-]+/g,
  /(Basic)\s+[A-Za-z0-9+/=]+/g,
];

/** Throws when `value` contains a control character (NUL, CR, LF, ...). */
export function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
}

/**
 * Returns `value` plus every distinct percent-decoded form of it (at most
 * `passes` extra forms). Decoding stops at the first malformed escape, so a
 * hostile `%` sequence can never make this throw.
 */
export function decodeVariants(value: string, passes = 3): string[] {
  const out: string[] = [value];
  let current = value;
  for (let i = 0; i < passes; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    out.push(next);
    current = next;
  }
  return out;
}

/**
 * Refuses paths that could escape the configured origin or climb the URL tree:
 * protocol-relative paths, backslashes, control characters and any `.` / `..`
 * segment, including their percent-encoded and double-encoded forms.
 */
export function assertSafePath(path: string): void {
  const [pathname] = path.split(/[?#]/);
  const rawVariants = decodeVariants(path);
  for (const variant of rawVariants.slice(0, 2)) {
    if (CONTROL_CHARS.test(variant)) {
      throw new Error("Refusing to send a path with control characters");
    }
  }
  for (const variant of decodeVariants(pathname ?? "")) {
    if (variant.includes("\\") || variant.includes("//")) {
      throw new Error(FOREIGN_ORIGIN_MESSAGE);
    }
    const segments = variant.split("/");
    if (segments.includes("..") || segments.includes(".")) {
      throw new Error("Refusing to send a path with traversal segments");
    }
  }
}

/** Refuses a query parameter name that is empty, oversized or polluting. */
export function assertQueryKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error("Refusing to send a forbidden query parameter");
  }
  if (key.length === 0 || key.length > 256 || CONTROL_CHARS.test(key)) {
    throw new Error("Refusing to send an invalid query parameter name");
  }
}

/**
 * Refuses header names outside the RFC 7230 token grammar and header values
 * containing CR, LF or NUL, which would allow response splitting.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || name.length > 256 || !HEADER_NAME.test(name)) {
    throw new Error("Refusing to send an invalid header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing to send header "${name}" with control characters`);
  }
}

/**
 * Walks `value` and refuses prototype-polluting keys, cycles, excessive nesting
 * and excessive breadth - the shapes used for deep-nesting denial of service.
 */
export function assertSafePayload(value: unknown, label = "payload"): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error(`${label} is nested too deeply`);
    }
    if (seen.has(node)) {
      throw new Error(`${label} contains a cycle`);
    }
    seen.add(node);
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error(`${label} has too many entries`);
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`${label} contains a forbidden key`);
      }
      stack.push({ node: child, depth: depth + 1 });
    }
  }
}

/** Refuses a serialised body larger than {@link MAX_PAYLOAD_BYTES}. */
export function assertPayloadSize(serialised: string): void {
  if (serialised.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Refusing to send a payload above the maximum request size");
  }
}

/** Refuses `value` when it is longer than `max` characters. */
export function assertBoundedString(value: string, max: number, label: string): void {
  if (value.length > max) {
    throw new Error(`${label} exceeds ${max} characters`);
  }
}

/** Collects the header values that must never appear in an error message. */
export function headerSecrets(headers: Record<string, string>): string[] {
  const out: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    if (SECRET_HEADERS.has(name.toLowerCase()) && value.length >= 4) {
      out.push(value);
    }
  }
  return out;
}

/** Removes known secrets and credential shapes from `text`. */
export function redactSecrets(text: string, secrets: Iterable<string> = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join(REDACTED);
  }
  for (const pattern of TOKEN_PATTERNS) {
    out = out.replace(pattern, (_match: string, prefix: string) => `${prefix} ${REDACTED}`);
  }
  return out;
}

/**
 * Collapses concurrent calls into one in-flight execution.
 *
 * Used for OAuth token refresh: many parallel requests that all observe a 401
 * share a single refresh round trip instead of racing each other and burning
 * through refresh tokens.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;
  private runs = 0;

  /** Number of executions actually started so far. */
  get executions(): number {
    return this.runs;
  }

  /** Starts `task` unless one is already in flight, then shares its result. */
  run(task: () => Promise<T>): Promise<T> {
    if (this.pending === null) {
      this.runs += 1;
      const started = Promise.resolve().then(task);
      this.pending = started.finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}
