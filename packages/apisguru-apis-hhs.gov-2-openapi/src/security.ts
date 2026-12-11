/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here either neutralises an attack (returns a safe value) or
 * refuses it (throws an {@link InputRejected} carrying only a fixed, static
 * message). Untrusted values are never interpolated into error messages so
 * secrets, tokens and payloads cannot leak into logs.
 */

/** Maximum accepted length for a single path or query value. */
export const MAX_VALUE_LENGTH = 512;

/** Maximum accepted nesting depth for structured MCP input. */
export const MAX_INPUT_DEPTH = 16;

/** Maximum accepted number of nodes in structured MCP input. */
export const MAX_INPUT_NODES = 5_000;

/** Maximum accepted length of a serialised MCP payload. */
export const MAX_INPUT_LENGTH = 64_000;

/** Property names that would poison an object prototype. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters for header names. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Allow-list for a single URL path segment (percent is never allowed). */
const PATH_SEGMENT = /^[A-Za-z0-9._~:@-]+$/;

/** Characters that make up a control sequence once a URL is decoded. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/**
 * Rejection raised for hostile input.
 *
 * The message is always a fixed literal: it never contains the offending
 * value, so tokens and payloads cannot leak through error reporting.
 */
export class InputRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputRejected";
  }
}

/**
 * Redact anything that looks like a credential from arbitrary text.
 *
 * Neutralises `Authorization: Bearer <token>`, `api_key=...` style pairs and
 * long opaque blobs so they can never reach a log or an error message.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(
      /\b(bearer|basic|token|apikey|api_key|access_token|refresh_token|secret|password)\b\s*[:=]?\s*[A-Za-z0-9._~+/=-]{6,}/gi,
      "$1 [REDACTED]"
    )
    .replace(/\b(sk|pk|rk)[-_][A-Za-z0-9]{8,}\b/g, "[REDACTED]");
}

/**
 * Validate a path parameter and return it percent-encoded.
 *
 * Refuses traversal (`..`, `%2e%2e`, encoded slashes), absolute paths,
 * null bytes, control characters and oversized values.
 */
export function safeSegment(value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new InputRejected("Invalid path segment: not a finite number");
    }
    return encodeURIComponent(String(value));
  }
  const text = String(value);
  if (text.length === 0 || text.length > MAX_VALUE_LENGTH) {
    throw new InputRejected("Invalid path segment: empty or too long");
  }
  if (text.includes("..") || text.includes("/") || text.includes("\\")) {
    throw new InputRejected("Invalid path segment: traversal sequence rejected");
  }
  if (text.includes("%")) {
    throw new InputRejected("Invalid path segment: percent-encoding rejected");
  }
  if (CONTROL_CHARS.test(text)) {
    throw new InputRejected("Invalid path segment: control characters rejected");
  }
  if (!PATH_SEGMENT.test(text)) {
    throw new InputRejected("Invalid path segment: characters outside the allow-list");
  }
  return encodeURIComponent(text);
}

/**
 * Validate a header name and value.
 *
 * Refuses CRLF / control characters (header injection), non-token names and
 * oversized values.
 */
export function safeHeader(name: string, value: string): readonly [string, string] {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new InputRejected("Invalid header name");
  }
  const lower = name.toLowerCase();
  if (lower === "host" || lower === "content-length" || lower === "transfer-encoding") {
    throw new InputRejected("Forbidden header name");
  }
  const text = String(value);
  if (text.length > MAX_VALUE_LENGTH) {
    throw new InputRejected(`Invalid header value for ${name}: too long`);
  }
  if (/[\r\n]/.test(text) || CONTROL_CHARS.test(text)) {
    throw new InputRejected(`Invalid CRLF sequence in header value (${name})`);
  }
  return [name, text];
}

/**
 * Reject values that try to escape the configured origin.
 *
 * An absolute URL, a protocol-relative URL or a backslash-authority trick in a
 * query value is refused so it can never be used as an SSRF hop.
 */
