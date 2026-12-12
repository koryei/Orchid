/**
 * Hostile-input guards shared by the Spotify SDK transport and its MCP server.
 *
 * Everything here treats its argument as untrusted: path parameters are
 * traversal-checked after repeated percent-decoding, header names and values
 * are control-character checked, JSON payloads are depth/node/key checked
 * against prototype pollution, and secrets are scrubbed from error text.
 */

/** JSON primitive value. */
export type JsonPrimitive = string | number | boolean | null;

/** Arbitrary JSON object. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Arbitrary JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

/** Decoded response body; `undefined` for empty (204) responses. */
export type Json = JsonValue | undefined;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Parameter bag accepted by every operation method. */
export type Params = Readonly<Record<string, QueryValue>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Low-level description of one API call. */
export interface OperationRequest {
  readonly method: string;
  readonly path: string;
  readonly params?: Params;
  readonly body?: JsonValue;
  readonly contentType?: string;
  readonly options?: RequestOptions;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const MAX_DEPTH = 64;
const MAX_NODES = 200_000;
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Replaces every occurrence of the bearer token with a placeholder. */
export function redact(text: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? text : text.split(secret).join("[REDACTED]");
}

/** Sets a header after rejecting non-token names and CRLF/NUL values. */
export function setHeader(headers: Record<string, string>, name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.replace(CONTROL, "?")}`);
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  headers[name] = value;
}

/** Decode repeatedly so double- and triple-encoded traversal payloads cannot slip through. */
export function decode(value: string): string {
  let current = value;
  for (let round = 0; round < 3 && /%[\da-f]{2}/i.test(current); round += 1) {
    try {
      current = decodeURIComponent(current);
    } catch {
      break;
    }
  }
  return current;
}

/**
 * Iteratively reject JSON that is too deep, too large, or carries prototype-polluting keys.
 * Iterative on purpose: a recursive walk would itself be a stack-overflow denial of service.
 */
export function assertSafeJson(root: unknown): void {
  const stack: [unknown, number][] = [[root, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const [node, depth] = stack.pop() as [unknown, number];
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("JSON payload has too many values");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("JSON payload is nested too deeply");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push([item, depth + 1]);
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (UNSAFE_KEYS.includes(key)) {
          throw new Error(`Unsafe JSON key "${key}"`);
        }
        stack.push([value, depth + 1]);
      }
    }
  }
}

/** Parses a response body, preserving non-JSON error payloads as raw text. */
export function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}
