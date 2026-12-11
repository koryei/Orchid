/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every check here is linear in the size of its input: fixed character scans
 * and explicit loops only, never backtracking regular expressions, so hostile
 * payloads cannot trigger catastrophic matching.
 */

/** Longest accepted single path or query parameter. */
export const MAX_PARAM_LENGTH = 512;

/** Deepest accepted JSON nesting. */
export const MAX_JSON_DEPTH = 32;

/** Largest accepted JSON node count. */
export const MAX_JSON_NODES = 10_000;

/** Largest accepted response body, in characters. */
export const MAX_RESPONSE_CHARS = 8_388_608;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const ENCODED_TRAVERSAL: readonly string[] = ["%2e", "%2f", "%5c", "%00"];

/** True when the text carries a C0/C7 control character (CR, LF, NUL ...). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Rejects traversal, encoded separators and control characters in one path or
 * query parameter.
 */
export function assertSafeParam(name: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Parameter too long: ${name}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid control character in parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("%")) {
    throw new Error(`Invalid path separator or encoding in parameter: ${name}`);
  }
  if (value.includes("..") || value === ".") {
    throw new Error(`Invalid path traversal sequence in parameter: ${name}`);
  }
  return value;
}

/** Rejects traversal segments (plain or percent-encoded) in a request path. */
export function assertSafePath(path: string): string {
  if (hasControlChars(path)) {
    throw new Error("Invalid control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Invalid path separator in request path");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Invalid path traversal segment in request path");
    }
    const lowered = segment.toLowerCase();
    for (const encoded of ENCODED_TRAVERSAL) {
      if (lowered.includes(encoded)) {
        throw new Error("Invalid encoded path traversal segment in request path");
      }
    }
  }
  return path;
}

/** Rejects CRLF and control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (hasControlChars(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Rejects anything but RFC 7230 token characters in a header name. */
export function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128) {
    throw new Error("Invalid header name");
  }
  for (const char of name) {
    const code = char.charCodeAt(0);
    const alpha = (code >= 97 && code <= 122) || (code >= 65 && code <= 90);
    const digit = code >= 48 && code <= 57;
    const symbol = "!#$%&'*+-.^_`|~".includes(char);
    if (!alpha && !digit && !symbol) {
      throw new Error("Invalid header name");
    }
  }
  return name;
}

/**
 * Walks a JSON value and rejects prototype-pollution keys, excessive nesting
 * and excessive node counts before the value is ever serialized or trusted.
 */
export function assertSafeJsonValue(value: unknown): void {
  walkJson(value, 0, { nodes: 0 });
}

interface WalkBudget {
  nodes: number;
}

function walkJson(value: unknown, depth: number, budget: WalkBudget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("JSON payload exceeds the maximum node count");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkJson(item, depth + 1, budget);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe JSON key rejected: ${key}`);
    }
    walkJson(record[key], depth + 1, budget);
  }
}

/** Removes every known secret value from a message before it is surfaced. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
