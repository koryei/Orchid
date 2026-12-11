/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every guard is pure and dependency free so it can be bundled into the
 * zero-dependency SDK without pulling in anything beyond the language itself.
 * The guards neutralise the classic injection families:
 *
 * - SSRF / origin override (`parseBaseUrl`)
 * - path traversal and encoded traversal (`checkPathParam`, `safePathParam`)
 * - prototype pollution (`assertSafeKey`, `assertSafeBody`)
 * - CRLF / header injection (`safeHeaderValue`)
 * - payload bombs and deep-nesting denial of service (`assertSafeBody`)
 * - credential leakage in messages (`redactSecret`, `TokenVault`)
 */

/** Error thrown when hostile input is refused. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Maximum length accepted for a single path parameter value. */
const MAX_PARAM_LENGTH = 1024;

/** Maximum length accepted for a header value. */
const MAX_HEADER_LENGTH = 4096;

/** Maximum nesting depth accepted for a JSON request body. */
const MAX_BODY_DEPTH = 16;

/** Maximum number of values accepted in a JSON request body. */
const MAX_BODY_NODES = 10_000;

/** Property names that must never reach a merge or an object literal. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters, including CR and LF, that enable header injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Percent-encoded traversal, separator or NUL sequences (double encoding). */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/**
 * Parse and validate a service base URL.
 *
 * Rejects non-HTTP(S) schemes, embedded credentials (the classic
 * `https://trusted.host@attacker.host` origin-override trick) and any query or
 * fragment that could smuggle extra parameters into every request.
 *
 * @param raw - Caller supplied base URL.
 * @returns The parsed URL.
 * @throws {SecurityError} When the URL could redirect traffic elsewhere.
 */
export function parseBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new SecurityError("Credentials in base URL are not allowed");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new SecurityError("Query or fragment in base URL is not allowed");
  }
  return url;
}

/**
 * Validate one path parameter without encoding it.
 *
 * Dots-only segments (`..`), encoded traversal (`%2e%2e`, `%2f`, `%5c`),
 * backslashes, NUL bytes and control characters are refused, so a path
 * parameter can never escape its segment or rewrite the request target.
 *
 * @param name - Parameter name, used in the error message.
 * @param value - Raw parameter value.
 * @returns The value unchanged when it is safe.
 * @throws {SecurityError} When the value could traverse the path.
 */
export function checkPathParam(name: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new SecurityError(`Empty path parameter: ${name}`);
  }
  if (text.length > MAX_PARAM_LENGTH) {
    throw new SecurityError(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new SecurityError(`Control character in path parameter: ${name}`);
  }
  if (text.includes("\\")) {
    throw new SecurityError(`Backslash in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(text)) {
    throw new SecurityError(`Encoded traversal sequence in path parameter: ${name}`);
  }
  for (const segment of text.split("/")) {
    if (segment === "." || segment === "..") {
      throw new SecurityError(`Path traversal in path parameter: ${name}`);
    }
  }
  return text;
}

/**
 * Validate and percent-encode one path parameter.
 *
 * @param name - Parameter name, used in the error message.
 * @param value - Raw parameter value.
 * @returns The value encoded with `encodeURIComponent`.
 * @throws {SecurityError} When the value could traverse the path.
 */
export function safePathParam(name: string, value: string | number): string {
  return encodeURIComponent(checkPathParam(name, value));
}

/**
 * Validate a header value against CRLF and length abuse.
 *
 * @param value - Raw header value.
 * @returns The value unchanged when it is safe.
 * @throws {SecurityError} When the value could split the header block.
 */
export function safeHeaderValue(value: string): string {
  if (value.length > MAX_HEADER_LENGTH) {
    throw new SecurityError("Header value too long");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject property names that can pollute an object prototype.
 *
 * @param key - Property name taken from query, body or tool input.
 * @throws {SecurityError} For `__proto__`, `constructor`, `prototype` or a
 * control character.
 */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Forbidden property name: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new SecurityError("Control character in property name");
  }
}

/**
 * Walk a JSON value and refuse prototype-polluting keys, cycles, excessive
 * nesting and payload bombs before anything is serialized or merged.
 *
 * @param body - Request body supplied by the caller.
 * @throws {SecurityError} When the body is hostile.
 */
export function assertSafeBody(body: unknown): void {
  if (body === undefined || body === null || typeof body !== "object") {
    return;
  }
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_BODY_DEPTH) {
      throw new SecurityError(`Request body nesting exceeds ${MAX_BODY_DEPTH} levels`);
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new SecurityError("Request body has too many values");
    }
    if (typeof value !== "object" || value === null) {
      return;
    }
    if (seen.has(value)) {
      throw new SecurityError("Request body contains a cycle");
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
    } else {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        assertSafeKey(key);
        walk(record[key], depth + 1);
      }
    }
    seen.delete(value);
  };
  walk(body, 1);
}

/**
 * Remove a credential from a message before it is logged or thrown.
 *
 * @param text - Message that may embed a token.
 * @param secret - Credential to strip, if any.
 * @returns The message with every occurrence of the secret replaced.
 */
export function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/**
 * Own-property read that never falls through to a polluted prototype.
 *
 * @param source - Object to read from.
 * @param key - Property name.
 * @returns The own value, or `undefined`.
 */
export function ownField(source: unknown, key: string): unknown {
  if (source === null || typeof source !== "object") {
    return undefined;
  }
  if (!Object.prototype.hasOwnProperty.call(source, key)) {
    return undefined;
  }
  return (source as Record<string, unknown>)[key];
}

/**
 * Credential holder that never serializes its secret.
 *
 * The token is kept in a private field, is only readable through
 * {@link TokenVault.get}, and every implicit string conversion (template
 * literal, `String(vault)`, `JSON.stringify(vault)`, `console.log(vault)`)
 * yields `[REDACTED]`, so a credential cannot leak into a log line, an error
 * message or a serialized payload by accident. `set` returns a new vault
 * instead of mutating the shared one, so concurrent refreshes cannot race.
 */
export class TokenVault {
  readonly #secret: string | undefined;

  constructor(secret?: string) {
    this.#secret = secret === undefined || secret.length === 0 ? undefined : secret;
  }

  /** The credential, for the one place that builds the auth header. */
  get(): string | undefined {
    return this.#secret;
  }

  /** A new vault holding the refreshed credential. */
  set(secret: string | undefined): TokenVault {
    return new TokenVault(secret);
  }

  /** Always redacted. */
  toString(): string {
    return "[REDACTED]";
  }

  /** Always redacted, so `JSON.stringify` cannot leak the secret. */
  toJSON(): string {
    return "[REDACTED]";
  }
}
