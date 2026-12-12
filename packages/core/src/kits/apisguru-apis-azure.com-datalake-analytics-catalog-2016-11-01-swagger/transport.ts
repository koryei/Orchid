/**
 * Transport of the Azure Data Lake Analytics catalog SDK.
 *
 * Path parameters are rejected when they contain traversal sequences (even
 * percent-encoded), requests are pinned to the configured origin (SSRF),
 * header values reject CRLF injection, request bodies reject
 * prototype-pollution keys and error messages never echo bearer tokens.
 */
import type { Operation } from "./endpoints";
import type {
  ClientOptions,
  FetchLike,
  PathValue,
  PreviewOptions,
  QueryValue,
  RequestOptions,
  TableListOptions,
} from "./types";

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

export const DEFAULT_BASE_URL = "https://azure.local";
export const DEFAULT_API_VERSION = "2016-11-01";
export const JSON_CONTENT_TYPE = "application/json";
export const MAX_RESPONSE_BYTES = 8_388_608;
const MAX_PATH_PARAM_LENGTH = 512;
const MAX_BODY_DEPTH = 8;
const MAX_BODY_NODES = 10_000;
const PROTOTYPE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_OR_SEPARATOR = /[\/\\\u0000-\u001f\u007f]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_VALUE_BREAK = /[\r\n]/;
const HEADER_VALUE_CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const REDACTED = "[REDACTED]";
const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
export const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

/** Everything one request needs beyond the method and path template. */
export interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

const isRetryable = (status: number): boolean =>
  status === 429 || status === 502 || status === 503 || status === 504;

/** Reject CRLF and control characters used for header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (HEADER_VALUE_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (HEADER_VALUE_CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate one path parameter (traversal-proof) and percent-encode it. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter length out of bounds");
  }
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (CONTROL_OR_SEPARATOR.test(decoded) || decoded.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Reject prototype-pollution keys and unbounded request bodies. */
export function assertSafePayload(value: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const current = entry.value;
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error("Payload too large at body");
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error("Payload nesting too deep at body");
    }
    if (current === null || typeof current !== "object" || current instanceof Date) {
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (PROTOTYPE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected at body.${key}`);
      }
      stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
    }
  }
}

/** Remove bearer tokens and known secrets from a message. */
export function redact(text: string, secret: string | undefined): string {
  let out = text.replace(BEARER_PATTERN, `$1${REDACTED}`);
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join(REDACTED);
  }
  return out;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a response body, keeping the raw text for non-JSON error payloads. */
export function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** OData paging, table-list and preview switches of one call. */
export function listQuery(extra?: TableListOptions & PreviewOptions): Record<string, QueryValue> {
  const list = extra ?? {};
  return {
    $filter: list.filter,
    $top: list.top,
    $skip: list.skip,
    $select: list.select,
    $orderby: list.orderby,
    $count: list.count,
    basic: list.basic,
    maxRows: list.maxRows,
    maxColumns: list.maxColumns,
  };
}

function redactError(error: unknown, secret: string | undefined): unknown {
  if (error instanceof ApiError) {
    const message = redact(error.message, secret);
    return message === error.message ? error : new ApiError(message, error.status, error.body);
  }
  if (error instanceof Error) {
    const message = redact(error.message, secret);
    if (message === error.message) {
      return error;
    }
    const clone = new Error(message);
    clone.name = error.name;
    return clone;
  }
  return error;
}

/** Names of the `{placeholders}` of a path template, in order. */
export function templateParamNames(template: string): string[] {
  return (template.match(PATH_PLACEHOLDER) ?? []).map((slot) => slot.slice(1, -1));
}

/**
 * One retrying, token-refreshing HTTP transport shared by every catalog call.
 *
 * Token providers are resolved through a single-flight lock so that concurrent
 * requests never trigger more than one OAuth refresh at a time.
 */
export class CatalogTransport {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenRefresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not embed credentials");
    }
    const resolved = pathTemplate.replace(PATH_PLACEHOLDER, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (CONTROL_CHARS.test(resolved)) {
      throw new Error("Invalid control character in request path");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (PROTOTYPE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected in query: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Dispatch one operation row: read the positional arguments in row order
   * (path parameters, list or preview options, body, `cascade`, call options)
   * and issue the request through the shared retrying transport.
   */
  call(row: Operation, args: readonly unknown[]): Promise<unknown> {
    const shape = row[4];
    const pathParams: Record<string, PathValue> = {};
    let index = 0;
    for (const slot of templateParamNames(row[1])) {
      pathParams[slot] = args[index++] as PathValue;
    }
    const hasList = shape === "L" || shape.endsWith("L");
    const list = hasList ? (args[index++] as (TableListOptions & PreviewOptions) | undefined) : undefined;
    const preview = shape === "PV" ? (args[index++] as PreviewOptions | undefined) : undefined;
    const merged = preview === undefined ? list : { ...list, ...preview };
    let body: unknown;
    let cascade: boolean | undefined;
    if (shape.includes("B")) {
      body = args[index++];
      if (shape === "PBC") {
        cascade = (args[index++] as boolean | undefined) ?? false;
      }
    }
    const options = (args[index] as RequestOptions | undefined) ?? {};
    const query: Record<string, QueryValue> = hasList || shape === "PV" ? listQuery(merged) : {};
    if (cascade !== undefined) {
      query["cascade"] = cascade;
    }
    if (row[5] !== undefined) {
      query["op"] = row[5];
    }
    return this.request(row[0], row[1], { pathParams, query, body, options });
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into one in-flight
   * provider call (single-flight OAuth refresh).
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source !== "function") {
      return source;
    }
    if (this.tokenRefresh !== null) {
      return this.tokenRefresh;
    }
    const pending = (async (): Promise<string> => {
      try {
        return await source();
      } finally {
        this.tokenRefresh = null;
      }
    })();
    this.tokenRefresh = pending;
    return pending;
  }

  /** Send one request with timeouts, abort forwarding and bounded retries. */
  async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (config.body !== undefined) {
      assertSafePayload(config.body);
    }
    let lastError: unknown = null;
    let activeToken: string | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        activeToken = token;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError(
            `Response body exceeds ${this.maxResponseBytes} characters`,
            response.status,
            undefined
          );
        }
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = redactError(error, activeToken);
        if (options.signal?.aborted === true) {
          throw lastError;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}
