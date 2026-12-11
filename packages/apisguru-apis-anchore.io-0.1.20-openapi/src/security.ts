/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP
 * server.
 *
 * Every value that leaves the process (URL segments, query strings, headers) or
 * enters it (JSON bodies, tool inputs) passes through one of these functions.
 * Each function refuses the attack instead of silently repairing it, so a
 * caller can never observe a half-sanitised value.
 */

/** Maximum number of characters accepted in one path/query/header value. */
export const MAX_INPUT_LENGTH = 8_192;

/** Maximum nesting depth accepted in a request body or tool input. */
export const MAX_DEPTH = 32;

/** Keys that would mutate an object prototype if copied naively. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * True for the keys that can pollute a prototype chain: `__proto__`,
 * `constructor`, `prototype`, and any `*proto*` variant.
 */
export function isPrototypePollutingKey(key: string): boolean {
  const lowered = key.trim().toLowerCase();
  return FORBIDDEN_KEYS.has(lowered) || lowered.includes("proto");
}

/** Throw when a key could pollute a prototype chain. */
export function assertSafeKey(key: string): string {
  if (isPrototypePollutingKey(key)) {
    throw new Error(`Unsafe object key rejected: ${key.slice(0, 40)}`);
  }
  return key;
}

/** True when every surrogate pair is well formed (no lone surrogates). */
export function isWellFormedString(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return false;
    }
  }
  return true;
}

/**
 * True for characters that would break out of a single URL path segment or a
 * header line: C0/C1 controls, space, DEL, backslash, slash, `?`, `#` and `%`
 * (the last one so an already-encoded payload such as `%2e%2e%2f` cannot be
 * decoded a second time upstream).
 */
function isUnsafeCode(code: number): boolean {
  if (code <= 0x20 || code === 0x7f) return true;
  if (code >= 0x80 && code <= 0x9f) return true;
  return code === 0x2f || code === 0x5c || code === 0x3f || code === 0x23 || code === 0x25;
}

/** True when the value contains a CRLF (or bare CR/LF) sequence. */
export function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 0x0d || code === 0x0a || (code < 0x20 && code !== 0x09)) {
      return true;
    }
  }
  return false;
}

/**
 * Validate a path parameter and return its percent-encoded form.
 *
 * Refuses traversal (`..`), separators, encoded separators (`%2f`, `%2e`),
 * absolute or protocol-relative URLs (`https://evil`, `//evil`), control
 * characters and oversized values. A plain digest such as `sha256:abc` is
 * accepted and encoded.
 */
export function sanitizePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter rejected");
  }
  if (raw.length > MAX_INPUT_LENGTH) {
    throw new Error("Oversized path parameter rejected");
  }
  if (raw.includes("..") || raw.includes("://") || raw.startsWith("//")) {
    throw new Error("Unsafe path parameter rejected");
  }
  for (let i = 0; i < raw.length; i += 1) {
    if (isUnsafeCode(raw.charCodeAt(i))) {
      throw new Error("Unsafe path parameter rejected");
    }
  }
  return encodeURIComponent(raw);
}

/** Validate a header value: no CRLF, no controls, bounded length. */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error("Oversized header value rejected");
  }
  return value;
}

/** Validate a header name: RFC 7230 token characters only. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name rejected");
  }
  return name;
}

/**
 * Validate a query-string key.
 *
 * Keys are length-bounded and free of control characters. `__proto__` is
 * deliberately allowed here: it is written through `URLSearchParams`, which
 * stores it as an ordinary search parameter and never assigns it onto an
 * object, so it cannot pollute anything.
 */
export function sanitizeQueryKey(key: string): string {
  if (key.length === 0 || key.length > 256) {
    throw new Error("Invalid query parameter name rejected");
  }
  if (/[\r\n\u0000-\u001f\u007f]/.test(key)) {
    throw new Error("Invalid query parameter name rejected");
  }
  return key;
}

/** Validate a query-string value: bounded, no CRLF, well-formed encoding. */
export function sanitizeQueryValue(value: string): string {
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error("Oversized query parameter rejected");
  }
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in query parameter");
  }
  if (!isWellFormedString(value)) {
    throw new Error("Malformed query parameter encoding rejected");
  }
  return value;
}

/**
 * Reject payloads whose nesting depth exceeds {@link MAX_DEPTH}.
 *
 * Iterative (an explicit stack) so a deeply nested hostile payload cannot blow
 * the JavaScript call stack while being checked.
 */
export function assertMaxDepth(value: unknown, maxDepth: number = MAX_DEPTH): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) break;
    const { node, depth } = entry;
    if (node === null || typeof node !== "object") continue;
    if (depth > maxDepth) {
      throw new Error(`Payload nesting deeper than ${maxDepth} levels rejected`);
    }
    const children: unknown[] = Array.isArray(node) ? [...node] : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
}

/**
 * Deep-copy JSON-like data into null-prototype containers.
 *
 * Prototype-polluting keys are refused, so `__proto__` can neither be copied
 * nor assigned. Depth and node count are bounded to stop oversized payloads.
 */
export function sanitizeJsonValue(value: unknown, maxNodes = 50_000): unknown {
  let nodes = 0;
  const walk = (node: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Oversized payload rejected");
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting deeper than ${MAX_DEPTH} levels rejected`);
    }
    if (node === null || typeof node !== "object") {
      if (typeof node === "number" && !Number.isFinite(node)) {
        throw new Error("Non-finite number rejected");
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((entry) => walk(entry, depth + 1));
    }
    const source = node as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      assertSafeKey(key);
      out[key] = walk(source[key], depth + 1);
    }
    return out;
  };
  return walk(value, 0);
}

/**
 * Linear-time match for the `{name}` path-parameter placeholders.
 *
 * A single left-to-right scan replaces a backtracking regex, so a hostile path
 * template full of unbalanced braces stays O(n).
 */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  let index = 0;
  while (index < path.length) {
    const open = path.indexOf("{", index);
    if (open < 0) break;
    const close = path.indexOf("}", open + 1);
    if (close < 0) break;
    names.push(path.slice(open + 1, close));
    index = close + 1;
  }
  return names;
}

/**
 * Substitute `{name}` placeholders with sanitised path segments.
 *
 * Linear scan again, so an unterminated `{` is just literal text.
 */
export function substitutePathParams(
  template: string,
  values: Readonly<Record<string, string | number | boolean>> | undefined
): string {
  let out = "";
  let index = 0;
  while (index < template.length) {
    const open = template.indexOf("{", index);
    if (open < 0) {
      out += template.slice(index);
      break;
    }
    const close = template.indexOf("}", open + 1);
    if (close < 0) {
      out += template.slice(index);
      break;
    }
    const key = template.slice(open + 1, close);
    const value = values?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    out += template.slice(index, open) + sanitizePathSegment(value);
    index = close + 1;
  }
  return out;
}

/**
 * Remove credential material from a message before it is logged or returned.
 *
 * Bearer tokens, Basic credentials, JWTs and `token=`/`password=` pairs are
 * replaced, so an attacker who can influence an error string cannot use it to
 * read back the caller's secret.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, "Basic [redacted]")
    .replace(/eyJ[A-Za-z0-9._-]{8,}/g, "[redacted]")
    .replace(/((?:token|password|secret|api[_-]?key|credential)\s*[=:]\s*)[^\s&,;"']+/gi, "$1[redacted]");
}
