/**
 * Defensive guards for the IP Messaging SDK and MCP server.
 *
 * Every helper is pure and dependency-free so the zero-dependency client, the
 * semantic MCP server and the red-team suite can share them.
 */

/** Matches any CR, LF, NUL or other C0 control character. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Header names must follow the RFC 7230 token grammar. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Keys that could rewrite an object prototype when merged blindly. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Credential-shaped fragments inside an error message. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:basic|bearer)\s+[A-Za-z0-9+/=._-]{4,}/gi,
  /\b(?:token|secret|password|apikey|api_key|auth)\b\s*[:=]\s*["']?[A-Za-z0-9+/=._-]{4,}/gi,
];

/** True when a key could pollute an object prototype. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Strip credentials from an arbitrary string before it reaches a caller or a log. */
export function redactSecrets(value: string): string {
  let out = value;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match) => `${match.slice(0, match.search(/[\s:=]/) + 1)}[redacted]`);
  }
  return out;
}

/** Reject CRLF / control-character header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("CRLF injection in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name)}`);
  }
  return name;
}

/** True for AbortController-driven failures (timeout or caller abort). */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  if (/^\d+(\.\d+)?$/.test(value.trim())) {
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  }
  const epoch = Date.parse(value);
  if (Number.isFinite(epoch)) return Math.max(0, epoch - Date.now());
  return undefined;
}

/**
 * Maximum JSON nesting depth of a raw document, computed without parsing so a
 * hostile deeply-nested body can never exhaust the call stack.
 */
export function jsonDepth(text: string): number {
  let depth = 0;
  let max = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{" || ch === "[") {
      depth += 1;
      if (depth > max) max = depth;
    } else if (ch === "}" || ch === "]") {
      depth -= 1;
    }
  }
  return max;
}
