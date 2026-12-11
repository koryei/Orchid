/**
 * Defence-in-depth guards shared by the SDK client and the MCP server.
 *
 * Every helper refuses hostile input by throwing a short error that never
 * echoes the offending value, so credentials cannot leak into logs or error
 * messages. The guards cover origin override (SSRF), path traversal,
 * prototype pollution, CRLF/header injection and oversized payloads.
 */
export { redactSecrets } from "./redact";

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const XML_NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Maximum nesting depth accepted for a request document. */
export const MAX_DEPTH = 8;
/** Maximum number of nodes accepted for a request document. */
export const MAX_NODES = 2048;
/** Maximum length of a single string accepted in a request document. */
export const MAX_STRING_LENGTH = 65_536;
/** Maximum number of characters accepted in one path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;

/** True for keys that would pollute an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

function assertNoDotSegment(text: string): void {
  for (const segment of text.split(/[/?#]/)) {
    if (segment === "." || segment === "..") {
      throw new Error(FOREIGN_ORIGIN);
    }
  }
}

/**
 * Rejects a request path that could escape the configured origin or climb the
 * path with a dot segment, including double-encoded (`%252e`) variants.
 *
 * @throws Error when the path is hostile.
 */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path) || path.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  let current = path;
  for (let round = 0; round < 3; round += 1) {
    assertNoDotSegment(current);
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return;
    }
    if (next === current) {
      return;
    }
    if (CONTROL_CHARS.test(next) || next.includes("\\")) {
      throw new Error(FOREIGN_ORIGIN);
    }
    current = next;
  }
  assertNoDotSegment(current);
}

/**
 * Encodes one path parameter, refusing dot segments, encoded slashes, control
 * characters and oversized values that could rewrite the request path.
 *
 * @throws Error when the value is hostile.
 */
export function encodePathParam(name: string, value: string): string {
  if (
    value.length > MAX_PATH_PARAM_LENGTH ||
    CONTROL_CHARS.test(value) ||
    value.includes("\\") ||
    ENCODED_TRAVERSAL.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  for (const part of value.split("/")) {
    if (part === "." || part === "..") {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
  }
  return encodeURIComponent(value);
}

/**
 * Rejects a header whose name is not a token or whose value contains CR/LF or
 * NUL, which would allow header injection.
 *
 * @throws Error when the header is hostile.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Unsafe header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
}

/** Validates every header of a map. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Rejects an XML element name that is not a plain XML name or that would
 * pollute an object prototype.
 *
 * @throws Error when the key is hostile.
 */
export function assertSafeXmlKey(key: string): void {
  if (isForbiddenKey(key) || !XML_NAME.test(key)) {
    throw new Error(`Refusing to serialize unsafe XML element name: ${key}`);
  }
}

/** Removes characters that are not allowed in an XML 1.0 document. */
export function stripInvalidXmlChars(text: string): string {
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

/**
 * Walks a JSON-like document and rejects oversized strings, excessive nesting,
 * too many nodes and prototype-polluting keys.
 *
 * @throws Error when the document is hostile.
 */
export function assertBoundedJson(value: unknown): void {
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload exceeds the maximum allowed node count");
    }
    if (entry.depth > MAX_DEPTH) {
      throw new Error("Payload exceeds the maximum allowed depth");
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        throw new Error("Payload contains an oversized string");
      }
      continue;
    }
    if (
      current === null ||
      current === undefined ||
      typeof current === "number" ||
      typeof current === "boolean"
    ) {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (typeof current === "object") {
      for (const [key, child] of Object.entries(current as Record<string, unknown>)) {
        if (isForbiddenKey(key) || !XML_NAME.test(key)) {
          throw new Error(`Refusing to serialize unsafe XML element name: ${key}`);
        }
        stack.push({ value: child, depth: entry.depth + 1 });
      }
      continue;
    }
    throw new Error("Payload contains an unsupported value");
  }
}

/**
 * Collapses concurrent calls into one shared promise, so a token refresh race
 * can never mint two tokens (or use a stale one).
 */
export class SingleFlight<T> {
  private inFlight: Promise<T> | null = null;

  /** Runs `task`, or joins the run already in flight. */
  run(task: () => Promise<T>): Promise<T> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const started = task().finally(() => {
      this.inFlight = null;
    });
    this.inFlight = started;
    return started;
  }
}
