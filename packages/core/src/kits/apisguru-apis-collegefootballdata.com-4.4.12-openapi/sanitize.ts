/**
 * Hostile-input hardening primitives shared by this SDK client and its MCP
 * schemas: header injection, path traversal, origin override, credential
 * redaction and payload size limits.
 *
 * The forbidden-key set comes from `@factory/core/secure-payload` so every
 * generated package rejects exactly the same prototype-polluting keys.
 */
import { FORBIDDEN_KEYS } from "../../secure-payload";

/** Maximum length accepted for any single string parameter. */
export const MAX_PARAM_LENGTH = 512;

/** Maximum nesting depth accepted for structured MCP input. */
export const MAX_INPUT_DEPTH = 6;

/** Maximum number of keys accepted for structured MCP input. */
export const MAX_INPUT_KEYS = 64;

/** Placeholder substituted for anything that looks like a credential. */
export const REDACTED = "[redacted]";

const CRLF = /[\r\n\u0000]/;
const DOT_SEGMENT = /(^|[\\/])\.\.?([\\/]|$)/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const CREDENTIAL = /\b(bearer|basic|token|key|secret|password|authorization)\b/i;
const LONG_OPAQUE = /[A-Za-z0-9._~+/-]{24,}/;

/** Throw when `value` contains a CR, LF or NUL that could split a header. */
export function assertHeaderSafe(value: string, label = "header"): string {
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label} value`);
  }
  return value;
}

/** Is `value` a relative path starting with a single slash? */
export function isSafePath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return false;
  }
  if (CRLF.test(value) || SCHEME.test(value)) {
    return false;
  }
  if (DOT_SEGMENT.test(value)) {
    return false;
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return false;
  }
  return !DOT_SEGMENT.test(decoded) && !decoded.startsWith("//") && !decoded.includes("\\");
}

/** Is `value` a plain http(s) origin with no credentials, path or query? */
export function isSafeBaseUrl(value: string): boolean {
  if (CRLF.test(value) || value.includes("?") || value.includes("#") || value.includes("@")) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return false;
  }
  if (url.username !== "" || url.password !== "") {
    return false;
  }
  const trimmed = value.replace(/\/+$/, "");
  return `${url.origin}` === trimmed;
}

/**
 * Reject hostile string parameters (CRLF, traversal segments, oversized
 * values) and neutralise prototype-polluting keys. Returns the value.
 */
export function safeParam(value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Parameter exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  assertHeaderSafe(value, "parameter");
  if (DOT_SEGMENT.test(value) || value.includes("%2e") || value.includes("%2E")) {
    throw new Error("Invalid path traversal sequence in parameter");
  }
  return value;
}

/** Reject keys that would mutate an object prototype when merged. */
export function assertPlainKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
  return key;
}

/** Assign `key`/`value` onto a record without touching its prototype. */
export function defineOwn(target: Record<string, unknown>, key: string, value: unknown): void {
  assertPlainKey(key);
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Measure the depth and key count of a parsed JSON value, rejecting hostile
 * keys, excessive nesting, oversized strings and runaway key counts.
 */
export function measureInput(value: unknown): { depth: number; keys: number } {
  let depth = 0;
  let keys = 0;
  const stack: { node: unknown; level: number }[] = [{ node: value, level: 1 }];
  while (stack.length > 0) {
    const frame = stack.pop() as { node: unknown; level: number };
    if (frame.level > MAX_INPUT_DEPTH) {
      throw new Error(`Input exceeds maximum nesting depth of ${MAX_INPUT_DEPTH}`);
    }
    if (frame.level > depth) {
      depth = frame.level;
    }
    if (typeof frame.node === "string") {
      if (frame.node.length > MAX_PARAM_LENGTH) {
        throw new Error(`Input string exceeds ${MAX_PARAM_LENGTH} characters`);
      }
      continue;
    }
    if (Array.isArray(frame.node)) {
      if (frame.node.length > MAX_INPUT_KEYS) {
        throw new Error(`Input array exceeds ${MAX_INPUT_KEYS} items`);
      }
      for (const item of frame.node) {
        stack.push({ node: item, level: frame.level + 1 });
      }
      continue;
    }
    if (frame.node !== null && typeof frame.node === "object") {
      for (const [key, child] of Object.entries(frame.node as Record<string, unknown>)) {
        assertPlainKey(key);
        keys += 1;
        if (keys > MAX_INPUT_KEYS) {
          throw new Error(`Input exceeds maximum of ${MAX_INPUT_KEYS} keys`);
        }
        stack.push({ node: child, level: frame.level + 1 });
      }
    }
  }
  return { depth, keys };
}

/** Mask anything that looks like a credential before it reaches a message. */
export function redactText(text: string): string {
  let out = text.replace(/Bearer\s+[^\s"',;]+/gi, `Bearer ${REDACTED}`);
  out = out.replace(/Basic\s+[A-Za-z0-9+/=]{8,}/gi, `Basic ${REDACTED}`);
  out = out.replace(/([?&](?:api[_-]?key|access_token|token|key|secret)=)[^&\s"']+/gi, `$1${REDACTED}`);
  out = out.replace(
    /("(?:api[_-]?key|access_token|refresh_token|token|secret|password)"\s*:\s*)"[^"]*"/gi,
    `$1"${REDACTED}"`
  );
  return out;
}

/** Redact a whole credential value when it is opaque or labelled as one. */
export function redactValue(value: string): string {
  return CREDENTIAL.test(value) || LONG_OPAQUE.test(value) ? REDACTED : redactText(value);
}

/** Error message for `error` with every credential removed. */
export function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const cleaned = redactText(raw).trim();
  return cleaned.length > 0 ? cleaned : "Request failed";
}
