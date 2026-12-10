/**
 * Dependency-free hardening primitives shared by the SDK transport and the
 * semantic MCP server of the Azure Peering API.
 *
 * Every helper is pure, allocation-bounded and free of runtime npm
 * dependencies so it can be bundled into the zero-dependency SDK client.
 */

/** Maximum accepted length of a single OpenAPI path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 32;
/** Maximum number of nodes inspected inside a JSON payload. */
export const MAX_JSON_NODES = 50_000;
/** Maximum serialized request body size in characters. */
export const MAX_REQUEST_BODY_BYTES = 1_048_576;
/** Maximum accepted response body size in characters. */
export const MAX_RESPONSE_BODY_BYTES = 8_388_608;
/** Default maximum nesting depth of an MCP tool input. */
export const MAX_TOOL_INPUT_DEPTH = 16;
/** Default maximum number of nodes inside an MCP tool input. */
export const MAX_TOOL_INPUT_NODES = 5_000;
/** Default maximum aggregated text length of an MCP tool input. */
export const MAX_TOOL_INPUT_TEXT = 65_536;

const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const ORIGIN_OVERRIDE = /\/\/|\\/;

/** Whether `key` is a JavaScript prototype-manipulating property name. */
export function isUnsafeKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Throw when `key` could rewrite an object prototype. */
export function assertSafeKey(key: string): void {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error("Prototype pollution key rejected");
  }
}

/**
 * Decode a value repeatedly (up to four rounds) so double-encoded payloads
 * such as `%252e%252e` are inspected in their final form.
 */
export function normalizeForInspection(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    let next = current;
    try {
      next = decodeURIComponent(current);
    } catch {
      next = current.replace(/%25/gi, "%");
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validate a single OpenAPI path parameter and return its URL-encoded form.
 *
 * Rejects empty values, oversized values, control characters, path separators
 * and any dot-segment (including `%2e%2e` and double-encoded variants).
 */
export function assertSafePathParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control characters rejected in path parameter: ${key}`);
  }
  const inspected = normalizeForInspection(value);
  if (CONTROL_CHARS.test(inspected)) {
    throw new Error(`Control characters rejected in path parameter: ${key}`);
  }
  if (inspected.split(/[\\/]+/).some((segment) => segment === "." || segment === "..")) {
    throw new Error("Path traversal segment rejected");
  }
  if (/[\\/]/.test(inspected)) {
    throw new Error(`Path separators rejected in path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

/** Throw when a header name is not an RFC 7230 token. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name rejected");
  }
}

/** Throw when a header value contains CRLF or any other control character. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in header value: ${name}`);
  }
  return value;
}

/**
 * Pin a request URL to the configured base origin.
 *
 * Blocks protocol downgrades, embedded credentials (`https://host@evil`),
 * backslash-rewritten authorities and nested absolute URLs smuggled into the
 * request path before any request is issued.
 */
export function assertSameOrigin(base: string, candidate: URL): void {
  if (base.includes("\\") || CONTROL_CHARS.test(base)) {
    throw new Error("Malformed base URL rejected");
  }
  const baseUrl = new URL(base);
  if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
  }
  if (candidate.protocol !== "https:" && candidate.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${candidate.protocol}`);
  }
  if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
    throw new Error("Credentials in base URL rejected");
  }
  if (
    candidate.href.includes("\\") ||
    CONTROL_CHARS.test(candidate.href) ||
    ORIGIN_OVERRIDE.test(candidate.pathname) ||
    ORIGIN_OVERRIDE.test(normalizeForInspection(candidate.pathname))
  ) {
    throw new Error("URL origin override rejected (SSRF blocked)");
  }
  if (candidate.origin !== baseUrl.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/**
 * Copy `value` into a prototype-free JSON tree, rejecting unsafe keys, cycles,
 * non-finite numbers and payloads deeper than {@link MAX_JSON_DEPTH}.
 */
export function toSafeJson(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Request body exceeds the nesting budget");
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new Error("Non-finite number rejected in request body");
    }
    if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
      throw new Error("Unsupported request body value");
    }
    return value;
  }
  if (seen.has(value)) {
    throw new Error("Circular reference rejected in request body");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => toSafeJson(item, depth + 1, seen));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    assertSafeKey(key);
    out[key] = toSafeJson(entry, depth + 1, seen);
  }
  return out;
}

/** Serialize a request body after sanitizing it, enforcing the size budget. */
export function serializeRequestBody(body: unknown): string {
  const text = JSON.stringify(toSafeJson(body));
  if (text.length > MAX_REQUEST_BODY_BYTES) {
    throw new Error("Request body too large");
  }
  return text;
}

/** Bounded, iterative inspection of an already-parsed JSON payload. */
export function inspectParsedPayload(value: unknown): void {
  const seen: WeakSet<object> = new WeakSet();
  let nodes = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("JSON payload exceeds the node budget");
    }
    if (entry.depth > MAX_JSON_DEPTH) {
      throw new Error("JSON payload exceeds the nesting budget");
    }
    const current = entry.value;
    if (Array.isArray(current)) {
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      for (const child of Object.values(current)) {
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Budget applied when validating untrusted MCP tool input. */
export interface InputBudget {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxTextLength?: number;
}

/** Bounded, cycle-safe inspection of untrusted MCP tool input. */
export function assertBoundedInput(value: unknown, budget: InputBudget = {}): void {
  const maxDepth = budget.maxDepth ?? MAX_TOOL_INPUT_DEPTH;
  const maxNodes = budget.maxNodes ?? MAX_TOOL_INPUT_NODES;
  const maxText = budget.maxTextLength ?? MAX_TOOL_INPUT_TEXT;
  const seen: WeakSet<object> = new WeakSet();
  let nodes = 0;
  let text = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Input exceeds the node budget");
    }
    if (entry.depth > maxDepth) {
      throw new Error("Input exceeds the nesting budget");
    }
    const current = entry.value;
    if (typeof current === "string") {
      text += current.length;
      if (text > maxText) {
        throw new Error("Input exceeds the size budget");
      }
      continue;
    }
    if (Array.isArray(current)) {
      if (seen.has(current)) {
        throw new Error("Circular input rejected");
      }
      seen.add(current);
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (current !== null && typeof current === "object") {
      if (seen.has(current)) {
        throw new Error("Circular input rejected");
      }
      seen.add(current);
      for (const [key, child] of Object.entries(current)) {
        assertSafeKey(key);
        text += key.length;
        if (text > maxText) {
          throw new Error("Input exceeds the size budget");
        }
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Remove every occurrence of a secret from a message before it is surfaced. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[REDACTED]");
}
