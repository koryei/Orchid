/**
 * Hardening helpers shared by the SDK client, the MCP guard and the tests.
 *
 * Every helper is pure and fails closed: hostile input is either neutralised
 * or rejected with an error that never echoes a secret.
 */

/** Longest string member value accepted in a request payload. */
export const MAX_STRING_LENGTH = 8192;
/** Deepest object/array nesting accepted in a request payload. */
export const MAX_DEPTH = 12;
/** Most keys/elements accepted in a single object/array. */
export const MAX_ENTRIES = 2048;
/** Longest path or query value accepted by the transport. */
export const MAX_URL_VALUE_LENGTH = 2048;

const PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const TRAVERSAL_SEQUENCE = /\.\.[/\\]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c)/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const REGION = /^[a-z0-9-]+$/;

/** Returns true when `value` carries a literal or encoded traversal sequence. */
export function hasTraversal(value: string): boolean {
  return TRAVERSAL_SEQUENCE.test(value) || ENCODED_TRAVERSAL.test(value);
}

/**
 * Sanitises one path or query value, rejecting traversal sequences, CRLF/NUL
 * injection and oversized values.
 *
 * @throws Error naming only the offending parameter, never its value.
 */
export function sanitizePathValue(name: string, value: string): string {
  if (value.length > MAX_URL_VALUE_LENGTH) {
    throw new Error(`Rejected oversized value for "${name}"`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Rejected control characters in "${name}"`);
  }
  if (hasTraversal(value)) {
    throw new Error(`Rejected path traversal in "${name}"`);
  }
  return value;
}

/**
 * Validates a region name so it can never inject a host, port or path into the
 * service endpoint.
 *
 * @throws Error when the region is not a plain lowercase AWS region label.
 */
export function assertSafeRegion(region: string | undefined): void {
  if (region === undefined) {
    return;
  }
  if (region.length > 64 || !REGION.test(region)) {
    throw new Error("Rejected invalid region");
  }
}

/**
 * Validates a caller supplied base URL: only HTTP(S), no embedded credentials.
 *
 * @throws Error when the URL would redirect traffic or smuggle a userinfo.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Rejected non-HTTP base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Rejected credentials embedded in base URL");
  }
  return url;
}

/**
 * Sanitises a header value: CR, LF, NUL and every other control character are
 * refused, which makes request smuggling and response splitting impossible.
 *
 * @throws Error when the name is malformed or the value is not printable.
 */
export function sanitizeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Rejected invalid header name "${name.slice(0, 32)}"`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Rejected control characters in header "${name}"`);
  }
  return value;
}

/** Copies `headers` through {@link sanitizeHeader}. */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    out[name] = sanitizeHeader(name, value);
  }
  return out;
}

function isPlainObject(value: object): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Walks `value` once and reports the first size/depth violation, or `null`
 * when the payload is within {@link MAX_DEPTH}, {@link MAX_ENTRIES} and
 * {@link MAX_STRING_LENGTH}. Iterative (explicit stack) so deeply nested input
 * cannot overflow the call stack, and cycle aware.
 */
export function checkBounds(value: unknown): string | null {
  const stack: unknown[] = [value];
  const depths: number[] = [0];
  const seen = new WeakSet<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    const depth = depths.pop() ?? 0;
    if (depth > MAX_DEPTH) {
      return `payload nested deeper than ${MAX_DEPTH} levels`;
    }
    nodes += 1;
    if (nodes > MAX_ENTRIES * 8) {
      return "payload contains too many values";
    }
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        return "payload contains an oversized string";
      }
      continue;
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_ENTRIES) {
        return "payload contains an oversized array";
      }
      for (const item of current) {
        stack.push(item);
        depths.push(depth + 1);
      }
      continue;
    }
    if (typeof current === "object" && current !== null) {
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      const entries = Object.entries(current);
      if (entries.length > MAX_ENTRIES) {
        return "payload object has too many keys";
      }
      for (const [key, item] of entries) {
        if (key.length > 256) {
          return "payload contains an oversized key";
        }
        stack.push(item);
        depths.push(depth + 1);
      }
    }
  }
  return null;
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error(`Rejected payload nested deeper than ${MAX_DEPTH} levels`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Rejected oversized string in payload");
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ENTRIES) {
      throw new Error(`Rejected payload array longer than ${MAX_ENTRIES} items`);
    }
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    if (!isPlainObject(value)) {
      return value;
    }
    const entries = Object.entries(value);
    if (entries.length > MAX_ENTRIES) {
      throw new Error(`Rejected payload object with more than ${MAX_ENTRIES} keys`);
    }
    const out: Record<string, unknown> = {};
    for (const [key, item] of entries) {
      if (PROTO_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeValue(item, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Returns a deep copy of `input` with `__proto__`, `constructor` and
 * `prototype` keys dropped at every level, plus size/depth limits enforced.
 *
 * @throws Error when the payload exceeds {@link MAX_DEPTH}, {@link MAX_ENTRIES}
 * or {@link MAX_STRING_LENGTH}.
 */
export function sanitizePayload<T>(input: T): T {
  const reason = checkBounds(input);
  if (reason !== null) {
    throw new Error(`Rejected payload: ${reason}`);
  }
  return sanitizeValue(input, 0) as T;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\b(?:aws_secret_access_key|secretaccesskey|sessiontoken|securitytoken|x-amz-security-token)\b["']?\s*[:=]\s*["']?[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b[A-Za-z0-9/+=]{40}\b/g,
];

/**
 * Removes credential-looking material from a diagnostic string so error
 * messages and logs can never leak an auth token.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  return out;
}

/** Single-flight credential holder returned by {@link createTokenRefresher}. */
export interface TokenRefresher {
  /** The cached token, if one has been obtained. */
  current(): string | undefined;
  /** Drops the cached token so the next call refreshes. */
  invalidate(): void;
  /** Returns the cached token or performs exactly one shared refresh. */
  refresh(): Promise<string>;
}

/**
 * Builds a single-flight token refresher: concurrent callers share one
 * in-flight refresh, so a token race can never issue parallel refreshes or
 * hand out a half-written token. Failures are rethrown with the credential
 * material redacted and clear the in-flight slot so a later call can retry.
 */
export function createTokenRefresher(load: () => Promise<string>): TokenRefresher {
  let token: string | undefined;
  let inFlight: Promise<string> | null = null;
  return {
    current: (): string | undefined => token,
    invalidate: (): void => {
      token = undefined;
    },
    refresh: (): Promise<string> => {
      if (token !== undefined) {
        return Promise.resolve(token);
      }
      if (inFlight !== null) {
        return inFlight;
      }
      inFlight = load().then(
        (value) => {
          token = value;
          inFlight = null;
          return value;
        },
        (error: unknown) => {
          inFlight = null;
          const message = error instanceof Error ? error.message : "token refresh failed";
          throw new Error(redactSecrets(message));
        }
      );
      return inFlight;
    },
  };
}
