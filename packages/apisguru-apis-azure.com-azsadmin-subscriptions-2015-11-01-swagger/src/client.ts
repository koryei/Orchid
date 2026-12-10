/**
 * Zero-dependency TypeScript SDK for the Azure Stack Subscriptions Management
 * subscriptions API (`apisguru-apis-azure.com-azsadmin-subscriptions-2015-11-01-swagger`).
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
  { method: "GET", path: "/subscriptions", operationId: "Subscriptions_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}", operationId: "Subscriptions_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}", operationId: "Subscriptions_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}", operationId: "Subscriptions_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2015-11-01";

/** API root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subscription notification state. */
export type SubscriptionState = "NotDefined" | "Enabled" | "Warned" | "PastDue" | "Disabled" | "Deleted";

/** A user subscription. */
export interface Subscription {
  /** Subscription name. */
  displayName?: string;
  /** Fully qualified identifier. */
  id?: string;
  /** Identifier of the offer under the scope of a delegated provider. */
  offerId?: string;
  /** Subscription notification state. */
  state?: SubscriptionState;
  /** Subscription identifier. */
  subscriptionId?: string;
  /** Directory tenant identifier. */
  tenantId?: string;
}

/** List of subscriptions. */
export interface SubscriptionList {
  /** URI to the next page. */
  nextLink?: string;
  /** Subscription definitions. */
  value?: Subscription[];
}

/** Base resource shape shared by management-plane resources. */
export interface Resource {
  /** URI of the resource. */
  id?: string;
  /** Location of the resource. */
  location?: string;
  /** Name of the resource. */
  name?: string;
  /** List of key-value pairs. */
  tags?: Record<string, string>;
  /** Type of resource. */
  type?: string;
}

/** Path parameters of the single-subscription operations. */
export interface SubscriptionPathParams {
  /** Id of the subscription. */
  subscriptionId: string;
}

/** Optional query/abort overrides shared by every operation. */
export interface CallOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.subscriptionsList}. */
export interface SubscriptionsListParams extends CallOptions {}

/** Parameters accepted by {@link OrchidClient.subscriptionsGet}. */
export interface SubscriptionsGetParams extends SubscriptionPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.subscriptionsDelete}. */
export interface SubscriptionsDeleteParams extends SubscriptionPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.subscriptionsCreateOrUpdate}. */
export interface SubscriptionsCreateOrUpdateParams extends SubscriptionPathParams, CallOptions {
  /** Subscription parameter. */
  body: Subscription;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#\s]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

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

function isSubscriptionList(value: unknown): value is SubscriptionList {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.value !== undefined && !Array.isArray(record.value)) {
    return false;
  }
  return record.nextLink === undefined || typeof record.nextLink === "string";
}

/**
 * Typed client for the Azure Stack Subscriptions Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const subscriptions = await client.subscriptionsList();
 */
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private itemUrl(params: SubscriptionPathParams, apiVersion: string): URL {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}`;
    return this.buildUrl(path, { "api-version": apiVersion });
  }

  /** `GET /subscriptions` — get the list of subscriptions. */
  async subscriptionsList(params: SubscriptionsListParams = {}): Promise<SubscriptionList> {
    const url = this.buildUrl("/subscriptions", { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
    const body = await this.request("GET", url, undefined, params.signal);
    return isSubscriptionList(body) ? body : {};
  }

  /** `GET /subscriptions/{subscriptionId}` — get details about a particular subscription. */
  async subscriptionsGet(params: SubscriptionsGetParams): Promise<Subscription> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("GET", url, undefined, params.signal);
    return (body ?? {}) as Subscription;
  }

  /** `DELETE /subscriptions/{subscriptionId}` — delete the specified subscription. */
  async subscriptionsDelete(params: SubscriptionsDeleteParams): Promise<void> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `PUT /subscriptions/{subscriptionId}` — create or update a subscription. */
  async subscriptionsCreateOrUpdate(params: SubscriptionsCreateOrUpdateParams): Promise<Subscription> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("PUT", url, params.body, params.signal);
    return (body ?? {}) as Subscription;
  }

  private async request(method: string, url: URL, body: unknown, signal: AbortSignal | undefined): Promise<unknown> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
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
