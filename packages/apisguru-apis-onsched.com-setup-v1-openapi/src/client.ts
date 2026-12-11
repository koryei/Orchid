/**
 * Zero-dependency TypeScript SDK for the OnSched Setup API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`).
 * Every operation is described once in the endpoint table; the named helpers
 * and `SDK_ENDPOINTS` are derived from it, which keeps the bundle tiny.
 */

import { SDK_ENDPOINTS, pathParams, type EndpointSpec } from "./endpoints";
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

const BASE = "https://sandbox-api.onsched.com";
const RETRYABLE = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function redactError(error: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (error instanceof Error) {
    error.message = redactSecrets(error.message, secrets);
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
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly baseDelay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.baseDelay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (isBlockedHost(origin.hostname)) {
      throw new Error("Blocked host (SSRF protection)");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== origin.origin) {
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
    const verb = method.toUpperCase();
    const hasBody = params.body !== undefined && verb !== "GET" && verb !== "HEAD";
    const body = hasBody ? sanitizeBody(params.body) : undefined;
    const secrets: (string | undefined)[] = [this.token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      if (options.signal?.aborted) {
        throw lastError ?? new Error(`Request aborted: ${verb} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw error;
        }
        if (attempt < this.retries) {
          await sleep(this.baseDelay * (attempt + 1));
          continue;
        }
        throw redactError(error, secrets);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${verb} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelay * (attempt + 1);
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
