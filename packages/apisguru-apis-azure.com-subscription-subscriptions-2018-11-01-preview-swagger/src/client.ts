/**
 * Zero-dependency TypeScript SDK for the Azure Subscription client
 * (`apisguru-apis-azure.com-subscription-subscriptions-2018-11-01-preview-swagger`).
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
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription",
    operationId: "SubscriptionFactory_CreateSubscription",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription",
    operationId: "SubscriptionFactory_CreateCspSubscription",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
    operationId: "SubscriptionOperation_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Active Directory principal that receives owner access on the new subscription. */
export interface AdPrincipal {
  readonly objectId: string;
}

/** Parameters required to create a new WebDirect or EA subscription. */
export interface ModernSubscriptionCreationParameters {
  readonly additionalParameters?: Record<string, object>;
  readonly billingProfileId: string;
  readonly costCenter?: string;
  readonly displayName: string;
  readonly managementGroupId?: string;
  readonly owner?: AdPrincipal;
  readonly skuId: string;
}

/** Parameters required to create a new CSP subscription. */
export interface ModernCspSubscriptionCreationParameters {
  readonly displayName: string;
  readonly resellerId?: string;
  readonly serviceProviderId?: string;
  readonly skuId: string;
}

/** The created subscription object. */
export interface SubscriptionCreationResult {
  readonly subscriptionLink?: string;
}

/** Status of a pending subscription POST operation. */
export interface SubscriptionOperation {
  readonly id?: string;
  readonly status?: string;
  readonly statusDetail?: string;
}

/** A list of pending subscription operations. */
export interface SubscriptionOperationListResult {
  readonly value?: readonly SubscriptionOperation[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by the subscription factory operations. */
export interface CreateSubscriptionParams {
  billingAccountName: string;
  billingProfileName: string;
  invoiceSectionName: string;
  body: ModernSubscriptionCreationParameters;
  apiVersion?: string;
}

/** Options accepted by {@link OrchidClient.createCspSubscription}. */
export interface CreateCspSubscriptionParams {
  billingAccountName: string;
  customerName: string;
  body: ModernCspSubscriptionCreationParameters;
  apiVersion?: string;
}

/** Options accepted by {@link OrchidClient.subscriptionOperationGet}. */
export interface SubscriptionOperationGetParams {
  operationId: string;
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BILLING_ROOT = "/providers/Microsoft.Billing/billingAccounts";
const CREATE_SUBSCRIPTION = "/providers/Microsoft.Subscription/createSubscription";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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

/**
 * Typed client for the Azure Subscription API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const result = await client.subscriptionOperationGet({ operationId: "abc" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST .../billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription`
   * — the operation to create a new WebDirect or EA Azure subscription.
   */
  async createSubscription(
    params: CreateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path =
      `${BILLING_ROOT}/${encodeSegment(params.billingAccountName, "billingAccountName")}` +
      `/billingProfiles/${encodeSegment(params.billingProfileName, "billingProfileName")}` +
      `/invoiceSections/${encodeSegment(params.invoiceSectionName, "invoiceSectionName")}` +
      CREATE_SUBSCRIPTION;
    return this.request<SubscriptionCreationResult>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `POST .../billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription`
   * — the operation to create a new CSP subscription.
   */
  async createCspSubscription(
    params: CreateCspSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path =
      `${BILLING_ROOT}/${encodeSegment(params.billingAccountName, "billingAccountName")}` +
      `/customers/${encodeSegment(params.customerName, "customerName")}` +
      CREATE_SUBSCRIPTION;
    return this.request<SubscriptionCreationResult>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}`
   * — get the status of the pending Microsoft.Subscription API operations.
   */
  async subscriptionOperationGet(
    params: SubscriptionOperationGetParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path = `/providers/Microsoft.Subscription/subscriptionOperations/${encodeSegment(
      params.operationId,
      "operationId"
    )}`;
    return this.request<SubscriptionCreationResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
