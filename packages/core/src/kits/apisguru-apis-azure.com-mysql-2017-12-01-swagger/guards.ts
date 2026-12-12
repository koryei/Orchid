/**
 * Input guards shared by the MySQL SDK client and its MCP server.
 *
 * Every value that reaches the network (path segment, header name or value,
 * JSON body key) or the MCP boundary passes through one of these helpers.
 */

/** Object keys that would rewrite a prototype if they were merged. */
const UNSAFE_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Maximum nesting depth accepted for a request payload. */
const MAX_PAYLOAD_DEPTH = 64;

/** Maximum number of values walked in a request payload. */
const MAX_PAYLOAD_NODES = 100_000;

/** Maximum nesting depth accepted from an MCP caller. */
const MAX_INPUT_DEPTH = 32;

/** Maximum number of values walked in an MCP payload. */
const MAX_INPUT_NODES = 10_000;

/** Maximum length of any single string accepted from an MCP caller. */
const MAX_INPUT_STRING = 4_096;

/** Header names allowed by RFC 7230 `token`. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that would split a header line. */
const HEADER_BREAK = /[\r\n\0]/;

/** True when `key` could mutate a prototype chain. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.includes(key);
}

/** Reject CRLF and NUL characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (HEADER_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Percent-decode repeatedly so double/triple encoding cannot smuggle a segment. */
function fullyDecode(key: string, value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed path parameter encoding: ${key}`);
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

/** Fill `{name}` placeholders of a path template, rejecting traversal values. */
export function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const decoded = fullyDecode(key, value);
    if (decoded === "." || decoded === ".." || /[/\\\0\r\n]/.test(decoded)) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
  });
}

/** Path placeholder names of a template, in order of appearance. */
export function pathParamNames(template: string): readonly string[] {
  return (template.match(/\{([^}]+)\}/g) ?? []).map((token) => token.slice(1, -1));
}

/** Reject prototype-polluting keys, cycles and unbounded nesting in a payload. */
export function assertSafePayload(value: unknown): void {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Request payload too large");
    }
    if (item.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Request payload nested too deeply");
    }
    const current = item.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(current)) {
      if (isUnsafeKey(key)) {
        throw new Error(`Forbidden payload key: ${key}`);
      }
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
}

/**
 * Bound an untrusted MCP payload before Zod walks it: reject excessive
 * nesting, oversized strings and unbounded node counts so a hostile caller
 * cannot exhaust the event loop or the stack.
 */
export function boundedInputError(input: unknown): string | null {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "payload has too many values";
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      return "payload is nested too deeply";
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > MAX_INPUT_STRING) {
        return "payload contains an oversized string";
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_INPUT_NODES) {
        return "payload has too many values";
      }
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(current)) {
      if (isUnsafeKey(key)) {
        return `payload contains an unsafe key: ${key}`;
      }
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
  return null;
}

/** Remove every occurrence of a secret from text headed for a log or an error. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}
