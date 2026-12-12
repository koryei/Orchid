/**
 * Hardening helpers shared by the Azure Resource Management SDK client and the
 * MCP server.
 *
 * Every untrusted value (path parameter, header, JSON body, tool input) is
 * funnelled through one of these guards so that SSRF, path traversal,
 * prototype pollution, CRLF injection, payload denial of service and secret
 * leakage are neutralised in a single place.
 */

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\r\n\u0000]/;
const UNSAFE_PATH = /[\r\n\\\u0000?#]/;
const ENCODED_TRAVERSAL: readonly string[] = ["%2e", "%2f", "%5c", "%00"];
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

/** Maximum accepted length of a single path or query parameter. */
export const MAX_PARAM_LENGTH = 2048;
/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum accepted number of JSON nodes in a payload. */
export const MAX_NODES = 20_000;
/** Maximum accepted length of a single JSON string. */
export const MAX_STRING_LENGTH = 1_048_576;

/** True for the keys that can pollute object prototypes when merged. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Parse and pin a base URL.
 *
 * Rejects non-HTTP protocols, embedded credentials (`https://real@attacker`),
 * query strings and fragments so the origin can never be overridden.
 */
export function parseBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/**
 * Validate and encode one path parameter.
 *
 * Slashes are kept (Azure resource ids are hierarchical) but every segment is
 * percent-encoded, and traversal, encoded traversal, control characters and
 * query/fragment separators are refused outright.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  const lowered = raw.toLowerCase();
  if (lowered.includes("..")) {
    throw new Error("Unsafe path parameter");
  }
  for (const marker of ENCODED_TRAVERSAL) {
    if (lowered.includes(marker)) {
      throw new Error("Unsafe path parameter");
    }
  }
  return raw
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value: no CR/LF/NUL, bounded length. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH * 4) {
    throw new Error("Header value too long");
  }
  return value;
}

/**
 * Walk a JSON value iteratively and refuse oversized or absurdly nested
 * payloads. Iterative on purpose: a recursive walk is itself a stack-overflow
 * denial of service on a deeply nested body.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload too large");
    }
    if (entry.depth > MAX_DEPTH) {
      throw new Error("Payload too deeply nested");
    }
    const node = entry.node;
    if (typeof node === "string" && node.length > MAX_STRING_LENGTH) {
      throw new Error("Payload too large");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
        stack.push({ node: item, depth: entry.depth + 1, key } as unknown as {
          node: unknown;
          depth: number;
        });
        if (isDangerousKey(key)) {
          // The key is stripped by safeStringify; do not descend into it.
          stack.pop();
        }
      }
    }
  }
}

/** Non-throwing form of {@link assertSafePayload}, for Zod refinements. */
export function isSafePayload(value: unknown): boolean {
  try {
    assertSafePayload(value);
    return true;
  } catch {
    return false;
  }
}

/** JSON serialisation that drops prototype-polluting keys. */
export function safeStringify(value: unknown): string {
  const text = JSON.stringify(value, (key, item: unknown) =>
    isDangerousKey(key) ? undefined : item
  );
  return text === undefined ? "null" : text;
}

/** Replace every occurrence of a secret in a string. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Redact bearer credentials from free-form text (logs, tool errors). */
export function redactBearer(text: string): string {
  return text.replace(BEARER, "Bearer [redacted]");
}

/** Redact a thrown error in place and return it. */
export function redactError(error: unknown, secrets: readonly string[]): unknown {
  const message = error instanceof Error ? error.message : String(error);
  const cleaned = redactBearer(redactSecrets(message, secrets));
  if (error instanceof Error) {
    error.message = cleaned;
    return error;
  }
  return new Error(cleaned);
}

/** Non-throwing form of {@link sanitizePathParam}, for Zod refinements. */
export function isSafePathParam(value: string): boolean {
  try {
    sanitizePathParam(value);
    return true;
  } catch {
    return false;
  }
}
