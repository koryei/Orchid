/**
 * Zero-dependency TypeScript SDK for the Azure Software Plan RP API
 * (`apisguru-apis-azure.com-softwareplan-2019-12-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register",
    operationId: "SoftwarePlan_Register",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits",
    operationId: "HybridUseBenefit_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Get",
  },
  {
    method: "PATCH",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Update",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Create",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions",
    operationId: "HybridUseBenefitRevision_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/operations",
    operationId: "Operations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The SKU applied to a hybrid use benefit. */
export interface Sku {
  name?: string;
}

/** Provisioning state of a hybrid use benefit. */
export type ProvisioningState = "Succeeded" | "Cancelled" | "Failed" | (string & {});

/** Hybrid use benefit properties. */
export interface HybridUseBenefitProperties {
  createdDate?: string;
  lastUpdatedDate?: string;
  provisioningState?: ProvisioningState;
}

/** Response on GET of a hybrid use benefit. */
export interface HybridUseBenefitModel {
  id?: string;
  name?: string;
  type?: string;
  etag?: number;
  properties?: HybridUseBenefitProperties;
  sku: Sku;
}

/** List of hybrid use benefits. */
export interface HybridUseBenefitListResult {
  value?: HybridUseBenefitModel[];
  nextLink?: string;
}

/** Display fields for an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** Operation response. */
export interface OperationResponse {
  display?: OperationDisplay;
  name?: string;
  origin?: string;
}

/** List all the operations. */
export interface OperationList {
  value?: OperationResponse[];
  nextLink?: string;
}

/** Error object returned by the resource provider. */
export interface ErrorModel {
  code?: string;
  message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Parameters shared by every scope-bound operation. */
export interface ScopeParams {
  /** Scope at which the operation is performed. */
  scope: string;
  /** Optional api-version override. */
  apiVersion?: string;
}

/** Parameters for hybrid use benefit operations. */
export interface PlanParams extends ScopeParams {
  /** Unique identifier for a plan (a guid). */
  planId: string;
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
const DEFAULT_API_VERSION = "2019-12-01";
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

function encodePath(value: string): string {
  const trimmed = value.replace(/^\/+|\/+$/g, "");
  return trimmed
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePath(value);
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
 * Typed client for the Azure Software Plan RP API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const benefits = await client.listHybridUseBenefits({ scope });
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = expandPath(pathTemplate, pathParams).replace(/^\/+/, "");
    const url = new URL(`${base}/${expanded}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register`
   * Register to the Microsoft.SoftwarePlan resource provider.
   */
  async register(
    subscriptionId: string,
    options: RequestOptions & { apiVersion?: string } = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register",
      { subscriptionId },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits`
   * Get all hybrid use benefits associated with an ARM resource.
   */
  async listHybridUseBenefits(
    params: ScopeParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitListResult> {
    return this.request<HybridUseBenefitListResult>(
      "GET",
      "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits",
      { scope: params.scope },
      { "api-version": params.apiVersion ?? this.apiVersion, "$filter": params.filter },
      undefined,
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`
   * Gets a given plan ID.
   */
  async getHybridUseBenefit(
    params: PlanParams,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitModel> {
    return this.request<HybridUseBenefitModel>(
      "GET",
      "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      { scope: params.scope, planId: params.planId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`
   * Create a new hybrid use benefit under a given scope.
   */
  async createHybridUseBenefit(
    params: PlanParams,
    body: HybridUseBenefitModel,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitModel> {
    return this.request<HybridUseBenefitModel>(
      "PUT",
      "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      { scope: params.scope, planId: params.planId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `PATCH /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`
   * Updates an existing hybrid use benefit.
   */
  async updateHybridUseBenefit(
    params: PlanParams,
    body: HybridUseBenefitModel,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitModel> {
    return this.request<HybridUseBenefitModel>(
      "PATCH",
      "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      { scope: params.scope, planId: params.planId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `DELETE /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`
   * Deletes a given plan ID.
   */
  async deleteHybridUseBenefit(params: PlanParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
      { scope: params.scope, planId: params.planId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions`
   * Gets the version history of a hybrid use benefit.
   */
  async listHybridUseBenefitRevisions(
    params: PlanParams,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitListResult> {
    return this.request<HybridUseBenefitListResult>(
      "GET",
      "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions",
      { scope: params.scope, planId: params.planId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.SoftwarePlan/operations`
   * List all the operations.
   */
  async listOperations(params: ScopeParams, options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/{scope}/providers/Microsoft.SoftwarePlan/operations",
      { scope: params.scope },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
