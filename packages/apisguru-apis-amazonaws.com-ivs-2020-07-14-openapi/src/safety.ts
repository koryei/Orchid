/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here is written to be linear-time over its input (no nested
 * quantifiers, no backtracking) so a hostile payload can never turn a check
 * into a denial of service.
 */

/** Maximum depth of a JSON payload accepted from a caller or a response. */
export const MAX_DEPTH = 32;

/** Maximum number of values accepted in a single payload. */
export const MAX_NODES = 10_000;

/** Maximum serialized size of a request body, in characters. */
export const MAX_BODY_CHARS = 4 * 1024 * 1024;

/** Message used for every refused prototype-pollution payload. */
export const POLLUTION = "Refusing a prototype-polluting payload";

/** Message used for every refused header value. */
export const HEADER_INJECTION = "Refusing a header value containing control characters";

/** Message used for every oversized or too-deep payload. */
export const PAYLOAD_LIMIT = "Refusing an oversized or too deeply nested payload";

/** Message used for every refused path parameter. */
export const PATH_ESCAPE = "Refusing a path parameter that escapes its segment";

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True when `key` can be used to walk into (or replace) a prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** A fresh object with no prototype, so a key can never shadow an inherited one. */
export function nullProto<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

/** Reads an own property only: inherited values are never consulted. */
export function ownValue<T>(source: object, key: string): T | undefined {
  if (!Object.hasOwn(source, key)) {
    return undefined;
  }
  return (source as Record<string, T>)[key];
}

/**
 * Walks `value` once, refusing dangerous keys, excessive depth and excessive
 * fan-out. Returns the number of values visited.
 *
 * @throws Error when the payload is hostile.
 */
export function assertSafePayload(value: unknown): number {
  let nodes = 0;
  const stack: Array<readonly [unknown, number]> = [[value, 0]];
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    const [current, depth] = frame;
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(PAYLOAD_LIMIT);
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (depth >= MAX_DEPTH) {
      throw new Error(PAYLOAD_LIMIT);
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push([item, depth + 1]);
      }
      continue;
    }
    for (const key of Object.keys(current)) {
      if (isDangerousKey(key)) {
        throw new Error(POLLUTION);
      }
      stack.push([(current as Record<string, unknown>)[key], depth + 1]);
    }
  }
  return nodes;
}

/**
 * Serializes a request body after checking it for hostile keys, depth and size.
 *
 * @throws Error when the body is hostile or too large.
 */
export function stringifyBody(body: unknown): string {
  assertSafePayload(body);
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_CHARS) {
    throw new Error(PAYLOAD_LIMIT);
  }
  return text;
}

const CR = 13;
const LF = 10;
const TAB = 9;
const SPACE = 32;
const DEL = 127;

/** True when `value` contains a control character that could split a header. */
export function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code < SPACE && code !== TAB) || code === DEL) {
      return true;
    }
  }
  return false;
}

/**
 * Validates one header name and value pair.
 *
 * @throws Error when the pair could inject a second header or a body.
 */
export function assertHeader(name: string, value: string): void {
  if (name.length === 0 || hasControlChar(name) || /[()<>@,;:\\"/[\]?={}\s]/i.test(name)) {
    throw new Error(`Refusing an invalid header name: ${sanitizeHeaderName(name)}`);
  }
  if (hasControlChar(value) || value.includes("\r") || value.includes("\n")) {
    throw new Error(HEADER_INJECTION);
  }
}

/** Strips everything but printable characters of a header name, for messages. */
export function sanitizeHeaderName(name: string): string {
  let out = "";
  for (let i = 0; i < name.length && out.length < 64; i += 1) {
    const code = name.charCodeAt(i);
    out += code === CR || code === LF || code === TAB || code < SPACE ? "" : name.charAt(i);
  }
  return out;
}

/** Replaces every occurrence of a secret with a mask, longest secret first. */
export function redact(text: string, secrets: readonly string[]): string {
  const ordered = secrets.filter((s) => s.length > 0).sort((a, b) => b.length - a.length);
  let out = text;
  for (const secret of ordered) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

/**
 * Path parameters are encoded once, so a value is only dangerous when its
 * decoded form still carries a dot segment or a backslash that would let it
 * walk out of its segment.
 *
 * @throws Error when the value would escape its path segment.
 */
export function assertSafePathValue(value: string): void {
  const decoded = decodeOnce(value);
  if (decoded.includes("\\") || hasControlChar(decoded)) {
    throw new Error(PATH_ESCAPE);
  }
  for (const segment of decoded.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error(PATH_ESCAPE);
    }
  }
}

/** Decodes `%XX` escapes once, leaving malformed escapes untouched. */
export function decodeOnce(value: string): string {
  return value.replace(/%([0-9a-fA-F]{2})/g, (_match, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16))
  );
}
