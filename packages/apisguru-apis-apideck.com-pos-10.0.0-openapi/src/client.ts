/**
 * Zero-dependency TypeScript SDK for the Apideck POS API
 * (`apisguru-apis-apideck.com-pos-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Resource families of the POS API, mapped to their collection paths. */
const RESOURCES: readonly (readonly [string, string])[] = [
  ["items", "/pos/items"],
  ["locations", "/pos/locations"],
  ["merchants", "/pos/merchants"],
  ["modifierGroups", "/pos/modifier-groups"],
  ["modifiers", "/pos/modifiers"],
  ["orderTypes", "/pos/order-types"],
  ["orders", "/pos/orders"],
  ["payments", "/pos/payments"],
  ["tenders", "/pos/tenders"],
];

const PAY_ORDER: EndpointSpec = {
  method: "POST",
  path: "/pos/orders/{id}/pay",
  operationId: "ordersPay",
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ...RESOURCES.flatMap(([name, base]) => [
    { method: "GET", path: base, operationId: `${name}All` },
    { method: "POST", path: base, operationId: `${name}Add` },
    { method: "GET", path: `${base}/{id}`, operationId: `${name}One` },
    { method: "PATCH", path: `${base}/{id}`, operationId: `${name}Update` },
    { method: "DELETE", path: `${base}/{id}`, operationId: `${name}Delete` },
  ]),
  PAY_ORDER,
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Loose JSON object shared by OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Standard Apideck response envelope. */
export interface Envelope<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
  readonly resource?: string;
  readonly operation?: string;
  readonly service?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
  /** Service id sent as `x-apideck-service-id`. */
  serviceId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Query parameters accepted by every list operation. */
export interface ListParams extends RequestOptions {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly raw?: boolean;
  readonly fields?: string | null;
  readonly locationId?: string;
}

/** Parameters accepted by every single-record operation. */
export interface IdParams extends RequestOptions {
  readonly id: string;
  readonly raw?: boolean;
  readonly fields?: string | null;
  readonly modifierGroupId?: string;
}

/** Parameters accepted by every create operation. */
export interface BodyParams extends RequestOptions {
  readonly body: JsonObject;
  readonly raw?: boolean;
}

/** Parameters accepted by every update operation. */
export interface IdBodyParams extends BodyParams {
  readonly id: string;
}

/** Methods exposed for one resource family. */
export interface ResourceApi {
  readonly all: (params?: ListParams) => Promise<Envelope<readonly JsonObject[]>>;
  readonly add: (params: BodyParams) => Promise<Envelope<JsonObject>>;
  readonly one: (params: IdParams) => Promise<Envelope<JsonObject>>;
  readonly update: (params: IdBodyParams) => Promise<Envelope<JsonObject>>;
  readonly delete: (params: IdParams) => Promise<Envelope<JsonObject>>;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

interface CallOptions {
  readonly query?: Record<string, string | number | boolean | null | undefined>;
  readonly body?: JsonObject;
  readonly signal?: AbortSignal;
}

function cleanHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function segment(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the Apideck POS API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const orders = await client.orders.all({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly items: ResourceApi;
  readonly locations: ResourceApi;
  readonly merchants: ResourceApi;
  readonly modifierGroups: ResourceApi;
  readonly modifiers: ResourceApi;
  readonly orderTypes: ResourceApi;
  readonly orders: ResourceApi;
  readonly payments: ResourceApi;
  readonly tenders: ResourceApi;

  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.items = this.group("/pos/items");
    this.locations = this.group("/pos/locations");
    this.merchants = this.group("/pos/merchants");
    this.modifierGroups = this.group("/pos/modifier-groups");
    this.modifiers = this.group("/pos/modifiers");
    this.orderTypes = this.group("/pos/order-types");
    this.orders = this.group("/pos/orders");
    this.payments = this.group("/pos/payments");
    this.tenders = this.group("/pos/tenders");
  }

  /** `POST /pos/orders/{id}/pay` — pay an order. */
  payOrder(params: IdBodyParams): Promise<Envelope<JsonObject>> {
    return this.call("POST", `/pos/orders/${segment(params.id)}/pay`, {
      query: { raw: params.raw },
      body: params.body,
      signal: params.signal,
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: CallOptions["query"]): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  private group(base: string): ResourceApi {
    return {
      all: (params = {}) =>
        this.call("GET", base, {
          query: {
            cursor: params.cursor,
            limit: params.limit,
            raw: params.raw,
            fields: params.fields,
            location_id: params.locationId,
          },
          signal: params.signal,
        }),
      add: (params) =>
        this.call("POST", base, {
          query: { raw: params.raw },
          body: params.body,
          signal: params.signal,
        }),
      one: (params) =>
        this.call("GET", `${base}/${segment(params.id)}`, {
          query: {
            raw: params.raw,
            fields: params.fields,
            "filter[modifier_group_id]": params.modifierGroupId,
          },
          signal: params.signal,
        }),
      update: (params) =>
        this.call("PATCH", `${base}/${segment(params.id)}`, {
          query: { raw: params.raw },
          body: params.body,
          signal: params.signal,
        }),
      delete: (params) =>
        this.call("DELETE", `${base}/${segment(params.id)}`, {
          query: { raw: params.raw, "filter[modifier_group_id]": params.modifierGroupId },
          signal: params.signal,
        }),
    };
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, cleanHeader(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", cleanHeader(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", cleanHeader(this.consumerId));
    }
    if (this.serviceId !== undefined) {
      headers.set("x-apideck-service-id", cleanHeader(this.serviceId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${cleanHeader(this.apiKey)}`);
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async call<T>(method: string, path: string, options: CallOptions): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(body !== undefined),
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          try {
            return (text.length === 0 ? undefined : JSON.parse(text)) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
