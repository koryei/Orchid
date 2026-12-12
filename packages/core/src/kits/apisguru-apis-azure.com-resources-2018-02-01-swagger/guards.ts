/**
 * Path, payload, header and retry helpers shared by the Azure Resource
 * Management (2018-02-01) SDK. Everything here is pure and allocation-light so
 * the generated client stays small.
 */

/** Traversal markers, backslashes, control characters and encoded separators. */
const UNSAFE_PATH_SEQUENCE = /\.\.|\\|[\u0000-\u001f\u007f]|%(?:2e|2f|5c|00|0a|0d)/i;

/** Prototype-pollution keys refused anywhere inside a request payload. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request payload. */
export const MAX_DEPTH = 32;

const FORWARD_SLASH = 47;

/** A path template split into literal parts and parameter names once. */
interface CompiledPath {
  readonly parts: readonly string[];
  readonly keys: readonly string[];
}

const PATH_CACHE = new Map<string, CompiledPath>();

/** Splits `{name}` placeholders out of a template, caching the result. */
export function compilePath(template: string): CompiledPath {
  const cached = PATH_CACHE.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const parts: string[] = [];
  const keys: string[] = [];
  let start = 0;
  for (;;) {
    const open = template.indexOf("{", start);
    if (open < 0) {
      break;
    }
    const close = template.indexOf("}", open);
    if (close < 0) {
      break;
    }
    parts.push(template.slice(start, open));
    keys.push(template.slice(open + 1, close));
    start = close + 1;
  }
  parts.push(template.slice(start));
  const compiled: CompiledPath = { parts, keys };
  PATH_CACHE.set(template, compiled);
  return compiled;
}

/** Collapses duplicate separators only when they can occur, then forces a leading slash. */
export function normalizePath(path: string): string {
  const collapsed = path.indexOf("//") < 0 ? path : path.replace(/\/{2,}/g, "/");
  return collapsed.charCodeAt(0) === FORWARD_SLASH ? collapsed : `/${collapsed}`;
}

/** Encodes one path segment, refusing traversal, control characters and encoded separators. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE_PATH_SEQUENCE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (raw.indexOf("/") < 0) {
    return encodeURIComponent(raw);
  }
  return raw.split("/").map(encodeURIComponent).join("/");
}

/** Substitutes every `{name}` of a template from `params`. */
export function buildPath(template: string, params: Record<string, string>): string {
  const { parts, keys } = compilePath(template);
  let resolved = parts[0] ?? "";
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index] as string;
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    resolved += sanitizePathParam(value) + (parts[index + 1] ?? "");
  }
  return normalizePath(resolved);
}

/** Error thrown for non-2xx responses, timeouts and malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Rejects prototype-polluting payloads and absurdly nested documents.
 * Iterative on purpose: a deeply nested hostile payload cannot overflow the stack.
 */
export function assertSafePayload(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  const nodes: unknown[] = [value];
  const depths: number[] = [0];
  while (nodes.length > 0) {
    const node = nodes.pop();
    const depth = depths.pop() as number;
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    const nextDepth = depth + 1;
    if (Array.isArray(node)) {
      for (const item of node) {
        nodes.push(item);
        depths.push(nextDepth);
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      nodes.push((node as Record<string, unknown>)[key]);
      depths.push(nextDepth);
    }
  }
}

/** Rejects header names/values that could smuggle a second header line. */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || /[^\w!#$%&'*+.^`|~-]/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Strips credentials so they can never reach an error message or a log. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer|Basic)\s+[^\s"',;]+/gi, "$1 <redacted>")
    .replace(/(access_token=)[^&"\s]+/gi, "$1<redacted>");
}

/** Requires a non-empty string, otherwise throws `<name> is required`. */
export function requireValue(name: string, value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parses a Retry-After header value expressed either in seconds or as an HTTP date. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

/** Appends one `$key=value` query pair without allocating an intermediate object. */
export function appendQuery(url: string, key: string, value: unknown): string {
  const kind = typeof value;
  if (kind !== "string" && kind !== "number" && kind !== "boolean") {
    return url;
  }
  if (kind === "string" && (value as string).length === 0) {
    return url;
  }
  return url + "&$" + key + "=" + encodeURIComponent(String(value));
}
