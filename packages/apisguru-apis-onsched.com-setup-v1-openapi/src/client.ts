/**
 * Zero-dependency TypeScript SDK for the OnSched Setup API
 * (`apisguru-apis-onsched.com-setup-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in {@link ENDPOINT_TABLE}; the named
 * helpers and {@link SDK_ENDPOINTS} are derived from it.
 */

import { ENDPOINT_TABLE, SDK_ENDPOINTS, pathParams, type EndpointSpec } from "./endpoints";
import {
  encodePathValue,
  isBlockedHost,
  redactSecrets,
  sanitizeBody,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryEntries,
} from "./security";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Arbitrary JSON payload accepted or returned by the API. */
export type JsonValue = JsonObject | JsonValue[] | string | number | boolean | null;

/** JSON object with string keys. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Request body accepted by the SDK (any JSON-serialisable value). */
export type RequestBody = unknown;

/** Per-operation parameter bag: path params, query params and body. */
export interface OperationParams {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://sandbox-api.onsched.com";
const RETRYABLE = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Strip known secrets from an error message while preserving the error type. */
function redactError(error: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (error instanceof Error) {
    const redacted = redactSecrets(error.message, secrets);
    if (redacted !== error.message) {
      error.message = redacted;
    }
  }
  return error;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, values: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = values?.[rawName];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    return encodePathValue(rawName, value);
  });
}

/** Typed client for the OnSched Setup API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const originUrl = new URL(base);
    if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${originUrl.protocol}`);
    }
    if (isBlockedHost(originUrl.hostname)) {
      throw new Error("Blocked host (SSRF protection)");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== originUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of sanitizeQueryEntries(query ?? {})) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Execute any operation in {@link SDK_ENDPOINTS}. */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, params.path);
    const url = this.buildUrl(path, params.query);
    const upperMethod = method.toUpperCase();
    const hasBody = params.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
    const body = hasBody ? sanitizeBody(params.body) : undefined;
    return this.request<T>(upperMethod, path, url, body, options);
  }

  /** One request with retries, timeouts and secret-free error reporting. */
  private async request<T>(
    method: string,
    path: string,
    url: URL,
    body: RequestBody,
    options: RequestOptions
  ): Promise<T> {
    const secrets: (string | undefined)[] = [this.accessToken];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw lastError ?? new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw redactError(error, secrets);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Named helpers installed on the prototype from the endpoint table. */
export interface OrchidClient {
  listAppointments(query?: Record<string, QueryValue>, options?: RequestOptions): Promise<JsonObject>;
  getCompany(options?: RequestOptions): Promise<JsonObject>;
  getCustomer(id: PathValue): Promise<JsonObject>;
  deleteBusinessUser(id: PathValue): Promise<unknown>;
  getEmailTemplate(templateName: PathValue): Promise<JsonObject>;
  listLocations(query?: Record<string, QueryValue>, options?: RequestOptions): Promise<JsonObject>;
  createLocation(
    body: RequestBody,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getLocation(id: PathValue, options?: RequestOptions): Promise<JsonObject>;
  updateLocation(
    id: PathValue,
    body: RequestBody,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getResource(id: PathValue, query?: Record<string, QueryValue>): Promise<JsonObject>;
  getService(id: PathValue): Promise<JsonObject>;
}

type NamedMethod = (this: OrchidClient, ...args: unknown[]) => unknown;

function isRequestOptions(value: unknown): value is RequestOptions {
  return typeof value === "object" && value !== null && "signal" in value;
}

function namedMethod(endpoint: EndpointSpec): NamedMethod {
  const placeholders = pathParams(endpoint.path);
  const acceptsBody = endpoint.method !== "GET" && endpoint.method !== "HEAD";
  return function (this: OrchidClient, ...args: unknown[]): unknown {
    const path: Record<string, PathValue> = {};
    for (let index = 0; index < placeholders.length; index += 1) {
      path[placeholders[index] ?? ""] = args[index] as PathValue;
    }
    let cursor = placeholders.length;
    const params: OperationParams = { path };
    if (acceptsBody && cursor < args.length) {
      params.body = args[cursor];
      cursor += 1;
    }
    const candidate = args[cursor];
    if (candidate !== undefined && !isRequestOptions(candidate)) {
      params.query = candidate as Record<string, QueryValue>;
      cursor += 1;
    }
    return this.call(endpoint.method, endpoint.path, params, (args[cursor] ?? {}) as RequestOptions);
  };
}

const NAMED = OrchidClient.prototype as unknown as Record<string, NamedMethod>;
for (const endpoint of SDK_ENDPOINTS) {
  NAMED[endpoint.operationId] = namedMethod(endpoint);
}

/** Raw table rows, exported for audit tooling. */
export const ENDPOINT_ROWS: readonly string[] = ENDPOINT_TABLE;
