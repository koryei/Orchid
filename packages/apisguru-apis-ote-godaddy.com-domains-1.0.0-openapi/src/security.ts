/**
 * Hardening primitives shared by the SDK client, the secure client facade and
 * the MCP tool guard.
 *
 * Every untrusted value (path parameter, header, query value, JSON body) is
 * validated here before it can reach the network, so header injection, path
 * traversal, prototype pollution, oversized payloads and secret leakage in
 * error messages are refused up-front.
 */

const MAX_DEPTH = 24;
const MAX_NODES = 20_000;
const MAX_TEXT = 1_000_000;
const MAX_KEY = 256;
const MAX_TOKEN = 8_192;
const MAX_PATH_PARAM = 2_048;
const MAX_MESSAGE = 300;

const CONTROL_CHARS = /[\r\n\0]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** True when an object key could be used to walk or pollute a prototype chain. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject values that could break out of a header or a URL component. */
export function assertSafeText(what: string, value: string): string {
  if (CONTROL_CHARS.test(value)) throw new Error(`Unsafe characters in ${what}`);
  return value;
}

/** Validate a header name/value pair (CRLF and separator injection). */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Unsafe header name");
  assertSafeText(`header ${name}`, value);
  return value;
}

/** Validate a credential before it is stored in a client. */
export function assertSafeToken(what: string, value: string): string {
  assertSafeText(what, value);
  if (value.length > MAX_TOKEN) throw new Error(`Oversized ${what}`);
  return value;
}

/**
 * Validate one path parameter.
 *
 * Rejects empty values, separators, dot-dot sequences and pre-encoded
 * traversal payloads (`%2e%2e`, `%2f`, `%5c`, `%00`) so a caller cannot escape
 * the declared path template, even after a downstream double decode.
 */
export function assertPathParam(name: string, value: string): string {
  if (value.length === 0) throw new Error(`Empty path parameter ${name}`);
  if (value.length > MAX_PATH_PARAM) throw new Error(`Oversized path parameter ${name}`);
  assertSafeText(`path parameter ${name}`, value);
  if (value.includes("..") || /[\\/]/.test(value) || ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Unsafe path parameter ${name}`);
  }
  return value;
}

/** Validate and percent-encode one path parameter. */
export function encodePathParam(name: string, value: string): string {
  return encodeURIComponent(assertPathParam(name, value));
}

/** Parse a base URL and refuse non-HTTP schemes and embedded credentials. */
export function assertSafeUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Credentials in URL are not allowed");
  }
  return url;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\bsso-key\s+[^\s:]+:[^\s]+/gi,
  /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /\b(?:api[-_ ]?key|api[-_ ]?secret|secret|token|password|authCode|authorization)\b"?\s*[:=]\s*"?[^\s",}]+/gi,
  /\b[A-Za-z0-9_-]{20,}\b/g,
];

/** Strip credentials from untrusted text before it reaches a log or an error. */
export function redact(value: string): string {
  let out = value;
  for (const pattern of SECRET_PATTERNS) out = out.replace(pattern, "[redacted]");
  return out.length > MAX_MESSAGE ? `${out.slice(0, MAX_MESSAGE)}[truncated]` : out;
}

/**
 * Deep-copy a JSON payload while enforcing depth, size and key safety.
 *
 * Objects carrying `__proto__`, `constructor` or `prototype` keys are refused
 * instead of being copied, so a hostile body can never reach
 * `Object.prototype`, and pathological nesting cannot exhaust the stack.
 */
export function sanitize<T>(value: T): T {
  let nodes = 0;
  const walk = (input: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_NODES) throw new Error("Payload exceeds the complexity limit");
    if (depth > MAX_DEPTH) throw new Error("Payload nesting is too deep");
    if (input === null || input === undefined) return input;
    const kind = typeof input;
    if (kind === "string") {
      const text = input as string;
      if (text.length > MAX_TEXT) throw new Error("Oversized string in payload");
      return text;
    }
    if (kind === "number" || kind === "boolean" || kind === "bigint") return input;
    if (kind !== "object") throw new Error(`Unsupported payload value of type ${kind}`);
    if (Array.isArray(input)) return input.map((item: unknown) => walk(item, depth + 1));
    const source = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isForbiddenKey(key)) throw new Error(`Forbidden object key ${key}`);
      if (key.length > MAX_KEY) throw new Error("Oversized object key");
      out[key] = walk(source[key], depth + 1);
    }
    return out;
  };
  return walk(value, 0) as T;
}

/** A resolved access token and the instant (ms since epoch) it expires. */
export interface TokenState {
  readonly token: string;
  readonly expiresAt: number;
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that observe an expired token share exactly one refresh
 * promise, so a burst of requests can never race multiple refreshes. A failing
 * refresh is reported without its original message, so the token can never be
 * echoed back to the caller.
 */
export class TokenCache {
  private state: TokenState | undefined;
  private inflight: Promise<TokenState> | undefined;

  constructor(
    private readonly refresh: () => Promise<TokenState>,
    private readonly skewMs = 30_000,
    private readonly clock: () => number = () => Date.now()
  ) {}

  async get(): Promise<string> {
    const current = this.state;
    if (current && current.expiresAt - this.skewMs > this.clock()) return current.token;
    if (!this.inflight) {
      this.inflight = this.refresh()
        .then((next) => {
          this.state = next;
          return next;
        })
        .catch((error: unknown) => {
          const kind = error instanceof Error ? error.name : "unknown";
          throw new Error(`token refresh failed (${kind})`);
        })
        .finally(() => {
          this.inflight = undefined;
        });
    }
    const resolved = await this.inflight;
    return resolved.token;
  }
}
