/**
 * Zero-dependency TypeScript SDK for the Azure Subscription client
 * (`apisguru-apis-azure.com-subscription-subscriptions-2020-01-01-swagger`).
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
    operationId: "Subscription_CreateSubscription",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription",
    operationId: "Subscription_CreateCspSubscription",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription",
    operationId: "Subscription_CreateSubscriptionInEnrollmentAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
    operationId: "SubscriptionOperation_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel",
    operationId: "Subscription_Cancel",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable",
    operationId: "Subscription_Enable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename",
    operationId: "Subscription_Rename",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Active Directory principal granted owner access on a new subscription. */
export interface AdPrincipal {
  readonly objectId: string;
}

/** Parameters for creating a WebDirect or EA subscription. */
export interface ModernSubscriptionCreationParameters {
  readonly displayName?: string;
  readonly skuId?: string;
  readonly costCenter?: string;
  readonly managementGroupId?: string;
  readonly owner?: AdPrincipal;
}

/** Parameters for creating a CSP subscription. */
export interface ModernCspSubscriptionCreationParameters {
  readonly displayName: string;
  readonly skuId: string;
  readonly resellerId?: string;
}

/** Parameters for creating a subscription in an enrollment account. */
export interface SubscriptionCreationParameters {
  readonly displayName?: string;
  readonly managementGroupId?: string;
  readonly offerType?: "MS-AZR-0017P" | "MS-AZR-0148P";
  readonly owners?: readonly AdPrincipal[];
}

/** Result of a subscription creation request. */
export interface SubscriptionCreationResult {
  readonly subscriptionLink?: string;
}

/** A REST API operation descriptor. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of `GET /providers/Microsoft.Subscription/operations`. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The ID of a canceled subscription. */
export interface CanceledSubscriptionId {
  readonly value?: string;
}

/** The ID of an enabled subscription. */
export interface EnabledSubscriptionId {
  readonly value?: string;
}

/** The ID of a renamed subscription. */
export interface RenamedSubscriptionId {
  readonly value?: string;
}

/** The new name of a subscription. */
export interface SubscriptionName {
  readonly subscriptionName?: string;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2020-01-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  token?: string;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Subscription API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^\/[^/]*:/.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `POST .../invoiceSections/{invoiceSectionName}/.../createSubscription` — create a WebDirect/EA subscription. */
  async createSubscription(
    billingAccountName: string,
    billingProfileName: string,
    invoiceSectionName: string,
    body: ModernSubscriptionCreationParameters,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path = `/providers/Microsoft.Billing/billingAccounts/${segment(billingAccountName, "billingAccountName")}/billingProfiles/${segment(billingProfileName, "billingProfileName")}/invoiceSections/${segment(invoiceSectionName, "invoiceSectionName")}/providers/Microsoft.Subscription/createSubscription`;
    return this.request<SubscriptionCreationResult>("POST", path, body, options);
  }

  /** `POST .../customers/{customerName}/.../createSubscription` — create a CSP subscription. */
  async createCspSubscription(
    billingAccountName: string,
    customerName: string,
    body: ModernCspSubscriptionCreationParameters,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path = `/providers/Microsoft.Billing/billingAccounts/${segment(billingAccountName, "billingAccountName")}/customers/${segment(customerName, "customerName")}/providers/Microsoft.Subscription/createSubscription`;
    return this.request<SubscriptionCreationResult>("POST", path, body, options);
  }

  /** `POST .../enrollmentAccounts/{enrollmentAccountName}/.../createSubscription` — create a subscription. */
  async createSubscriptionInEnrollmentAccount(
    enrollmentAccountName: string,
    body: SubscriptionCreationParameters,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path = `/providers/Microsoft.Billing/enrollmentAccounts/${segment(enrollmentAccountName, "enrollmentAccountName")}/providers/Microsoft.Subscription/createSubscription`;
    return this.request<SubscriptionCreationResult>("POST", path, body, options);
  }

  /** `GET /providers/Microsoft.Subscription/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Subscription/operations",
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}` — pending operation status. */
  async getSubscriptionOperation(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<SubscriptionCreationResult> {
    const path = `/providers/Microsoft.Subscription/subscriptionOperations/${segment(operationId, "operationId")}`;
    return this.request<SubscriptionCreationResult>("GET", path, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel` — cancel a subscription. */
  async cancelSubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<CanceledSubscriptionId> {
    const path = `/subscriptions/${segment(subscriptionId, "subscriptionId")}/providers/Microsoft.Subscription/cancel`;
    return this.request<CanceledSubscriptionId>("POST", path, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable` — enable a subscription. */
  async enableSubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<EnabledSubscriptionId> {
    const path = `/subscriptions/${segment(subscriptionId, "subscriptionId")}/providers/Microsoft.Subscription/enable`;
    return this.request<EnabledSubscriptionId>("POST", path, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename` — rename a subscription. */
  async renameSubscription(
    subscriptionId: string,
    body: SubscriptionName,
    options: RequestOptions = {}
  ): Promise<RenamedSubscriptionId> {
    const path = `/subscriptions/${segment(subscriptionId, "subscriptionId")}/providers/Microsoft.Subscription/rename`;
    return this.request<RenamedSubscriptionId>("POST", path, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
