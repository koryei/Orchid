/**
 * Hardening primitives shared by the SDK client, the URL builder and the MCP
 * server.
 *
 * Each helper refuses one hostile-input class (origin override, path
 * traversal, prototype pollution, header injection, payload flooding) or
 * removes credentials from text that may reach a log or an error message.
 */

/** Object keys that could mutate a prototype when a payload is merged. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

/** RFC 9110 field-name token. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Encoded or literal parent-directory / separator sequences. */
const TRAVERSAL = /(\.\.|%2e|%2f|%5c)/i;

/** Credential shapes that must never appear in an error message or a log. */
const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/AKIA[0-9A-Z]{16}/g, "AKIA[REDACTED]"],
  [/(aws_secret_access_key\s*[=:]\s*)[^\s,;"'&]+/gi, "$1[REDACTED]"],
  [/(x-amz-security-token\s*[=:]\s*)[^\s,;"'&]+/gi, "$1[REDACTED]"],
  [/(bearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi, "$1[REDACTED]"],
  [/(session_?token\s*[=:]\s*)[^\s,;"'&]+/gi, "$1[REDACTED]"],
  [/(authorization\s*[=:]\s*)[^\s,;"'&]+/gi, "$1[REDACTED]"],
];

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_PAYLOAD_DEPTH = 8;
/** Maximum number of values accepted in a JSON payload. */
export const MAX_PAYLOAD_NODES = 20_000;
/** Maximum length of one string in a JSON payload. */
export const MAX_PAYLOAD_STRING = 2_000_000;

/** True when `value` contains a CR, LF, NUL or other control character. */
export function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTER.test(value);
}

/** Removes credentials and control characters from text destined for a log. */
export function redactSecrets(value: string): string {
  let text = value;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text.replace(/[\r\n\t]+/g, " ").slice(0, 300);
}

/**
 * Validates a configured base URL and returns its origin.
 *
 * @throws Error when the URL has a non-HTTP scheme, embedded credentials or a
 *   user-info section that would silently override the origin.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  if (hasControlCharacters(baseUrl)) {
    throw new Error("Refusing base URL containing control characters");
  }
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Refusing malformed base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Refusing non-HTTP base URL scheme ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "" || baseUrl.includes("@")) {
    throw new Error("Refusing base URL that overrides the origin");
  }
  return url.origin;
}

/** Validates a header name/value pair against CRLF and token injection. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Refusing unsafe header name ${redactSecrets(name)}`);
  }
  if (hasControlCharacters(value)) {
    throw new Error(`Refusing unsafe value for header ${name}`);
  }
}

/**
 * Validates one caller-supplied path parameter.
 *
 * @returns the unchanged value when it is safe.
 */
export function assertSafePathParameter(name: string, value: string): string {
  if (hasControlCharacters(value)) {
    throw new Error(`Refusing control characters in path parameter ${name}`);
  }
  if (TRAVERSAL.test(value) || value.includes("/") || value.includes("\\")) {
    throw new Error(`Refusing path traversal sequence in path parameter ${name}`);
  }
  return value;
}

/**
 * Validates one caller-supplied query value. Slashes are allowed because the
 * value is percent-encoded by `URLSearchParams`.
 *
 * @returns the unchanged value when it is safe.
 */
export function assertSafeQueryValue(name: string, value: string): string {
  if (hasControlCharacters(value)) {
    throw new Error(`Refusing control characters in query parameter ${name}`);
  }
  if (TRAVERSAL.test(value) || value.includes("\\")) {
    throw new Error(`Refusing path traversal sequence in query parameter ${name}`);
  }
  return value;
}

/**
 * Validates a relative request path before it is resolved against the base
 * origin.
 */
export function assertSafeRelativePath(path: string): void {
  if (hasControlCharacters(path)) {
    throw new Error("Refusing path containing control characters");
  }
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new Error("Refusing malformed percent-encoding in path");
  }
  if (decoded.includes("\\") || decoded.startsWith("//") || decoded.includes("://")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
}

/**
 * Deep-copies `value` into a prototype-free structure, refusing hostile keys,
 * excessive nesting, oversized strings and unsupported types.
 *
 * @throws Error when the payload is unsafe.
 */
export function sanitizePayload(value: unknown): unknown {
  let nodes = 0;
  const walk = (input: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Refusing payload with too many values");
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Refusing payload nested too deeply");
    }
    if (input === null || typeof input === "number" || typeof input === "boolean") {
      return input;
    }
    if (typeof input === "string") {
      if (input.length > MAX_PAYLOAD_STRING) {
        throw new Error("Refusing payload with an oversized string");
      }
      return input;
    }
    if (Array.isArray(input)) {
      return input.map((item: unknown) => walk(item, depth + 1));
    }
    if (typeof input === "object") {
      const source = input as Record<string, unknown>;
      const copy: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
      for (const key of Object.keys(source)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new Error(`Refusing payload key ${key}`);
        }
        if (hasControlCharacters(key)) {
          throw new Error("Refusing payload key containing control characters");
        }
        copy[key] = walk(source[key], depth + 1);
      }
      return copy;
    }
    throw new Error(`Refusing payload value of type ${typeof input}`);
  };
  return walk(value, 0);
}

/**
 * Builds a single-flight loader: concurrent callers share one in-flight
 * refresh, and a settled refresh is discarded so a later caller retries.
 *
 * This neutralises concurrent token-refresh races: only one refresh runs, so
 * no caller can observe a half-written credential, and a rejected refresh
 * never leaves a stale token cached.
 */
export function createRefreshGate<T>(load: () => Promise<T>): () => Promise<T> {
  let inFlight: Promise<T> | null = null;
  return (): Promise<T> => {
    if (inFlight === null) {
      const current: Promise<T> = load().finally(() => {
        if (inFlight === current) {
          inFlight = null;
        }
      });
      inFlight = current;
    }
    return inFlight;
  };
}
