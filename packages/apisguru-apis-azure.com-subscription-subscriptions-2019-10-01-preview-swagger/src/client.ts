/**
 * Zero-dependency TypeScript SDK for the Azure Subscription API
 * (`apisguru-apis-azure.com-subscription-subscriptions-2019-10-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Subscription/operations", operationId: "Operations_List" },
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

/** API version sent on every request (`api-version` query parameter). */
export const API_VERSION = "2019-10-01-preview";
/** Default API root, taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into a `{placeholder}` path template. */
export type PathParams = Readonly<Record<string, string>>;

/** Active Directory principal that gets owner access on a new subscription. */
export interface AdPrincipal {
  readonly objectId: string;
}

/** Parameters for creating a WebDirect or EA subscription (Microsoft Customer Agreement). */
export interface ModernSubscriptionCreationParameters {
  readonly displayName: string;
  readonly skuId: string;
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

/** Parameters for creating a subscription inside an enrollment account. */
export interface SubscriptionCreationParameters {
  readonly displayName?: string;
  readonly managementGroupId?: string;
  readonly offerType?: "MS-AZR-0017P" | "MS-AZR-0148P";
  readonly owners?: readonly AdPrincipal[];
}

/** The new name of a subscription. */
export interface SubscriptionName {
  readonly subscriptionName?: string;
}

/** Result of an asynchronous subscription creation operation. */
export interface SubscriptionCreationResult {
  readonly subscriptionLink?: string;
}

/** One REST API operation advertised by `GET /providers/Microsoft.Subscription/operations`. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Paged result of the operations list. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Identifier payload returned by cancel/enable/rename. */
export interface SubscriptionIdResult {
  readonly value?: string;
}

/** Alias for the identifier of a canceled subscription. */
export type CanceledSubscriptionId = SubscriptionIdResult;
/** Alias for the identifier of an enabled subscription. */
export type EnabledSubscriptionId = SubscriptionIdResult;
/** Alias for the identifier of a renamed subscription. */
export type RenamedSubscriptionId = SubscriptionIdResult;

/** Error payload returned by the service on failure. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/**
 * Long-running operation handle returned with HTTP 202: poll `location`
 * (or the `operationId` endpoint) after `retryAfterMs`.
 */
export interface AcceptedOperation {
  readonly accepted: true;
  readonly location?: string;
  readonly retryAfterMs?: number;
}

/** Outcome of an operation that may answer 200 with a body or 202 accepted. */
export type OperationOutcome<T> = T | AcceptedOperation;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query parameter (default `2019-10-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  return encodeURIComponent(value);
}

/** Fill `{placeholder}` segments of an OpenAPI path template. */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodeSegment(value, name);
  });
}

function acceptedOperation(response: Response): AcceptedOperation {
  const location = response.headers.get("Location");
  const retryAfter = Number(response.headers.get("Retry-After") ?? "");
  const handle: { accepted: true; location?: string; retryAfterMs?: number } = { accepted: true };
  if (location !== null) {
    handle.location = location;
  }
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    handle.retryAfterMs = retryAfter * 1000;
  }
  return handle;
}

/**
 * Typed client for the Azure Subscription API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /**
   * `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/`
   * `{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription`
   */
  async createSubscription(
    billingAccountName: string,
    billingProfileName: string,
    invoiceSectionName: string,
    body: ModernSubscriptionCreationParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<SubscriptionCreationResult>> {
    return this.request<OperationOutcome<SubscriptionCreationResult>>(
      "POST",
      expandPath(SDK_ENDPOINTS[0]?.path ?? "", { billingAccountName, billingProfileName, invoiceSectionName }),
      {},
      body,
      options
    );
  }

  /**
   * `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/`
   * `{customerName}/providers/Microsoft.Subscription/createSubscription`
   */
  async createCspSubscription(
    billingAccountName: string,
    customerName: string,
    body: ModernCspSubscriptionCreationParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<SubscriptionCreationResult>> {
    return this.request<OperationOutcome<SubscriptionCreationResult>>(
      "POST",
      expandPath(SDK_ENDPOINTS[1]?.path ?? "", { billingAccountName, customerName }),
      {},
      body,
      options
    );
  }

  /**
   * `POST /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/`
   * `providers/Microsoft.Subscription/createSubscription`
   */
  async createSubscriptionInEnrollmentAccount(
    enrollmentAccountName: string,
    body: SubscriptionCreationParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<SubscriptionCreationResult>> {
    return this.request<OperationOutcome<SubscriptionCreationResult>>(
      "POST",
      expandPath(SDK_ENDPOINTS[2]?.path ?? "", { enrollmentAccountName }),
      {},
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Subscription/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Subscription/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Subscription/subscriptionOperations/{operationId}` */
  async subscriptionOperationGet(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<SubscriptionCreationResult>> {
    return this.request<OperationOutcome<SubscriptionCreationResult>>(
      "GET",
      expandPath("/providers/Microsoft.Subscription/subscriptionOperations/{operationId}", { operationId }),
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel` */
  async cancel(subscriptionId: string, options: RequestOptions = {}): Promise<OperationOutcome<CanceledSubscriptionId>> {
    return this.request<OperationOutcome<CanceledSubscriptionId>>(
      "POST",
      expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel", { subscriptionId }),
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable` */
  async enable(subscriptionId: string, options: RequestOptions = {}): Promise<OperationOutcome<EnabledSubscriptionId>> {
    return this.request<OperationOutcome<EnabledSubscriptionId>>(
      "POST",
      expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable", { subscriptionId }),
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename` */
  async rename(
    subscriptionId: string,
    body: SubscriptionName,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<RenamedSubscriptionId>> {
    return this.request<OperationOutcome<RenamedSubscriptionId>>(
      "POST",
      expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename", { subscriptionId }),
      {},
      body,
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
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.status === 202) {
          return acceptedOperation(response) as T;
        }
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
