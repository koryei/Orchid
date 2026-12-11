/**
 * Security guards shared by the SDK client, the URL helpers and the MCP
 * server.
 *
 * Every guard is fail-closed: it throws {@link SecurityError} instead of
 * silently dropping hostile input, so callers can never send a request that
 * escaped validation.
 */

/** Raised when input would be unsafe to forward to the network or a schema. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Keys that can mutate an object prototype when merged or parsed. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for JSON payloads and MCP tool input. */
export const MAX_JSON_DEPTH = 12;
/** Maximum number of nodes accepted for JSON payloads and MCP tool input. */
export const MAX_JSON_NODES = 10_000;
/** Maximum length of a single string value. */
export const MAX_STRING_LENGTH = 65_536;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Parses and validates a base URL.
 *
 * Only http(s) is accepted (no `file:`, `data:`, `javascript:` or other
 * scheme that could be abused for SSRF) and embedded credentials are
 * rejected so a password can never be echoed back in an error message.
 *
 * @throws SecurityError when the URL is malformed or unsafe.
 */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SecurityError("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError("Invalid base URL: only http and https are supported");
  }
  if (url.username !== "" || url.password !== "") {
    throw new SecurityError("Invalid base URL: credentials are not allowed");
  }
  return url;
}

/**
 * Validates one header pair against CRLF and control-character injection.
 *
 * @throws SecurityError when the name or value is unsafe.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Invalid header value for ${name}`);
  }
}

/** Returns a validated copy of `headers`, dropping nothing silently. */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

function walkJson(value: unknown, depth: number, counter: { nodes: number }): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new SecurityError("Payload nesting is too deep");
  }
  counter.nodes += 1;
  if (counter.nodes > MAX_JSON_NODES) {
    throw new SecurityError("Payload is too large");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new SecurityError("Payload string is too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkJson(item, depth + 1, counter);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new SecurityError(`Forbidden key in payload: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new SecurityError("Control character in payload key");
    }
    walkJson(record[key], depth + 1, counter);
  }
}

/**
 * Rejects prototype-polluting keys, control characters, oversized strings,
 * excessive depth and excessive breadth anywhere inside `value`.
 *
 * @throws SecurityError on the first violation.
 */
export function assertSafeJson(value: unknown): void {
  walkJson(value, 0, { nodes: 0 });
}

/** Serialises `value` to JSON after validating it with {@link assertSafeJson}. */
export function safeStringify(value: unknown): string {
  assertSafeJson(value);
  return JSON.stringify(value);
}

/**
 * Removes credentials from text before it reaches a log or an error message.
 *
 * `secrets` are the exact values this process knows to be sensitive (header
 * values such as session tokens); generic bearer/basic credentials, AWS
 * access key ids and signed-URL query parameters are scrubbed as well.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [REDACTED]");
  out = out.replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, "[REDACTED]");
  out = out.replace(
    /([?&](?:X-Amz-Signature|X-Amz-Credential|X-Amz-Security-Token|Signature|token|access_token|id_token|refresh_token)=)[^&\s]+/gi,
    "$1[REDACTED]"
  );
  return out;
}

/**
 * Collapses concurrent callers onto a single in-flight refresh.
 *
 * This is the mutex that stops a burst of 401 responses from firing N
 * parallel token refreshes (and leaking N tokens): the first caller starts
 * the work, every other caller awaits the same promise, and a settled
 * promise is discarded so the next call can refresh again.
 */
export function singleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let inflight: Promise<T> | null = null;
  return () => {
    if (inflight === null) {
      inflight = task().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}
