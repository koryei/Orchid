/**
 * Shared primitives of the Compute SDK: path templating, header sanitising,
 * JSON decoding and retry classification. Kept free of any client state so both
 * `client.ts` and `mcp.ts` can reuse them without a cycle.
 */

/** Scalar accepted as a path parameter. */
export type PathValue = string | number;

/** HTTP statuses that are retried with backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const PATH_PARAM_RE = /\{([^}]+)\}/g;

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

/** Names of the `{placeholders}` contained in an OpenAPI path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function encodePathValue(key: string, value: PathValue): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (text === "." || text === ".." || text.includes("/../") || text.startsWith("../")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(text);
}

/** Replace every `{param}` in a path template with its encoded value. */
export function fillPath(template: string, params: Readonly<Record<string, PathValue>>): string {
  return template.replace(PATH_PARAM_RE, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
}

/** Reject header values that would allow CRLF/header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Decode a response body, tolerating empty and non-JSON payloads. */
export function parseBody(text: string, contentType: string | null): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType === null || contentType.includes("json");
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/** Delay before the next attempt: `Retry-After` when present, else linear backoff. */
export function retryAfterDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Promise-based timer used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
