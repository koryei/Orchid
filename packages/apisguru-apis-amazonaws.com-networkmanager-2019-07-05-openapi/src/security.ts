/**
 * Hostile-input hardening for the Network Manager SDK and MCP server.
 *
 * Every helper here treats its input as attacker controlled: path and query
 * values are screened for traversal and encoded-slash smuggling, header names
 * and values are screened for CRLF injection and origin override, JSON payloads
 * are rebuilt without prototype-polluting keys and bounded in depth and size,
 * and error strings are scrubbed of credential material.
 */

/** Maximum number of characters accepted in one path, query or header value. */
export const MAX_VALUE_LENGTH = 8_192;

/** Maximum nesting depth accepted for a JSON payload. */
export const MAX_JSON_DEPTH = 64;

/** Maximum number of values accepted in one JSON payload. */
export const MAX_JSON_NODES = 200_000;

/** Number of percent-decoding rounds inspected when looking for smuggled input. */
const DECODE_ROUNDS = 3;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "expect",
  "te",
  "trailer",
  "proxy-authorization",
  "proxy-connection",
]);
const POLLUTING_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Raised when caller-supplied input fails a hostile-input guard. */
export class InvalidInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInputError";
  }
}

/** Raised when a JSON payload exceeds the depth or size budget. */
export class PayloadLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadLimitError";
  }
}

/** True when `key` is a prototype-polluting property name. */
export function isPollutingKey(key: string): boolean {
  return POLLUTING_KEYS.has(key);
}

function decodeRounds(value: string): string[] {
  const rounds: string[] = [value];
  let current = value;
  for (let i = 0; i < DECODE_ROUNDS; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    rounds.push(next);
    current = next;
  }
  return rounds;
}

/**
 * True when `value` is safe to substitute into a path template.
 *
 * Rejects control characters, backslashes and any `..`/`.` segment that appears
 * in the raw value or after up to three rounds of percent-decoding, which
 * covers `../`, `%2e%2e`, `%252e%252e` and encoded-slash forms such as
 * `..%2F..`.
 */
export function isSafePathValue(value: string): boolean {
  if (value.length === 0 || value.length > MAX_VALUE_LENGTH) {
    return false;
  }
  for (const candidate of decodeRounds(value)) {
    if (CONTROL_CHARS.test(candidate) || candidate.includes("\\")) {
      return false;
    }
    for (const segment of candidate.split("/")) {
      if (segment === ".." || segment === ".") {
        return false;
      }
    }
  }
  return true;
}

/** Throws {@link InvalidInputError} unless {@link isSafePathValue} holds. */
export function assertSafePathValue(name: string, value: string | number): void {
  const raw = String(value);
  if (!isSafePathValue(raw)) {
    throw new InvalidInputError(
      `Path parameter "${name}" is empty, too long, or contains traversal, encoded separators or control characters`
    );
  }
}

/** Throws {@link InvalidInputError} when `key` would pollute a prototype. */
export function assertSafeKey(key: string, where: string): void {
  if (isPollutingKey(key)) {
    throw new InvalidInputError(`Forbidden property name "${key}" in ${where}`);
  }
}

/**
 * Throws {@link InvalidInputError} when a header cannot be sent safely.
 *
 * Names must be RFC 7230 tokens, hop-by-hop and origin-defining headers are
 * refused, and values may not contain CR, LF or NUL.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new InvalidInputError(`Invalid header name "${name.slice(0, 64)}"`);
  }
  const lower = name.toLowerCase();
  if (FORBIDDEN_HEADERS.has(lower)) {
    throw new InvalidInputError(`Forbidden header "${lower}"`);
  }
  if (value.length > MAX_VALUE_LENGTH) {
    throw new InvalidInputError(`Header "${lower}" exceeds ${MAX_VALUE_LENGTH} characters`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new InvalidInputError(`Header "${lower}" contains a line break or NUL byte`);
  }
}

/** Returns a validated shallow copy of `headers`. */
export function safeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

interface SanitizeOptions {
  maxDepth?: number;
  maxNodes?: number;
}

interface Frame {
  readonly src: Record<string, unknown> | unknown[];
  readonly dst: Record<string, unknown> | unknown[];
  readonly depth: number;
}

