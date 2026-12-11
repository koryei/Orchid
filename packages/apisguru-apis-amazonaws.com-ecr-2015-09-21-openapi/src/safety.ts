/**
 * Input-hardening helpers shared by the SDK transport and the MCP server.
 *
 * Everything here is defensive: hostile input is either rejected with a plain
 * `Error` or neutralised, and secrets are removed before text reaches a log or
 * an error message.
 */

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADER_NAMES = new Set([
  "host",
  ":authority",
  "connection",
  "content-length",
  "transfer-encoding",
  "upgrade",
]);
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHAR_RE = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/** Maximum nesting depth accepted for any JSON payload. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of JSON nodes accepted for any JSON payload. */
export const MAX_INPUT_NODES = 100_000;

/**
 * Rejects header names or values that could smuggle a second header or
 * override the request origin.
 *
 * @throws Error when the name is invalid/forbidden or the value has controls.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_RE.test(name) || FORBIDDEN_HEADER_NAMES.has(name.toLowerCase())) {
    throw new Error(`Refusing to send unsafe header name: ${JSON.stringify(name)}`);
  }
  if (CONTROL_CHAR_RE.test(value) || value.includes("\r") || value.includes("\n")) {
    throw new Error(`Refusing to send header ${name} with control characters`);
  }
}

/** Copies headers after validating each one, dropping prototype keys. */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined) {
    return out;
  }
  for (const [name, value] of Object.entries(headers)) {
    if (FORBIDDEN_KEYS.has(name)) {
      continue;
    }
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Deep-copies a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys, so a parsed payload can never reach an object merger as a
 * prototype-pollution gadget.
 *
 * @throws Error when the value nests deeper than {@link MAX_INPUT_DEPTH}.
 */
export function stripUnsafeKeys<T>(value: T, depth = 0): T {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error(`Payload exceeds the maximum nesting depth of ${MAX_INPUT_DEPTH}`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafeKeys(entry, depth + 1)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = stripUnsafeKeys(entry, depth + 1);
    }
    return out as unknown as T;
  }
  return value;
}

/**
 * Iteratively verifies that `value` is shallow and small enough to hand to a
 * parser, so deeply nested or huge payloads cannot exhaust the stack or CPU.
 *
 * @throws Error when the depth or node budget is exceeded.
 */
export function assertSafeInput(
  value: unknown,
  maxDepth = MAX_INPUT_DEPTH,
  maxNodes = MAX_INPUT_NODES
): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error(`Input exceeds the maximum of ${maxNodes} JSON nodes`);
    }
    if (item.depth > maxDepth) {
      throw new Error(`Input exceeds the maximum nesting depth of ${maxDepth}`);
    }
    const node = item.node;
    if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: item.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const entry of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: entry, depth: item.depth + 1 });
      }
    }
  }
}

/**
 * Masks bearer tokens and key/value secrets in free-form text before it is put
 * into an error message or a log line.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer\s+)[^\s"',]+/gi, "$1[REDACTED]")
    .replace(
      /((?:authorizationToken|password|secret|token)["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
      "$1[REDACTED]"
    );
}
