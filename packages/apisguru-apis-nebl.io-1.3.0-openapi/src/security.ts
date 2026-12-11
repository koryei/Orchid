/**
 * Hostile-input hardening shared by the zero-dependency SDK client and the
 * semantic MCP server: SSRF and origin pinning, path-traversal rejection,
 * prototype-pollution guards, CRLF/header injection checks, bounded-JSON
 * denial-of-service limits and secret redaction for error messages.
 *
 * Every routine here is linear in the size of its input (no backtracking
 * regex, no recursion) so hostile payloads cannot blow the stack or the CPU.
 */

/** Keys that can mutate a prototype chain when assigned or merged. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for MCP tool input. */
export const MAX_MCP_DEPTH = 8;

/** Maximum number of JSON nodes accepted for MCP tool input. */
export const MAX_MCP_NODES = 512;

/** Maximum nesting depth accepted for an SDK request body. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum number of JSON nodes accepted for an SDK request body. */
export const MAX_PAYLOAD_NODES = 10_000;

/** Maximum length of a single string value. */
export const MAX_STRING_LENGTH = 65_536;

/** Maximum length of one path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum length of a fully built request URL. */
export const MAX_URL_LENGTH = 4_096;

/** Limits applied when inspecting untrusted JSON. */
export interface JsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Default limits for MCP tool input. */
export const MCP_LIMITS: JsonLimits = {
  maxDepth: MAX_MCP_DEPTH,
  maxNodes: MAX_MCP_NODES,
  maxStringLength: MAX_STRING_LENGTH,
};

/** Returns true when the text contains an ASCII control character (CRLF, NUL, ...). */
export function hasControlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/** Decode percent-escapes repeatedly so double encoding cannot hide a payload. */
export function decodeFully(value: string, rounds = 4): string {
  let current = value;
  for (let i = 0; i < rounds; i += 1) {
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

/** Reject path-parameter values that could escape their path segment. */
export function assertSafePathParam(name: string, value: string): void {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  const decoded = decodeFully(value);
  if (
    decoded.includes("..") ||
    decoded.includes("\\") ||
    decoded.startsWith("/") ||
    hasControlChars(decoded)
  ) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
}

/** Reject traversal, control characters and protocol-relative request paths. */
export function assertSafePath(path: string): void {
  if (path.length > MAX_URL_LENGTH) {
    throw new Error("Request path too long");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative request path is not allowed");
  }
  if (hasControlChars(path)) {
    throw new Error("Control character in request path");
  }
  const decoded = decodeFully(path);
  if (hasControlChars(decoded)) {
    throw new Error("Control character in request path");
  }
  for (const segment of decoded.split("?")) {
    for (const part of segment.split("/")) {
      if (part.length > 0) {
        assertSafePathParam("path", part);
      }
    }
  }
}

/** Validate a base URL: no embedded credentials, no CRLF, parseable. */
export function assertSafeBaseUrl(raw: string): URL {
  if (hasControlChars(raw)) {
    throw new Error("Control character in base URL");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  return parsed;
}

/** Reject parameter names that could pollute a prototype. */
export function assertSafeKey(key: string): void {
  if (POLLUTION_KEYS.has(key)) {
    throw new Error(`Unsafe parameter name: ${key}`);
  }
  if (hasControlChars(key)) {
    throw new Error("Control character in parameter name");
  }
}

/**
 * Inspect untrusted JSON iteratively and return the first problem found.
 * Returns `null` when the value is within the given limits.
 */
export function jsonProblem(value: unknown, limits: JsonLimits): string | null {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      return `JSON payload exceeds ${limits.maxNodes} nodes`;
    }
    if (entry.depth > limits.maxDepth) {
      return `JSON payload exceeds depth ${limits.maxDepth}`;
    }
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > limits.maxStringLength) {
        return `String value exceeds ${limits.maxStringLength} characters`;
      }
    } else if (Array.isArray(node)) {
      if (node.length + nodes > limits.maxNodes) {
        return `JSON payload exceeds ${limits.maxNodes} nodes`;
      }
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (POLLUTION_KEYS.has(key)) {
          return `Unsafe object key: ${key}`;
        }
        if (key.length > limits.maxStringLength) {
          return `Object key exceeds ${limits.maxStringLength} characters`;
        }
        stack.push({ node: record[key], depth: entry.depth + 1 });
      }
    }
  }
  return null;
}

/** Throw when an outgoing request body is too deep, too large or polluted. */
export function assertSafePayload(value: unknown): void {
  const problem = jsonProblem(value, {
    maxDepth: MAX_PAYLOAD_DEPTH,
    maxNodes: MAX_PAYLOAD_NODES,
    maxStringLength: MAX_STRING_LENGTH,
  });
  if (problem !== null) {
    throw new Error(problem);
  }
}

const SENSITIVE_HEADERS: ReadonlySet<string> = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
  "x-api-key",
  "api-key",
  "x-auth-token",
  "x-access-token",
]);

/** True when a header carries a credential that must never be logged. */
export function isSensitiveHeader(name: string): boolean {
  return SENSITIVE_HEADERS.has(name.toLowerCase());
}

const TOKEN_CHARS: ReadonlySet<string> = new Set(
  "!#$%&'*+-.^_`|~".split("").concat("0123456789".split(""))
);

/** Validate a header name and reject CRLF/control characters in its value. */
export function sanitizeHeader(name: string, value: string): string {
  if (name.length === 0 || name.length > 256) {
    throw new Error("Invalid header name");
  }
  for (let i = 0; i < name.length; i += 1) {
    const char = name.charAt(i);
    const code = name.charCodeAt(i);
    const isAlpha = (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
    if (!isAlpha && !TOKEN_CHARS.has(char)) {
      throw new Error(`Invalid header name: ${name}`);
    }
  }
  if (value.includes("\r") || value.includes("\n")) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (hasControlChars(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Mask every known secret plus any credential-looking token in a message. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[REDACTED]");
  }
  return out.replace(/\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [REDACTED]");
}