/**
 * Rebuilds a parsed JSON value without `__proto__`, `constructor` or
 * `prototype` keys, rejecting payloads deeper than `maxDepth` or larger than
 * `maxNodes`.
 *
 * The walk is iterative so a hostile deeply nested document can never exhaust
 * the call stack.
 */
export function sanitizeJson(input: unknown, options: SanitizeOptions = {}): unknown {
  const maxDepth = options.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = options.maxNodes ?? MAX_JSON_NODES;
  if (input === null || typeof input !== "object") {
    return input;
  }
  const root: Record<string, unknown> | unknown[] = Array.isArray(input) ? [] : {};
  const stack: Frame[] = [{ src: input as Record<string, unknown>, dst: root, depth: 0 }];
  let nodes = 1;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    if (frame.depth >= maxDepth) {
      throw new PayloadLimitError(`JSON payload exceeds the maximum depth of ${maxDepth}`);
    }
    if (Array.isArray(frame.src)) {
      const out = frame.dst as unknown[];
      for (const item of frame.src) {
        nodes += 1;
        if (nodes > maxNodes) {
          throw new PayloadLimitError(`JSON payload exceeds the maximum of ${maxNodes} values`);
        }
        if (item === null || typeof item !== "object") {
          out.push(item);
          continue;
        }
        const child: Record<string, unknown> | unknown[] = Array.isArray(item) ? [] : {};
        out.push(child);
        stack.push({
          src: item as Record<string, unknown>,
          dst: child,
          depth: frame.depth + 1,
        });
      }
      continue;
    }
    const out = frame.dst as Record<string, unknown>;
    for (const key of Object.keys(frame.src)) {
      if (POLLUTING_KEYS.has(key)) {
        continue;
      }
      nodes += 1;
      if (nodes > maxNodes) {
        throw new PayloadLimitError(`JSON payload exceeds the maximum of ${maxNodes} values`);
      }
      const item = frame.src[key];
      if (item === null || typeof item !== "object") {
        out[key] = item;
        continue;
      }
      const child: Record<string, unknown> | unknown[] = Array.isArray(item) ? [] : {};
      out[key] = child;
      stack.push({
        src: item as Record<string, unknown>,
        dst: child,
        depth: frame.depth + 1,
      });
    }
  }
  return root;
}

/** True when `input` stays within the depth and size budget of {@link sanitizeJson}. */
export function isWithinJsonLimits(input: unknown, options: SanitizeOptions = {}): boolean {
  try {
    sanitizeJson(input, options);
    return true;
  } catch {
    return false;
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(Bearer)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]"],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{12,20}\b/g, "[REDACTED_AWS_ACCESS_KEY]"],
  [
    /((?:x-amz-security-token|authorization|session_?token|secret_?access_?key|password)["']?\s*[:=]\s*["']?)([^"',\s}&]{4,})/gi,
    "$1[REDACTED]",
  ],
];

/**
 * Removes credential material from a string before it reaches a message or a
 * log line: bearer tokens, AWS access key IDs and `key=value` secrets.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Single-flight cache for a short-lived credential.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never stampede the identity provider or race two refreshes against each
 * other. A failed refresh clears the in-flight slot so the next caller retries,
 * and {@link invalidate} forces a refresh after a rejection.
 */
export class SingleFlightTokenCache {
  private readonly refreshToken: () => Promise<string>;
  private current: string | null = null;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(refreshToken: () => Promise<string>) {
    this.refreshToken = refreshToken;
  }

  /** Number of refreshes actually performed. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Returns the cached token, joining any in-flight refresh. */
  get(): Promise<string> {
    if (this.current !== null) {
      return Promise.resolve(this.current);
    }
    if (this.inflight === null) {
      this.refreshes += 1;
      const pending = this.refreshToken().then(
        (token) => {
          this.current = token;
          this.inflight = null;
          return token;
        },
        (error: unknown) => {
          this.inflight = null;
          throw error;
        }
      );
      this.inflight = pending;
    }
    return this.inflight;
  }

  /** Drops the cached token so the next {@link get} refreshes it. */
  invalidate(): void {
    this.current = null;
  }
}