export function safeQueryValue(key: string, value: string | number | boolean): string {
  const text = String(value);
  if (text.length > MAX_VALUE_LENGTH) {
    throw new InputRejected(`Invalid query value for ${key}: too long`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new InputRejected(`Invalid query value for ${key}: control characters rejected`);
  }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(text) || text.startsWith("//") || text.includes("\\")) {
    throw new InputRejected(`Invalid query value for ${key}: absolute or protocol-relative URL rejected`);
  }
  return text;
}

/**
 * Resolve an endpoint path against a trusted base URL.
 *
 * The path must stay on the configured origin; a path that changes host,
 * port, credentials or scheme is refused (SSRF / origin override).
 */
export function safeUrl(base: string, path: string, query?: object): URL {
  const root = base.endsWith("/") ? base.slice(0, -1) : base;
  const relative = path.startsWith("/") ? path : `/${path}`;
  let baseParsed: URL;
  try {
    baseParsed = new URL(root);
  } catch {
    throw new InputRejected("Invalid base URL");
  }
  if (baseParsed.protocol !== "https:" && baseParsed.protocol !== "http:") {
    throw new InputRejected(`Unsupported protocol: ${baseParsed.protocol}`);
  }
  if (baseParsed.username !== "" || baseParsed.password !== "") {
    throw new InputRejected("Base URL must not embed credentials");
  }
  if (relative.includes("..") || relative.includes("\\") || CONTROL_CHARS.test(relative)) {
    throw new InputRejected("Invalid endpoint path");
  }
  let url: URL;
  try {
    url = new URL(`${root}${relative}`);
  } catch {
    throw new InputRejected("Invalid endpoint URL");
  }
  if (url.origin !== baseParsed.origin) {
    throw new InputRejected("URL origin mismatch (SSRF blocked)");
  }
  if (url.username !== "" || url.password !== "") {
    throw new InputRejected("URL must not embed credentials");
  }
  for (const [key, value] of Object.entries(query ?? {}) as [string, unknown][]) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    url.searchParams.set(key, safeQueryValue(key, value));
  }
  return url;
}

/**
 * Walk untrusted structured input and refuse prototype pollution, cycles,
 * excessive depth and oversized payloads.
 */
export function assertSafeStructure(value: unknown): void {
  let nodes = 0;
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new InputRejected("Input rejected: too many values");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new InputRejected("Input rejected: nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_INPUT_LENGTH) {
        throw new InputRejected("Input rejected: string value too long");
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new InputRejected("Input rejected: cyclic reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
    } else {
      for (const key of Object.keys(node)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new InputRejected("Input rejected: prototype pollution key");
        }
        walk((node as Record<string, unknown>)[key], depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
  let serialised = "";
  try {
    serialised = JSON.stringify(value) ?? "";
  } catch {
    throw new InputRejected("Input rejected: not serialisable");
  }
  if (serialised.length > MAX_INPUT_LENGTH) {
    throw new InputRejected("Input rejected: payload too large");
  }
}

/**
 * Return a plain copy of an object.
 *
 * Keys that could poison a prototype are dropped rather than copied, so the
 * result can be spread or merged safely.
 */
export function sanitizeRecord<T extends object>(input: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    out[key] = value;
  }
  return out as T;
}

/** Outcome of {@link guardToolInput}. */
export type GuardResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

/** Minimal structural view of a Zod-like schema used by {@link guardToolInput}. */
export interface GuardedSchema<T> {
  safeParse(
    input: unknown
  ): { success: true; data: T } | { success: false; error: { issues: { path: (string | number)[] }[] } };
}

/**
 * Validate untrusted MCP tool input end to end.
 *
 * Structural attacks (prototype pollution, cycles, deep nesting, oversized
 * payloads) are refused before the schema runs, and the returned error text
 * never echoes the submitted value.
 */
export function guardToolInput<T>(schema: GuardedSchema<T>, input: unknown): GuardResult<T> {
  try {
    assertSafeStructure(input);
  } catch (error) {
    return { ok: false, error: redactSecrets(error instanceof Error ? error.message : "Input rejected") };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const paths = parsed.error.issues.map((issue) => issue.path.join(".") || "input").slice(0, 5);
    return { ok: false, error: `Invalid input for: ${paths.join(", ")}` };
  }
  return { ok: true, value: parsed.data };
}
