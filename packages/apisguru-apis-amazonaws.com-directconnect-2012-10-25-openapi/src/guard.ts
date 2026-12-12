/**
 * Defensive input handling shared by the SDK client and the MCP server.
 *
 * Every untrusted value that can reach the transport (request path, header
 * names and values, JSON payloads) or the Zod schemas passes through one of
 * these guards. They are deliberately allocation-light so the SDK stays tiny.
 */

/** Maximum nesting accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 64;
/** Maximum nesting accepted by an MCP tool input. */
export const MAX_MCP_INPUT_DEPTH = 32;
/** Maximum number of values accepted by an MCP tool input. */
export const MAX_MCP_INPUT_NODES = 20_000;
/** Maximum length of a single string accepted by an MCP tool input. */
export const MAX_MCP_STRING_LENGTH = 100_000;
/** Maximum length of a request path. */
export const MAX_PATH_LENGTH = 4_096;

/** Keys that can rewrite an object's prototype chain. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Headers a caller may never override: they decide the destination host. */
const RESERVED_HEADERS = new Set([
  "host",
  "content-length",
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-original-url",
  "x-rewrite-url",
]);

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\r\n\0]/;
const UNSAFE_SEGMENT = /(?:^|[\\/])\.\.(?:[\\/]|$)|%(?:2e|2f|5c)/i;

/**
 * Validates one outgoing header.
 *
 * Rejects malformed names, headers that would retarget the request, and
 * values carrying CRLF or NUL (response-splitting / header injection).
 *
 * @throws Error when the header is unsafe to send.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`invalid name in header ${name}`);
  }
  if (RESERVED_HEADERS.has(name.toLowerCase())) {
    throw new Error(`reserved header ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`CRLF or NUL in header value ${name}`);
  }
}

/**
 * Validates a request path before it is resolved against the base origin.
 *
 * Rejects traversal segments (`..`, `%2e%2e`, encoded slashes), backslash
 * smuggling, userinfo tricks and control characters.
 *
 * @throws Error when the path is unsafe.
 */
export function assertSafePath(path: string): void {
  if (path.length > MAX_PATH_LENGTH) {
    throw new Error("oversized path");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("control characters in path");
  }
  if (UNSAFE_SEGMENT.test(path)) {
    throw new Error("traversal segment in path");
  }
  if (path.includes("\\") || path.includes("@")) {
    throw new Error("foreign origin");
  }
}

function cloneSanitized(value: unknown, depth: number, maxDepth: number): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth >= maxDepth) {
    throw new Error(`payload nested deeper than ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneSanitized(item, depth + 1, maxDepth));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (!DANGEROUS_KEYS.has(key)) {
      out[key] = cloneSanitized(item, depth + 1, maxDepth);
    }
  }
  return out;
}

/**
 * Returns a deep copy of `input` with prototype-rewriting keys removed.
 *
 * `__proto__`, `constructor` and `prototype` are dropped at every level so a
 * hostile JSON body can never pollute `Object.prototype` or reach the wire.
 *
 * @throws Error when the payload nests deeper than `maxDepth`.
 */
export function sanitizePayload<T>(input: T, maxDepth: number = MAX_PAYLOAD_DEPTH): T {
  return cloneSanitized(input, 0, maxDepth) as T;
}

/**
 * Bounds an MCP tool input before it reaches a Zod schema.
 *
 * Iterative (never recursive) so a deeply nested hostile object cannot blow the
 * stack, and so validation stays linear in the input size.
 *
 * @throws Error when the input is too deep, too large or carries huge strings.
 */
export function assertBoundedInput(input: unknown): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_MCP_INPUT_NODES) {
      throw new Error("MCP input too large");
    }
    if (entry.depth > MAX_MCP_INPUT_DEPTH) {
      throw new Error(`MCP input nested deeper than ${MAX_MCP_INPUT_DEPTH}`);
    }
    if (typeof entry.value === "string") {
      if (entry.value.length > MAX_MCP_STRING_LENGTH) {
        throw new Error("MCP input carries an oversized string");
      }
    } else if (entry.value !== null && typeof entry.value === "object") {
      for (const item of Object.values(entry.value)) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    }
  }
}

/** Placeholder written in place of a secret. */
export const REDACTED = "[REDACTED]";

/**
 * Removes every known secret from `text`.
 *
 * Short values are ignored so redaction never mangles ordinary words.
 */
export function redactSecrets(text: string, secrets: Array<string | undefined>): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/**
 * Returns `error` unchanged, or a redacted copy when its message leaks a
 * credential. Non-Error values are returned untouched.
 */
export function redactError(error: unknown, ...secrets: Array<string | undefined>): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message, secrets);
  return message === error.message ? error : new Error(message);
}
