/**
 * Zero-dependency TypeScript SDK for the Apideck Proxy API
 * (`apisguru-apis-apideck.com-proxy-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/proxy", operationId: "deleteProxy" },
  { method: "GET", path: "/proxy", operationId: "getProxy" },
  { method: "OPTIONS", path: "/proxy", operationId: "optionsProxy" },
  { method: "PATCH", path: "/proxy", operationId: "patchProxy" },
  { method: "POST", path: "/proxy", operationId: "postProxy" },
  { method: "PUT", path: "/proxy", operationId: "putProxy" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON value produced by the proxy. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** JSON object shape shared by the loosely typed proxy payloads. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Request body accepted by `PATCH`, `POST` and `PUT /proxy`. */
export type ProxyBody = JsonObject | readonly JsonValue[] | string | number | boolean | null;

/** Parsed proxy response. */
export interface ProxyResult {
  /** Upstream HTTP status code. */
  readonly status: number;
  /** `x-apideck-request-id` when the proxy returns one. */
  readonly requestId: string | null;
  /** Parsed JSON body, raw text for non-JSON bodies, or `undefined` when empty. */
  readonly data: JsonValue | undefined;
}

/** Per-call parameters shared by every proxy operation. */
export interface ProxyCallParams {
  /** Downstream URL forwarded by the proxy (`x-apideck-downstream-url`). */
  readonly downstreamUrl: string;
  /** Downstream method override (`x-apideck-downstream-method`). */
  readonly downstreamMethod?: string;
  /** Downstream authorization header (`x-apideck-downstream-authorization`). */
  readonly downstreamAuthorization?: string;
  /** Service id override (`x-apideck-service-id`). */
  readonly serviceId?: string;
  /** Consumer id override (`x-apideck-consumer-id`). */
  readonly consumerId?: string;
  /** Application id override (`x-apideck-app-id`). */
  readonly appId?: string;
  /** Body forwarded to the downstream service (`PATCH`/`POST`/`PUT` only). */
  readonly body?: ProxyBody;
  /** Extra headers forwarded verbatim to the proxy. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
}

/** Per-call parameters for operations without a request body. */
export type ProxyReadParams = Omit<ProxyCallParams, "body">;

/** Per-call parameters for operations with a request body. */
export type ProxyWriteParams = ProxyCallParams & { readonly body?: ProxyBody };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
  /** Default service id sent as `x-apideck-service-id`. */
  serviceId?: string;
  /** Default downstream authorization sent as `x-apideck-downstream-authorization`. */
  downstreamAuthorization?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000, matching the proxy limit). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue | undefined;

  constructor(message: string, status: number, body: JsonValue | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const PROXY_PATH = "/proxy";
const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BODY_METHODS = new Set<string>(["PATCH", "POST", "PUT"]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Validate a downstream URL so only absolute HTTP(S) targets can be proxied. */
export function validateDownstreamUrl(raw: string): string {
  const value = sanitizeHeaderValue(raw);
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid downstream URL: ${value}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported downstream protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Downstream URL must not embed credentials");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

function isJsonObject(value: ProxyBody): value is JsonObject | readonly JsonValue[] {
  return typeof value === "object" && value !== null;
}

/**
 * Typed client for the Apideck Proxy API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const result = await client.getProxy({ downstreamUrl: "https://api.close.com/api/v1/lead" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly appId: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly downstreamAuthorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.appId = options.appId;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.downstreamAuthorization = options.downstreamAuthorization;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build the proxy URL for this client. */
  buildUrl(path: string = PROXY_PATH): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  /** `DELETE /proxy` — proxies a downstream DELETE request. */
  async deleteProxy(params: ProxyReadParams): Promise<ProxyResult> {
    return this.call("DELETE", params);
  }

  /** `GET /proxy` — proxies a downstream GET request. */
  async getProxy(params: ProxyReadParams): Promise<ProxyResult> {
    return this.call("GET", params);
  }

  /** `OPTIONS /proxy` — proxies a downstream OPTIONS request. */
  async optionsProxy(params: ProxyReadParams): Promise<ProxyResult> {
    return this.call("OPTIONS", params);
  }

  /** `PATCH /proxy` — proxies a downstream PATCH request. */
  async patchProxy(params: ProxyWriteParams): Promise<ProxyResult> {
    return this.call("PATCH", params);
  }

  /** `POST /proxy` — proxies a downstream POST request. */
  async postProxy(params: ProxyWriteParams): Promise<ProxyResult> {
    return this.call("POST", params);
  }

  /** `PUT /proxy` — proxies a downstream PUT request. */
  async putProxy(params: ProxyWriteParams): Promise<ProxyResult> {
    return this.call("PUT", params);
  }

  private buildHeaders(method: string, params: ProxyCallParams): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(params.headers ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
    }
    const appId = params.appId ?? this.appId;
    if (appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(appId));
    }
    const consumerId = params.consumerId ?? this.consumerId;
    if (consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(consumerId));
    }
    const serviceId = params.serviceId ?? this.serviceId;
    if (serviceId !== undefined) {
      headers.set("x-apideck-service-id", sanitizeHeaderValue(serviceId));
    }
    headers.set("x-apideck-downstream-url", validateDownstreamUrl(params.downstreamUrl));
    if (params.downstreamMethod !== undefined) {
      headers.set("x-apideck-downstream-method", sanitizeHeaderValue(params.downstreamMethod));
    }
    const downstreamAuth = params.downstreamAuthorization ?? this.downstreamAuthorization;
    if (downstreamAuth !== undefined) {
      headers.set("x-apideck-downstream-authorization", sanitizeHeaderValue(downstreamAuth));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    headers.set("Accept", "application/json");
    if (BODY_METHODS.has(method)) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private serializeBody(method: string, body: ProxyBody | undefined): string | undefined {
    if (body === undefined) {
      return undefined;
    }
    if (!BODY_METHODS.has(method)) {
      throw new Error(`Request body is not supported for ${method} ${PROXY_PATH}`);
    }
    if (typeof body === "string") {
      return body;
    }
    return JSON.stringify(isJsonObject(body) ? body : String(body));
  }

  private async call(method: string, params: ProxyCallParams): Promise<ProxyResult> {
    const url = this.buildUrl();
    const headers = this.buildHeaders(method, params);
    const payload = this.serializeBody(method, params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return {
            status: response.status,
            requestId: response.headers.get("x-apideck-request-id"),
            data: parseBody(text),
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (timedOut) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${url.pathname}`);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
