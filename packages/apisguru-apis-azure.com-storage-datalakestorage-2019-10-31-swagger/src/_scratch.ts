/**
 * Internal request helpers shared by the SDK client.
 */

/** Longest path or filesystem value the SDK accepts. */
const MAX_PATH_LENGTH = 2048;
/** How many times a value may be percent-decoded before it is judged. */
const MAX_DECODE_LAYERS = 3;
/** Deepest structure accepted from an untrusted caller. */
const MAX_INPUT_DEPTH = 32;
/** Most nodes accepted from an untrusted caller. */
const MAX_INPUT_NODES = 10_000;
/** Longest single string accepted from an untrusted caller. */
const MAX_STRING_LENGTH = 65_536;
/** Keys that would rewrite the prototype chain when merged. */
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Rejects header values containing CR/LF or other control characters (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Hides a secret inside a message so credentials never reach logs or error text. */
export function redact(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/** Drops undefined and empty header/query entries. */
export function compact(entries: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Lower-cased plain record of the response headers. */
export function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

/** Decodes percent escapes repeatedly so double-encoded attacks cannot slip through. */
function decodeLayers(value: string): string {
  let current = value;
  for (let layer = 0; layer < MAX_DECODE_LAYERS; layer += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Rejects traversal, control characters and over-long path parameters. */
export function assertSafePath(value: string, label: string): void {
  if (value.length > MAX_PATH_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  const decoded = decodeLayers(value);
  if (/[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (decoded.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  if (/(?:^|[/])\.\.(?:[/]|$)/.test(decoded)) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
}

/** Percent-encodes one required path parameter. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  assertSafePath(value, label);
  if (value.includes("/")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Percent-encodes every segment of a file or directory path. */
export function encodePath(value: string): string {
  const segments = value.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Missing required path parameter: path");
  }
  assertSafePath(value, "path");
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Rejects oversized, deeply nested or prototype-polluting input before it is
 * handed to a schema or merged into an object.
 */
export function assertSafeInput(value: unknown, label = "input"): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error(`Input too large: ${label}`);
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error(`Input nested too deeply: ${label}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new Error(`Input string too long: ${label}`);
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
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution blocked in ${label}: ${key}`);
      }
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
}
