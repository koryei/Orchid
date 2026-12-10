/**
 * Zero-dependency TypeScript SDK for the Azure Network DDoS protection plan
 * API (`apisguru-apis-azure.com-network-ddosprotectionplan-2018-10-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans",
    operationId: "DdosProtectionPlans_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans",
    operationId: "DdosProtectionPlans_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
    operationId: "DdosProtectionPlans_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
    operationId: "DdosProtectionPlans_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
    operationId: "DdosProtectionPlans_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A virtual network reference attached to a DDoS protection plan. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a DDoS protection plan. */
export interface DdosProtectionPlanPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly virtualNetworks?: readonly SubResource[];
}

/** A DDoS protection plan in a resource group. */
export interface DdosProtectionPlan {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: DdosProtectionPlanPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** A pageable list of DDoS protection plans. */
export interface DdosProtectionPlanListResult {
  readonly nextLink?: string;
  readonly value?: readonly DdosProtectionPlan[];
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

/** Path parameters shared by every subscription-wide operation. */
export interface SubscriptionPathParams {
  subscriptionId: string;
}

/** Path parameters shared by every resource-group scoped operation. */
export interface ResourceGroupPathParams extends SubscriptionPathParams {
  resourceGroupName: string;
}

/** Path parameters shared by every single-plan operation. */
export interface PlanPathParams extends ResourceGroupPathParams {
  ddosProtectionPlanName: string;
}

/** Options accepted by `DdosProtectionPlans_List`. */
export interface DdosProtectionPlansListParams extends SubscriptionPathParams {
  apiVersion?: string;
}

/** Options accepted by `DdosProtectionPlans_ListByResourceGroup`. */
export interface DdosProtectionPlansListByResourceGroupParams extends ResourceGroupPathParams {
  apiVersion?: string;
}

/** Options accepted by `DdosProtectionPlans_Get` and `DdosProtectionPlans_Delete`. */
export interface DdosProtectionPlansGetParams extends PlanPathParams {
  apiVersion?: string;
}

/** Options accepted by `DdosProtectionPlans_CreateOrUpdate`. */
export interface DdosProtectionPlansCreateOrUpdateParams extends PlanPathParams {
  apiVersion?: string;
  parameters: DdosProtectionPlan;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLANS_PATH = "/providers/Microsoft.Network/ddosProtectionPlans";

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
 * Typed client for the Azure Network DDoS protection plan API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const plans = await client.ddosProtectionPlansList({ subscriptionId: "subid" });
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans`
   * (`DdosProtectionPlans_List`) — gets all DDoS protection plans in a
   * subscription.
   */
  async ddosProtectionPlansList(
    params: DdosProtectionPlansListParams,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${PLANS_PATH}`;
    return this.request<DdosProtectionPlanListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans`
   * (`DdosProtectionPlans_ListByResourceGroup`) — gets all the DDoS protection
   * plans in a resource group.
   */
  async ddosProtectionPlansListByResourceGroup(
    params: DdosProtectionPlansListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    return this.request<DdosProtectionPlanListResult>(
      "GET",
      this.plansPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../ddosProtectionPlans/{ddosProtectionPlanName}`
   * (`DdosProtectionPlans_Get`) — gets information about the specified DDoS
   * protection plan.
   */
  async ddosProtectionPlansGet(
    params: DdosProtectionPlansGetParams,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    return this.request<DdosProtectionPlan>(
      "GET",
      this.planPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../ddosProtectionPlans/{ddosProtectionPlanName}`
   * (`DdosProtectionPlans_CreateOrUpdate`) — creates or updates a DDoS
   * protection plan.
   */
  async ddosProtectionPlansCreateOrUpdate(
    params: DdosProtectionPlansCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    return this.request<DdosProtectionPlan>(
      "PUT",
      this.planPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.parameters,
      options
    );
  }

  /**
   * `DELETE .../ddosProtectionPlans/{ddosProtectionPlanName}`
   * (`DdosProtectionPlans_Delete`) — deletes the specified DDoS protection
   * plan. The service answers 200, 202 or 204 with no body.
   */
  async ddosProtectionPlansDelete(
    params: DdosProtectionPlansGetParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.planPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private plansPath(params: ResourceGroupPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      PLANS_PATH
    );
  }

  private planPath(params: PlanPathParams): string {
    return `${this.plansPath(params)}/${encodeSegment(params.ddosProtectionPlanName, "ddosProtectionPlanName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
