/**
 * Input-hardening helpers shared by the SDK client and the MCP server.
 *
 * Every traversal is iterative (never recursive) so hostile payloads cannot
 * exhaust the call stack, every limit is explicit, and no helper ever puts a
 * secret value into an error message.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path or header parameter value. */
export const MAX_PARAM_LENGTH = 1024;

/** Longest accepted string inside a JSON request body. */
export const MAX_STRING_LENGTH = 4096;

/** Deepest accepted JSON nesting. */
export const MAX_JSON_DEPTH = 24;

/** Largest accepted number of JSON values in one request body. */
export const MAX_JSON_NODES = 5000;

/**
 * Reject header names that are not RFC 7230 tokens.
 *
 * @param name - candidate header name
 * @returns the validated name
 */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Reject header values containing CR, LF, NUL or any other control character.
 *
 * @param value - candidate header value
 * @returns the validated value
 */
export function assertHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Fully decode a value (up to three rounds) so `%2e%2e` and `..%2f` cannot hide
 * a traversal segment from the checks below.
 *
 * @param value - raw parameter value
 * @returns the decoded value, or the original when decoding is impossible
 */
export function decodeDeep(value: string): string {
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

/**
 * Reject path parameters that could escape their URL segment.
 *
 * Path separators are still allowed (they are percent-encoded later), but a
 * `.`/`..` segment, a backslash or a control character is refused, including
 * when it is hidden behind percent-encoding.
 *
 * @param name - parameter name used in the error message
 * @param value - raw parameter value
 * @returns the validated value
 */
export function assertPathValue(name: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter "${name}" is too long`);
  }
  for (const candidate of [value, decodeDeep(value)]) {
    if (CONTROL_CHARS.test(candidate)) {
      throw new Error(`Invalid control character in path parameter "${name}"`);
    }
    if (candidate.includes("\\")) {
      throw new Error(`Path separator blocked in path parameter "${name}"`);
    }
    for (const segment of candidate.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error(`Path traversal blocked in path parameter "${name}"`);
      }
    }
  }
  return value;
}

/**
 * Reject query values that could inject extra parameters or lines.
 *
 * @param name - parameter name used in the error message
 * @param value - stringified parameter value
 * @returns the validated value
 */
export function assertQueryValue(name: string, value: string): string {
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Query parameter "${name}" is too long`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in query parameter "${name}"`);
  }
  return value;
}

/**
 * Parse and validate a base URL: only http(s) and never with embedded
 * credentials (which would let `https://trusted@evil.test` pass an origin check).
 *
 * @param raw - configured base URL
 * @returns the parsed URL
 */
export function parseBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Validate a JSON value iteratively, returning a reason when unsafe.
 *
 * Rejects non-plain objects (so a `Date`, `Map` or class instance cannot slip
 * through), prototype keys, and payloads beyond the depth, node, key or string
 * limits. Never recurses, so deep nesting cannot overflow the stack.
 *
 * @param value - candidate JSON value
 * @param root - when true the value itself must be a JSON object
 * @returns null when safe, otherwise a short reason
 */
export function jsonValueError(value: unknown, root = false): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      return "exceeds the maximum node count";
    }
    if (item.depth > MAX_JSON_DEPTH) {
      return "exceeds the maximum nesting depth";
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        return "contains an oversized string";
      }
      continue;
    }
    if (current === null || typeof current === "boolean") {
      continue;
    }
    if (typeof current === "number") {
      if (!Number.isFinite(current)) {
        return "contains a non-finite number";
      }
      continue;
    }
    if (typeof current !== "object") {
      return "must contain only JSON values";
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    if (!isPlainObject(current)) {
      return "must contain only plain objects";
    }
    for (const key of Object.keys(current)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return "contains a forbidden key";
      }
      if (key.length > MAX_PARAM_LENGTH) {
        return "contains an oversized key";
      }
      stack.push({ value: (current as Record<string, unknown>)[key], depth: item.depth + 1 });
    }
  }
  if (root && (typeof value !== "object" || value === null || Array.isArray(value))) {
    return "must be a JSON object";
  }
  return null;
}

/**
 * Throw unless the value is a safe JSON request body.
 *
 * @param value - candidate JSON value
 * @param label - prefix used in error messages
 */
export function assertSafeJson(value: unknown, label: string): void {
  const reason = jsonValueError(value, true);
  if (reason !== null) {
    throw new Error(`${label} ${reason}`);
  }
}

/**
 * Replace every known secret in a message with a placeholder.
 *
 * @param text - message that may embed a credential
 * @param secrets - values that must never be surfaced
 * @returns the redacted message
 */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
