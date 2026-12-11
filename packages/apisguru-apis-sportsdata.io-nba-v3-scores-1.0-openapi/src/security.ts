/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper neutralises one hostile input class: SSRF / origin override,
 * path traversal, prototype pollution, CRLF header injection, ReDoS and
 * oversized payloads, and credential leakage in error messages.
 */

/** Maximum length accepted for a path or query parameter value. */
export const MAX_PARAM_LENGTH = 512;

/** Maximum number of parameters accepted for a single request. */
export const MAX_PARAM_COUNT = 32;

/** Maximum nesting depth accepted by the MCP schemas. */
export const MAX_INPUT_DEPTH = 6;

/** Maximum overall size of an MCP tool input. */
export const MAX_INPUT_CHARS = 10_000;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const CRLF = /[\r\n\u0000]/;

const SECRET_PATTERNS: readonly RegExp[] = [
  /Ocp-Apim-Subscription-Key["']?\s*[:=]\s*\S+/gi,
  /([?&]key=)[^&\s]+/gi,
  /(authorization["']?\s*[:=]\s*)(bearer|basic)\s+\S+/gi,
];

const OVERLONG_RUN = /(.)\1{99,}/;

/** Nesting depth of a JSON-like value (objects and arrays). */
export function valueDepth(value: unknown, depth = 0): number {
  if (depth > MAX_INPUT_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    let deepest = depth;
    for (const entry of value) {
      deepest = Math.max(deepest, valueDepth(entry, depth + 1));
    }
    return deepest;
  }
  if (value !== null && typeof value === "object") {
    let deepest = depth;
    for (const entry of Object.values(value as Record<string, unknown>)) {
      deepest = Math.max(deepest, valueDepth(entry, depth + 1));
    }
    return deepest;
  }
  return depth;
}

/** True when any object in the tree carries a prototype-polluting key. */
export function hasPollutingKey(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((entry) => hasPollutingKey(entry));
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return true;
      }
      if (hasPollutingKey(entry)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Reject hostile or oversized MCP input before it reaches a Zod schema.
 *
 * @throws Error naming the rejected input class.
 */
export function assertSafeInput(input: unknown): void {
  if (hasPollutingKey(input)) {
    throw new Error("Prototype pollution key rejected");
  }
  if (valueDepth(input) > MAX_INPUT_DEPTH) {
    throw new Error(`Input nesting exceeds ${MAX_INPUT_DEPTH} levels`);
  }
  let serialised = "";
  try {
    serialised = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("Input is not serialisable");
  }
  if (serialised.length > MAX_INPUT_CHARS) {
    throw new Error(`Input exceeds ${MAX_INPUT_CHARS} characters`);
  }
  if (OVERLONG_RUN.test(serialised)) {
    throw new Error("Input contains an oversized repeated run");
  }
}

/** Remove credential material from a message before it is logged or thrown. */
export function redactSecrets(message: string): string {
  let safe = message;
  for (const pattern of SECRET_PATTERNS) {
    safe = safe.replace(pattern, (_match, prefix: string | undefined) =>
      typeof prefix === "string" && prefix.length > 0 ? `${prefix}[REDACTED]` : "[REDACTED]"
    );
  }
  return safe;
}

/** Validate a single path or query parameter value. */
export function assertSafeParam(name: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Parameter ${name} exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  if (CRLF.test(value)) {
    throw new Error(`Parameter ${name} contains a CRLF sequence`);
  }
  if (OVERLONG_RUN.test(value)) {
    throw new Error(`Parameter ${name} contains an oversized repeated run`);
  }
  return value;
}

/** Validate a header value (CRLF injection guard). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate the configured base URL (scheme + no embedded credentials). */
export function assertSafeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return baseUrl;
}

/**
 * Ensure a resolved URL stays on the configured origin.
 *
 * @throws Error when the URL escaped the origin (SSRF / origin override).
 */
export function assertSameOrigin(candidate: URL, base: string): URL {
  if (candidate.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return candidate;
}

/**
 * Reject path parameters that could traverse outside the endpoint path.
 *
 * @throws Error for `..`, encoded dots/slashes and absolute URLs.
 */
export function assertSafePathValue(name: string, value: string): string {
  assertSafeParam(name, value);
  if (value === "." || value === "..") {
    throw new Error(`Path parameter ${name} contains a traversal segment`);
  }
  if (value.startsWith("/") || value.startsWith("\\")) {
    throw new Error(`Path parameter ${name} must not be absolute`);
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Path parameter ${name} is not valid percent-encoding`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("\u0000")) {
    throw new Error(`Path parameter ${name} contains a null byte`);
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded) || decoded.includes("//")) {
    throw new Error(`Path parameter ${name} must not be an absolute URL`);
  }
  const probe = decoded.replace(/\\/g, "/").toLowerCase();
  if (probe === "." || probe === ".." || probe.split("/").includes("..")) {
    throw new Error(`Path parameter ${name} contains a traversal segment`);
  }
  return value;
}

/** True when a path (as sent on the wire) keeps the endpoint prefix intact. */
export function keepsPathPrefix(pathname: string, prefix: string): boolean {
  const normalised = pathname.replace(/\/+/g, "/");
  if (!normalised.startsWith(prefix)) {
    return false;
  }
  const segments = normalised.split("/");
  return !segments.includes("..") && !segments.includes(".");
}
