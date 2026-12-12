/**
 * Zero-dependency TypeScript SDK for the Azure API Management Products API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The operation table lives in `./rows`, the hardening primitives in
 * `./security` and the retry helpers in `./http`; this module wires them into
 * one generic request function plus a table-driven client.
 */

import {
  DEFAULT_BASE_DELAY_MS,
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  RETRYABLE_STATUS,
  TimeoutError,
  isAborted,
  retryDelay,
  sleepWithSignal,
} from "./http";
import {
  SecurityError,
  assertSafeBodySize,
  assertSafeJson,
  assertSafeUrl,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "./security";
import { OPERATION_SPECS, QUERY_ALIAS, type Operation, templateFor } from "./rows";
import type { EndpointSpec, FetchLike, QueryValue, TokenProvider } from "./types";
import type { AnyParams, AnyResult, ApiMethod, ClientOptions, RequestOptions } from "./params";

export { OPERATIONS, OPERATION_SPECS, SDK_ENDPOINTS, methodName, type Operation, type Row } from "./rows";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const UNSAFE_PATH = /\\|\/\//;

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management Products API.
 *
 * @example
 * const client = new ProductClient({ subscriptionId, accessToken });
 * const page = await client.productListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class ProductClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly refreshTokenFn: TokenProvider | undefined;
  private readonly refreshOnStatus: ReadonlySet<number>;
  private readonly apiVersion: string;
  private readonly defaultQuery: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyDepth: number;
  private readonly fetchFn: FetchLike;
  private accessToken: string | undefined;
  private refreshInFlight: Promise<string> | null = null;
  private basePrefix: string | null = null;
  private cachedHeaders: Record<string, string> | null = null;
  private cachedHeadersToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.refreshTokenFn = options.refreshToken;
    this.refreshOnStatus = new Set<number>(options.refreshOnStatus ?? [401]);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultQuery = `api-version=${encodeURIComponent(this.apiVersion)}`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxBodyDepth = options.maxBodyDepth ?? 32;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const slots = this as unknown as Record<string, ApiMethod>;
    for (const operation of OPERATION_SPECS) {
      slots[operation.methodKey] = (params: AnyParams, requestOptions?: RequestOptions) =>
        this.invoke(operation, params, requestOptions);
    }
  }

  /** Currently held bearer token, if any. */
  get currentToken(): string | undefined {
    return this.accessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = assertSafeUrl(this.baseUrl, path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    const compiled = templateFor(template);
    const segments = compiled.segments;
    const names = compiled.names;
    let out = segments[0] === undefined ? "" : segments[0];
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i] as string;
      const value = values[name];
      const next = segments[i + 1];
      out +=
        (value === undefined ? `{${name}}` : sanitizePathSegment(name, value)) +
        (next === undefined ? "" : next);
    }
    return out;
  }

  /**
   * Obtain a token through the refresh hook, collapsing every concurrent
   * caller onto a single in-flight refresh (OAuth refresh mutex).
   */
  async refreshAccessToken(): Promise<string> {
    if (this.refreshTokenFn === undefined) {
      return this.accessToken ?? "";
    }
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const pending = Promise.resolve(this.refreshTokenFn()).then((token) => {
      this.accessToken = token;
      return token;
    });
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      if (this.refreshInFlight === pending) {
        this.refreshInFlight = null;
      }
    }
  }

  /** Resolve (once) and validate the configured base URL prefix. */
  private prefix(): string {
    const cached = this.basePrefix;
    if (cached !== null) {
      return cached;
    }
    const raw = this.baseUrl;
    const normalized = raw.endsWith("/") ? raw.slice(0, -1) : raw;
    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      throw new SecurityError("URL_INVALID", "Invalid URL");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new SecurityError("URL_PROTOCOL", `Unsupported protocol ${parsed.protocol}`);
    }
    if (parsed.username || parsed.password) {
      throw new SecurityError("URL_CREDENTIALS", "Embedded credentials");
    }
    this.basePrefix = normalized;
    return normalized;
  }

  /** Assemble the request URL, rejecting unsafe path sequences. */
  private requestUrl(path: string, query: string): string {
    const relative = path.charCodeAt(0) === 47 ? path : `/${path}`;
    if (UNSAFE_PATH.test(relative)) {
      throw new SecurityError("URL_PATH", "unsafe sequence in endpoint path");
    }
    const base = this.prefix();
    return query.length === 0 ? `${base}${relative}` : `${base}${relative}?${query}`;
  }

  private async invoke(
    operation: Operation,
    params: AnyParams,
    requestOptions: RequestOptions | undefined
  ): Promise<AnyResult> {
    const source = params as unknown as Record<string, unknown>;
    if (operation.ifMatchRequired && source["ifMatch"] === undefined) {
      throw new Error(`If-Match header is required for ${operation.operationId}`);
    }
    const segments = operation.segments;
    const names = operation.names;
    let path = segments[0] === undefined ? "" : segments[0];
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i] as string;
      const raw = source[name];
      const value = raw === undefined && name === "subscriptionId" ? this.subscriptionId : raw;
      const next = segments[i + 1];
      path +=
        (value === undefined ? `{${name}}` : sanitizePathSegment(name, String(value))) +
        (next === undefined ? "" : next);
    }

    const apiVersion = source["apiVersion"];
    let query =
      apiVersion === undefined
        ? this.defaultQuery
        : `api-version=${encodeURIComponent(String(apiVersion))}`;
    let extraHeaders: Record<string, string> | undefined;
    const keys = Object.keys(params);
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i] as string;
      const value = source[key];
      if (value === undefined || key === "body" || key === "apiVersion") {
        continue;
      }
      if (key === "ifMatch") {
        if (typeof value === "string") {
          extraHeaders ??= {};
          extraHeaders["If-Match"] = value;
        }
      } else if (!operation.paramNames.has(key) && value !== null && value !== "") {
        const alias = QUERY_ALIAS[key];
        const pair = `${encodeURIComponent(alias === undefined ? key : alias)}=${encodeURIComponent(String(value))}`;
        query = query.length === 0 ? pair : `${query}&${pair}`;
      }
    }

    return this.request(operation.method, path, query, extraHeaders, source["body"], requestOptions);
  }

  /** Merge the configured headers, per-call headers and the bearer token. */
  private buildHeaders(extra: Record<string, string> | undefined): Record<string, string> {
    const token = this.accessToken;
    if (extra === undefined) {
      const cached = this.cachedHeaders;
      if (cached !== null && this.cachedHeadersToken === token) {
        return cached;
      }
    }
    const headers: Record<string, string> = {};
    const configured = this.headers;
    for (const key in configured) {
      headers[sanitizeHeaderValue(key).toLowerCase()] = sanitizeHeaderValue(configured[key] as string);
    }
    headers["accept"] = "application/json";
    if (extra !== undefined) {
      for (const key in extra) {
        headers[sanitizeHeaderValue(key).toLowerCase()] = sanitizeHeaderValue(extra[key] as string);
      }
    }
    if (token !== undefined) {
      headers["authorization"] = `Bearer ${sanitizeHeaderValue(token)}`;
    }
    if (extra === undefined) {
      this.cachedHeaders = headers;
      this.cachedHeadersToken = token;
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: string,
    extraHeaders: Record<string, string> | undefined,
    bodyInput: unknown,
    requestOptions: RequestOptions | undefined
  ): Promise<T> {
    const url = this.requestUrl(path, query);
    const callerSignal = requestOptions === undefined ? undefined : requestOptions.signal;
    if (isAborted(callerSignal)) {
      throw new Error(`Request aborted: ${method} ${path}`);
    }
    const maxRetries = this.maxRetries;
    const timeoutMs = this.timeoutMs;
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const signal = controller.signal;
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const forwardAbort = callerSignal === undefined ? null : (): void => controller.abort();
      if (forwardAbort !== null && callerSignal !== undefined) {
        callerSignal.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        if (callerSignal !== undefined && callerSignal.aborted) {
          controller.abort();
        }
        let headers = this.buildHeaders(extraHeaders);
        let body: string | undefined;
        if (bodyInput !== undefined) {
          assertSafeJson(bodyInput, this.maxBodyDepth);
          headers = { ...headers, "content-type": "application/json" };
          body = JSON.stringify(bodyInput);
          assertSafeBodySize(body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return (parsed === undefined
            ? { status: response.status, etag: response.headers.get("ETag") }
            : parsed) as T;
        }
        const status = response.status;
        if (!refreshed && this.refreshTokenFn !== undefined && this.refreshOnStatus.has(status)) {
          refreshed = true;
          await this.refreshAccessToken();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(status) && attempt < maxRetries) {
          await sleepWithSignal(
            retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs),
            callerSignal
          );
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (timedOut && !isAborted(callerSignal)) {
          lastError = new TimeoutError(timeoutMs);
          if (attempt < maxRetries) {
            await sleepWithSignal(this.baseDelayMs * (attempt + 1), callerSignal);
            continue;
          }
          throw lastError;
        }
        if (error instanceof ApiError || error instanceof SecurityError || isAborted(callerSignal)) {
          throw error;
        }
        lastError = error;
        if (attempt < maxRetries) {
          await sleepWithSignal(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        if (forwardAbort !== null && callerSignal !== undefined) {
          callerSignal.removeEventListener("abort", forwardAbort);
        }
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Backwards-compatible alias of {@link ProductClient}. */
export const OrchidClient = ProductClient;
/** Instance type of {@link ProductClient}. */
export type OrchidClient = ProductClient;

/** Convenience factory mirroring `new ProductClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductClient {
  return new ProductClient(options);
}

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

/** Typed method surface generated from the operation table. */
export interface ProductClient {
  productListByService: ApiMethod;
  productDelete: ApiMethod;
  productGet: ApiMethod;
  productGetEntityTag: ApiMethod;
  productUpdate: ApiMethod;
  productCreateOrUpdate: ApiMethod;
  productApiListByProduct: ApiMethod;
  productApiDelete: ApiMethod;
  productApiCheckEntityExists: ApiMethod;
  productApiCreateOrUpdate: ApiMethod;
  productGroupListByProduct: ApiMethod;
  productGroupDelete: ApiMethod;
  productGroupCheckEntityExists: ApiMethod;
  productGroupCreateOrUpdate: ApiMethod;
  productPolicyListByProduct: ApiMethod;
  productPolicyDelete: ApiMethod;
  productPolicyGet: ApiMethod;
  productPolicyGetEntityTag: ApiMethod;
  productPolicyCreateOrUpdate: ApiMethod;
  productSubscriptionsList: ApiMethod;
  tagListByProduct: ApiMethod;
  tagDetachFromProduct: ApiMethod;
  tagGetByProduct: ApiMethod;
  tagGetEntityStateByProduct: ApiMethod;
  tagAssignToProduct: ApiMethod;
}

export type { EndpointSpec };
