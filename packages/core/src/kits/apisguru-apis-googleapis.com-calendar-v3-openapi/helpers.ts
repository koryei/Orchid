/**
 * Small request helpers of the Google Calendar SDK engine: header validation,
 * body parsing, path expansion and query serialisation.
 */
import { exceedsDepth, hasControlChars, redactSecrets } from "./security";
import { PATH_PARAM } from "./routes";
import type { QueryValue } from "./params";

/** Statuses worth retrying: throttling plus transient server failures. */
export const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Maximum accepted response body size in bytes. */
export const LIMIT = 8 * 1024 * 1024;

/** API root of the OpenAPI document. */
export const BASE = "https://www.googleapis.com/calendar/v3";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Rejects empty or separator-bearing header names. */
export function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || !/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Rejects CRLF sequences that would split a header. */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parses a JSON body, keeping the raw text for non-JSON error payloads. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  if (exceedsDepth(parsed)) {
    throw new ApiError("Response payload nesting too deep", ok ? 200 : 0, undefined);
  }
  return parsed;
}

/** Expands `{name}` placeholders with URL-encoded values, in template order. */
export function fillPath(path: string, values: readonly string[]): string {
  let index = 0;
  return path.replace(PATH_PARAM, (_match: string, name: string): string => {
    const value = values[index++];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (hasControlChars(value)) {
      throw new Error(`Invalid control character in path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Appends query parameters, repeating array values and dropping empty ones. */
export function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (hasControlChars(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    const values: readonly (string | number | boolean)[] =
      typeof value === "object" ? value : [value as string | number | boolean];
    for (const item of values) {
      const text = String(item);
      if (hasControlChars(text)) {
        throw new Error(`Invalid control character in query parameter: ${key}`);
      }
      url.searchParams.append(key, text);
    }
  }
}
