/**
 * Hostile-input hardening helpers shared by the SDK and the MCP server.
 *
 * Every helper here treats its argument as untrusted: path parameters, header
 * values, JSON bodies and encoded strings all arrive from a caller, a model or
 * a remote document, so each one is validated before it is used.
 */

/** Keys that can mutate an object's prototype when assigned or merged. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Hard limits for JSON documents accepted from a caller. */
export const MAX_JSON_CHARS = 1_000_000;
export const MAX_JSON_DEPTH = 32;
export const MAX_JSON_NODES = 50_000;

/** Percent-encoded forms of `.`, `/` and `\`. */
const ENCODED_DOT = /%2e/i;
const ENCODED_SLASH = /%2f|%5c/i;

/** Header names are RFC 7230 tokens; anything else could inject a header. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Line terminators that split one header into two. */
const LINE_BREAK = /[\r\n]/;

/** Every C0 control byte plus DEL: NUL, CR, LF and friends. */
const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;

/** True when `key` would walk or replace the prototype chain. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Throw when a path parameter hides a traversal, an encoded separator or a control byte. */
export function assertSafePathValue(value: string, label: string): void {
  if (CONTROL_CHAR.test(value)) {
    throw new Error(`Invalid path parameter ${label}: control character`);
  }
  if (value.includes("?") || value.includes("#")) {
    throw new Error(`Invalid path parameter ${label}: query or fragment separator`);
  }
  if (ENCODED_DOT.test(value) || ENCODED_SLASH.test(value)) {
    throw new Error(`Invalid encoded path sequence in ${label}`);
  }
  for (const candidate of [value, safeDecode(value)]) {
    for (const segment of candidate.split(/[/\\]/)) {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid path segment in ${label}`);
      }
    }
  }
}

/** Decode percent escapes once; return the input unchanged when it is malformed. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Validate a header name before it reaches `Headers.set`. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name) || isDangerousKey(name)) {
    throw new Error("Invalid header name");
  }
}

/** Validate a header value: no CRLF, no NUL, no other control characters. */
export function assertSafeHeaderValue(value: string): string {
  if (LINE_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHAR.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a base URL: http(s) only, no credentials, no query, no fragment. */
export function assertSafeBaseUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed.origin;
}

/**
 * Walk an already-parsed value and refuse prototype keys, deep nesting and
 * oversized documents. Iterative, so a hostile input cannot blow the stack.
 */
export function assertSafeInput(value: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("Input has too many nodes");
    }
    if (next.depth > MAX_JSON_DEPTH) {
      throw new Error("Input nested too deeply");
    }
    const current = next.value;
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: next.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const [key, child] of Object.entries(current as Record<string, unknown>)) {
        if (isDangerousKey(key)) {
          throw new Error(`Forbidden key: ${key}`);
        }
        stack.push({ value: child, depth: next.depth + 1 });
      }
    }
  }
}

/** Depth-bounded, size-bounded JSON parsing that refuses prototype keys. */
export function parseUntrustedJson(text: string): unknown {
  if (text.length > MAX_JSON_CHARS) {
    throw new Error("JSON payload too large");
  }
  const parsed: unknown = JSON.parse(text);
  assertSafeInput(parsed);
  return parsed;
}

/** Copy only own, safe, string-valued entries of a record. */
export function safeStringRecord(input: unknown): Record<string, string> {
  const output: Record<string, string> = {};
  if (input === null || typeof input !== "object") {
    return output;
  }
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (isDangerousKey(key) || typeof value !== "string") {
      continue;
    }
    output[key] = value;
  }
  return output;
}

/** Remove a secret from a message so it can never leak into logs or tool output. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Remove every credential-looking fragment from a message. */
export function redactCredentials(message: string): string {
  return message
    .replace(/\bBearer\s+[^\s"',}]+/gi, "Bearer [redacted]")
    .replace(/\baccess_token=[^\s&"',}]+/gi, "access_token=[redacted]")
    .replace(/\bya29\.[A-Za-z0-9._-]+/g, "[redacted]");
}
