/**
 * Defence-in-depth helpers shared by the SDK client and the MCP server.
 *
 * Covers the hostile input classes that a generated SDK has to survive:
 * origin overrides, path traversal, prototype pollution, header injection,
 * oversized or deeply nested payloads, secret leakage and concurrent token
 * refreshes. Every helper either neutralises the input or refuses it with a
 * deterministic error that never echoes a secret.
 */

/** Property names that can poison an object prototype when merged. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Header or field names whose values are treated as secrets. */
const SECRET_KEY = /^(?:authorization|cookie|set-cookie|password|secret|.*token.*|.*secret.*|.*credential.*|.*api[-_]?key.*|accesskey.*)$/i;

/** Maximum nesting depth accepted for one payload or tool input. */
export const MAX_INPUT_DEPTH = 32;

/** Maximum number of values accepted in one payload or tool input. */
export const MAX_INPUT_NODES = 50_000;

/** Maximum length of a single string value. */
export const MAX_INPUT_STRING = 262_144;

/** True when `key` is a prototype-polluting property name. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** True when the header or field `key` carries a credential. */
export function isSecretKey(key: string): boolean {
  return SECRET_KEY.test(key);
}

/**
 * Removes every known secret literal and bearer credential from `text`.
 */
export function scrubSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(/(bearer\s+)[A-Za-z0-9._~+/-]{8,}/gi, "$1[redacted]");
}

/**
 * Deeply copies `value`, replacing credential fields and secret literals so an
 * error body can be logged safely.
 */
export function redactSecrets(
  value: unknown,
  secrets: readonly string[] = [],
  depth = 0
): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    return "[redacted]";
  }
  if (typeof value === "string") {
    return scrubSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = isSecretKey(key) ? "[redacted]" : redactSecrets(item, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Collects the credential values present in a set of header pairs.
 *
 * The whole header value is a secret, and so is the credential inside a
 * `Bearer <token>` value: an upstream body that echoes only the token must not
 * survive redaction just because the header also carried the scheme.
 */
export function collectSecrets(headers: Iterable<[string, string]>): string[] {
  const secrets: string[] = [];
  for (const [name, value] of headers) {
    if (!isSecretKey(name)) {
      continue;
    }
    if (value.length >= 4) {
      secrets.push(value);
    }
    const bearer = /^\s*bearer\s+(\S+)\s*$/i.exec(value);
    const token = bearer?.[1];
    if (token !== undefined && token.length >= 4 && !secrets.includes(token)) {
      secrets.push(token);
    }
  }
  return secrets;
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE_UNSAFE = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/**
 * Rejects header names that are not RFC 7230 tokens and values containing
 * CR, LF, NUL or other control characters (response splitting).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Unsafe header name: ${name.slice(0, 40)}`);
  }
  if (HEADER_VALUE_UNSAFE.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
}

function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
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

const PATH_UNSAFE = /[\u0000-\u001f\u007f\\]/;

/**
 * Rejects path parameter values that would escape their path segment once the
 * server (or an intermediate proxy) decodes them: dot segments in any encoding,
 * backslashes, control characters and collapsed slashes.
 */
export function assertSafePathValue(name: string, value: string): void {
  const decoded = fullyDecode(value);
  const dotSegment = decoded.split("/").some((segment) => segment === ".." || segment === ".");
  if (dotSegment || PATH_UNSAFE.test(decoded) || decoded.includes("//")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
}

interface Budget {
  nodes: number;
}

function takeNode(budget: Budget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new Error("Payload exceeds the maximum size");
  }
}

function sanitizeValue(value: unknown, depth: number, budget: Budget): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  takeNode(budget);
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_STRING) {
      throw new Error("Payload string too long");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, budget));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = sanitizeValue(item, depth + 1, budget);
    }
    return out;
  }
  return value;
}

/**
 * Returns a deep copy of `value` with prototype-polluting keys dropped, and
 * refuses payloads that are too deep, too large or contain oversized strings.
 */
export function sanitizePayload<T>(value: T): T {
  return sanitizeValue(value, 0, { nodes: 0 }) as T;
}

/**
 * Iteratively validates a raw (untrusted) tool input before it reaches a Zod
 * schema: bounded depth, bounded node count, bounded strings and no
 * prototype-polluting keys. Iterative so hostile depth cannot overflow the
 * stack.
 */
export function assertBoundedInput(value: unknown): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > MAX_INPUT_STRING) {
        throw new Error("Tool input exceeds the maximum string length");
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (item.depth >= MAX_INPUT_DEPTH) {
      throw new Error("Tool input exceeds the maximum nesting depth");
    }
    for (const [key, child] of Object.entries(current)) {
      if (isForbiddenKey(key)) {
        throw new Error(`Tool input contains a forbidden key: ${key}`);
      }
      nodes += 1;
      if (nodes > MAX_INPUT_NODES) {
        throw new Error("Tool input exceeds the maximum size");
      }
      stack.push({ value: child, depth: item.depth + 1 });
    }
  }
}

/**
 * Single-flight token exchange.
 *
 * Concurrent callers share one in-flight exchange, so a burst of 401 responses
 * cannot stampede the OAuth endpoint or race two rotated tokens against each
 * other. A failed exchange clears the slot so a later attempt can retry.
 */
export class TokenRefresher {
  private pending: Promise<string> | null = null;
  private readonly exchange: () => Promise<string>;

  constructor(exchange: () => Promise<string>) {
    this.exchange = exchange;
  }

  /** True while an exchange is in flight. */
  get inFlight(): boolean {
    return this.pending !== null;
  }

  /** Returns the in-flight exchange, or starts exactly one new exchange. */
  refresh(): Promise<string> {
    const pending = this.pending;
    if (pending !== null) {
      return pending;
    }
    const started = (async (): Promise<string> => {
      try {
        return await this.exchange();
      } finally {
        this.pending = null;
      }
    })();
    this.pending = started;
    return started;
  }
}
