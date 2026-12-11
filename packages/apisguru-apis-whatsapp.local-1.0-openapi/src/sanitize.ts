/**
 * Hardening helpers shared by the SDK transport and the MCP server.
 *
 * Everything here is dependency free (`URL`, `Object.entries`, plain
 * recursion) so the zero-dependency SDK bundle stays small while still
 * neutralising hostile input:
 *
 * - prototype pollution keys are dropped from JSON bodies and rejected when
 *   walking untrusted arguments,
 * - payloads that are too large, too deep or carry oversized strings are
 *   refused before a serializer ever walks them,
 * - header names are validated,
 * - secrets are stripped from URLs, error messages and error bodies.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Replacement marker used whenever a secret is stripped. */
export const REDACTED = "[redacted]";

/** Maximum nesting depth accepted for JSON bodies and MCP arguments. */
export const MAX_DEPTH = 32;

/** Maximum number of values accepted in one payload. */
export const MAX_NODES = 10_000;

/** Maximum length accepted for a single string value. */
export const MAX_STRING = 65_536;

const SENSITIVE_NAME = /token|secret|password|passwd|authorization|api[-_]?key|pin|credential|signature/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** True for keys that can rewrite an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Validates a header name, refusing CRLF and separator injection. */
export function guardHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name)}`);
  }
  return name;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deep copy of a JSON body with prototype-polluting keys removed and the
 * depth / node / string-length budgets enforced. Non plain values (Blob,
 * FormData, Date, ...) are returned untouched.
 */
export function sanitizeJsonBody(value: unknown): unknown {
  return sanitizeValue(value, 0, { nodes: 0 });
}

function sanitizeValue(value: unknown, depth: number, budget: { nodes: number }): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error(`Refusing to serialise a payload with more than ${MAX_NODES} values`);
  }
  if (depth > MAX_DEPTH) {
    throw new Error(`Refusing to serialise a payload nested deeper than ${MAX_DEPTH} levels`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING) {
      throw new Error(`Refusing to serialise a string longer than ${MAX_STRING} characters`);
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, budget));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeValue(item, depth + 1, budget);
    }
    return out;
  }
  return value;
}

/**
 * Refuses oversized, deeply nested or prototype-polluting payloads before a
 * Zod schema (or any other consumer) walks them. This is the denial-of-service
 * guard for untrusted MCP arguments.
 */
export function assertSafePayload(value: unknown, maxDepth = MAX_DEPTH, maxNodes = MAX_NODES): void {
  let nodes = 0;
  const walk = (item: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error(`Payload is too large: more than ${maxNodes} values`);
    }
    if (depth > maxDepth) {
      throw new Error(`Payload is nested too deeply: more than ${maxDepth} levels`);
    }
    if (typeof item === "string") {
      if (item.length > MAX_STRING) {
        throw new Error(`Payload string is too long: more than ${MAX_STRING} characters`);
      }
      return;
    }
    if (Array.isArray(item)) {
      for (const child of item) {
        walk(child, depth + 1);
      }
      return;
    }
    if (item !== null && typeof item === "object") {
      for (const [key, child] of Object.entries(item)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Refusing unsafe object key in payload: ${key}`);
        }
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}

/** Removes every known secret from a free-form string. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/**
 * Returns a log/error safe form of a URL: credentials and the values of
 * sensitive query parameters are removed, the fragment is dropped.
 */
export function sanitizeUrlForLog(raw: string): string {
  try {
    const url = new URL(raw);
    url.username = "";
    url.password = "";
    for (const key of [...url.searchParams.keys()]) {
      if (SENSITIVE_NAME.test(key)) {
        url.searchParams.set(key, REDACTED);
      }
    }
    url.hash = "";
    return url.toString();
  } catch {
    return raw.replace(/\/\/[^/@\s]*@/, "//");
  }
}

/** Recursively redacts secrets from a decoded response body. */
export function redactValue(value: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_NAME.test(key) ? REDACTED : redactValue(item, secrets);
    }
    return out;
  }
  return value;
}
