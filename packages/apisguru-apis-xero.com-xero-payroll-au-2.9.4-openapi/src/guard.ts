/**
 * Shared hostile-input guards: prototype-pollution / depth / size limits and
 * secret redaction. Used by both the SDK client and the MCP server so that no
 * untrusted payload can poison a prototype, blow the stack, or leak a token.
 */

/** Maximum object nesting accepted from a caller or an MCP tool input. */
export const MAX_DEPTH = 32;
/** Maximum number of values (nodes) walked in one payload. */
export const MAX_NODES = 20_000;
/** Maximum length of a single string value. */
export const MAX_STRING = 65_536;

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

/** Whether a key name can rewrite an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN.has(key);
}

/**
 * Reject a payload that is too deep, too large, contains a prototype-poisoning
 * key, or holds a non-plain object. Throws before any parser can recurse into
 * the hostile value.
 */
export function assertSafe(value: unknown, label = "payload"): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Unsafe ${label}: too many values`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Unsafe ${label}: nesting too deep`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        throw new Error(`Unsafe ${label}: string too long`);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    const proto = Object.getPrototypeOf(node) as unknown;
    if (proto !== Object.prototype && proto !== null) {
      throw new Error(`Unsafe ${label}: non-plain object`);
    }
    for (const [key, child] of Object.entries(node)) {
      if (FORBIDDEN.has(key)) {
        throw new Error(`Unsafe ${label}: forbidden key ${key}`);
      }
      walk(child, depth + 1);
    }
  };
  walk(value, 0);
}

const SECRET_KEY =
  /^(?:access[-_]?token|refresh[-_]?token|id[-_]?token|token|secret|client[-_]?secret|password|authorization|api[-_]?key|cookie)$/i;

const SECRETS: readonly (readonly [RegExp, string])[] = [
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED]"],
  [
    /("?(?:access_token|refresh_token|id_token|token|secret|password|authorization|api[-_]?key)"?\s*[:=]\s*"?)[^"\s,}&]+/gi,
    "$1[REDACTED]",
  ],
];

/** Mask credential-looking substrings so errors and logs never carry a token. */
export function redact(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRETS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Recursively redact every string in a JSON-like value, masking secret keys. */
export function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    return redact(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN.has(key)) {
        continue;
      }
      out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redactValue(child);
    }
    return out;
  }
  return value;
}
