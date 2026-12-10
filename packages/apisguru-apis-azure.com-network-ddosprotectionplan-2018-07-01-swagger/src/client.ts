/**
 * Zero-dependency TypeScript SDK for the Azure Network DDoS Protection Plans API
 * (`apisguru-apis-azure.com-network-ddosprotectionplan-2018-07-01-swagger`).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans";
const PLAN_BASE = `${GROUP_BASE}/{ddosProtectionPlanName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUB_BASE, operationId: "DdosProtectionPlans_List" },
  { method: "GET", path: GROUP_BASE, operationId: "DdosProtectionPlans_ListByResourceGroup" },
  { method: "DELETE", path: PLAN_BASE, operationId: "DdosProtectionPlans_Delete" },
  { method: "GET", path: PLAN_BASE, operationId: "DdosProtectionPlans_Get" },
  { method: "PUT", path: PLAN_BASE, operationId: "DdosProtectionPlans_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a DDoS protection plan resource. */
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
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A list of DDoS protection plans. */
export interface DdosProtectionPlanListResult {
  readonly nextLink?: string;
  readonly value?: readonly DdosProtectionPlan[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + plan scoped parameters. */
export interface PlanParams extends ResourceGroupParams {
  ddosProtectionPlanName: string;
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network DDoS Protection Plans API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const plans = await client.ddosProtectionPlansList(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans` — list all plans. */
  async ddosProtectionPlansList(
    params: SubscriptionParams | string,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    const subscriptionId = typeof params === "string" ? params : params.subscriptionId;
    return this.request<DdosProtectionPlanListResult>("GET", SUB_BASE, { subscriptionId }, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans` — list in a group. */
  async ddosProtectionPlansListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    return this.request<DdosProtectionPlanListResult>(
      "GET",
      GROUP_BASE,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      options
    );
  }

  /** `DELETE .../ddosProtectionPlans/{ddosProtectionPlanName}` — delete the specified plan. */
  async ddosProtectionPlansDelete(params: PlanParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", PLAN_BASE, this.planPath(params), options);
  }

  /** `GET .../ddosProtectionPlans/{ddosProtectionPlanName}` — get the specified plan. */
  async ddosProtectionPlansGet(
    params: PlanParams,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    return this.request<DdosProtectionPlan>("GET", PLAN_BASE, this.planPath(params), options);
  }

  /** `PUT .../ddosProtectionPlans/{ddosProtectionPlanName}` — create or update a plan. */
  async ddosProtectionPlansCreateOrUpdate(
    params: PlanParams,
    body: DdosProtectionPlan,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    return this.request<DdosProtectionPlan>("PUT", PLAN_BASE, this.planPath(params), options, body);
  }

  private planPath(params: PlanParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      ddosProtectionPlanName: params.ddosProtectionPlanName,
    };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
