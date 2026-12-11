/**
 * Dependency-free hardening helpers shared by the SDK client and the MCP
 * server: bounded input traversal, prototype-pollution guards, header and
 * query sanitisation, secret redaction and single-flight token refreshes.
 */

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_KEYS: ReadonlySet<string> = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "primarykey",
  "secondarykey",
  "x-api-key",
  "token",
  "secret",
  "password",
]);

export const MAX_DEPTH = 16;
export const MAX_NODES = 5000;
export const MAX_TEXT = 1_048_576;
export const MAX_QUERY_TEXT = 4096;
export const MAX_PATH_TEXT = 512;

export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Walks a JSON-like value iteratively (no recursion, so hostile nesting cannot
 * blow the stack) and refuses prototype-pollution keys, oversized strings,
 * oversized graphs and deeply nested payloads.
 */
export function assertSafeObject(value: unknown, label = "payload"): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let seen = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    seen += 1;
    if (seen > MAX_NODES) {
      throw new Error(`${label} exceeds the maximum node count`);
    }
    if (current.depth > MAX_DEPTH) {
      throw new Error(`${label} exceeds the maximum nesting depth`);
    }
    const node = current.node;
    if (typeof node === "string") {
      if (node.length > MAX_TEXT) {
        throw new Error(`${label} contains an oversized string`);
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: current.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`${label} contains a forbidden key: ${key}`);
        }
        stack.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
}

const REDACTIONS: readonly (readonly [RegExp, string])[] = [
  [/(Bearer)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]"],
  [/(SharedAccessSignature)\s+[A-Za-z0-9%._~+/=&-]+/gi, "$1 [REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g, "[REDACTED]"],
  [/([?&](?:sig|se|sk|token|code)=)[^&\s"']+/gi, "$1[REDACTED]"],
  [/("(?:primaryKey|secondaryKey|authorization|token|secret|password|key)"\s*:\s*")[^"]*(")/gi, "$1[REDACTED]$2"],
];

/** Masks bearer tokens, SAS signatures and secret JSON fields inside text. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Returns a redacted deep copy of a response/error body (bounded depth). */
export function redactObject(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (depth > 8 || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactObject(entry, depth + 1));
  }
  const out: Record<string, unknown> = {};
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : redactObject(record[key], depth + 1);
  }
  return out;
}

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Validates header names and values so no header can be split or injected. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new Error(`Invalid header name: ${name}`);
    }
    if (typeof value !== "string") {
      throw new Error(`Invalid header value for ${name}`);
    }
    if (/[\r\n\u0000]/.test(value)) {
      throw new Error("Invalid CRLF sequence in header value");
    }
  }
}

/** Validates a query parameter name/value pair before it reaches the URL. */
export function assertSafeQueryValue(name: string, value: string): void {
  if (FORBIDDEN_KEYS.has(name)) {
    throw new Error(`Forbidden query parameter: ${name}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid characters in query parameter: ${name}`);
  }
  if (value.length > MAX_QUERY_TEXT) {
    throw new Error(`Query parameter too long: ${name}`);
  }
}

/**
 * Single-flight token source: concurrent callers share one refresh promise,
 * and the lock is released on both success and failure so a failed refresh can
 * never deadlock later requests.
 */
export class TokenSource {
  private readonly provider: () => Promise<string>;
  private pending: Promise<string> | undefined;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  get(): Promise<string> {
    if (this.pending === undefined) {
      this.pending = Promise.resolve()
        .then(() => this.provider())
        .then((token) => {
          if (typeof token !== "string" || token.length === 0) {
            throw new Error("Token provider returned an empty token");
          }
          if (/[\r\n\u0000]/.test(token)) {
            throw new Error("Token contains illegal characters");
          }
          return token;
        })
        .catch((error: unknown) => {
          const reason = error instanceof Error ? error.message : String(error);
          throw new Error(`Token acquisition failed: ${redactSecrets(reason)}`);
        })
        .finally(() => {
          this.pending = undefined;
        });
    }
    return this.pending;
  }
}
