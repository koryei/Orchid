/**
 * Zero-dependency TypeScript SDK for the Azure Stack Subscriptions Management
 * acquired-plans API (`apisguru-apis-azure.com-azsadmin-acquiredplan-2015-11-01-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans",
    operationId: "AcquiredPlans_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
    operationId: "AcquiredPlans_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
    operationId: "AcquiredPlans_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans/{planAcquisitionId}",
    operationId: "AcquiredPlans_Create",
  },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2015-11-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a subscriptions-service resource. */
export type ProvisioningState = "NotSpecified" | "Accepted" | "Failed" | "Succeeded";

/** Represents the acquisition of an add-on plan for a subscription. */
export interface PlanAcquisition {
  acquisitionId?: string;
  acquisitionTime?: string;
  externalReferenceId?: string;
  id?: string;
  planId?: string;
  provisioningState?: ProvisioningState;
}

/** List of acquired plans. */
export interface PlanAcquisitionList {
  nextLink?: string;
  value?: PlanAcquisition[];
}

/** Path parameters shared by every acquired-plan operation. */
export interface AcquiredPlanPathParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** The target subscription ID. */
  targetSubscriptionId: string;
}

/** Path parameters of the single acquired-plan operations. */
export interface PlanAcquisitionPathParams extends AcquiredPlanPathParams {
  /** The plan acquisition identifier. */
  planAcquisitionId: string;
}

/** Optional query/header overrides shared by every operation. */
export interface CallOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.acquiredPlansList}. */
export interface AcquiredPlansListParams extends AcquiredPlanPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.acquiredPlansGet}. */
export interface AcquiredPlansGetParams extends PlanAcquisitionPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.acquiredPlansDelete}. */
export interface AcquiredPlansDeleteParams extends PlanAcquisitionPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.acquiredPlansCreate}. */
export interface AcquiredPlansCreateParams extends PlanAcquisitionPathParams, CallOptions {
  /** The new acquired plan. */
  body: PlanAcquisition;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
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

function isPlanAcquisitionList(value: unknown): value is PlanAcquisitionList {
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
 * Typed client for the Azure Stack Subscriptions Management acquired-plans API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const plans = await client.acquiredPlansList({
 *   subscriptionId: "20ff7fc3-e762-44dd-bd96-b71116dcdc23",
 *   targetSubscriptionId: "8158498d-27b1-4ccf-9aa1-de0f925731e6",
 * });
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

  private get collectionPath(): string {
    return "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans";
  }

  private get itemPath(): string {
    return `${this.collectionPath}/{planAcquisitionId}`;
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

  private collectionUrl(
    params: AcquiredPlanPathParams,
    apiVersion: string
  ): URL {
    const path = this.collectionPath
      .replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{targetSubscriptionId}", segment(params.targetSubscriptionId, "targetSubscriptionId"));
    return this.buildUrl(path, { "api-version": apiVersion });
  }

  private itemUrl(params: PlanAcquisitionPathParams, apiVersion: string): URL {
    const path = this.itemPath
      .replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{targetSubscriptionId}", segment(params.targetSubscriptionId, "targetSubscriptionId"))
      .replace("{planAcquisitionId}", segment(params.planAcquisitionId, "planAcquisitionId"));
    return this.buildUrl(path, { "api-version": apiVersion });
  }

  /** `GET` acquiredPlans collection — all acquired plans the subscription can access. */
  async acquiredPlansList(params: AcquiredPlansListParams): Promise<PlanAcquisitionList> {
    const url = this.collectionUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("GET", url, undefined, params.signal);
    return isPlanAcquisitionList(body) ? body : ({} as PlanAcquisitionList);
  }

  /** `GET` acquiredPlans/{planAcquisitionId} — the specified acquired plan. */
  async acquiredPlansGet(params: AcquiredPlansGetParams): Promise<PlanAcquisition> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("GET", url, undefined, params.signal);
    return (body ?? {}) as PlanAcquisition;
  }

  /** `DELETE` acquiredPlans/{planAcquisitionId} — deletes an acquired plan. */
  async acquiredPlansDelete(params: AcquiredPlansDeleteParams): Promise<void> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `PUT` acquiredPlans/{planAcquisitionId} — creates an acquired plan. */
  async acquiredPlansCreate(params: AcquiredPlansCreateParams): Promise<PlanAcquisition> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("PUT", url, params.body, params.signal);
    return (body ?? {}) as PlanAcquisition;
  }

  private async request(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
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
