/**
 * Zero-dependency TypeScript SDK for the Azure DDoS Protection Plan API
 * (`apisguru-apis-azure.com-network-ddosprotectionplan-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RG_PLANS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans";
const PLANS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";
const PLAN_PATH = `${RG_PLANS_PATH}/{ddosProtectionPlanName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PLANS_PATH, operationId: "DdosProtectionPlans_List" },
  { method: "GET", path: RG_PLANS_PATH, operationId: "DdosProtectionPlans_ListByResourceGroup" },
  { method: "DELETE", path: PLAN_PATH, operationId: "DdosProtectionPlans_Delete" },
  { method: "GET", path: PLAN_PATH, operationId: "DdosProtectionPlans_Get" },
  { method: "PATCH", path: PLAN_PATH, operationId: "DdosProtectionPlans_UpdateTags" },
  { method: "PUT", path: PLAN_PATH, operationId: "DdosProtectionPlans_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another sub-resource. */
export interface SubResource {
  id?: string;
}

/** Properties of a DDoS protection plan. */
export interface DdosProtectionPlanPropertiesFormat {
  provisioningState?: string;
  resourceGuid?: string;
  virtualNetworks?: SubResource[];
}

/** A DDoS protection plan in a resource group. */
export interface DdosProtectionPlan {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  properties?: DdosProtectionPlanPropertiesFormat;
  tags?: Record<string, string>;
  type?: string;
}

/** A list of DDoS protection plans. */
export interface DdosProtectionPlanListResult {
  nextLink?: string;
  value?: DdosProtectionPlan[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Identifies one DDoS protection plan resource. */
export interface PlanParams {
  subscriptionId: string;
  resourceGroupName: string;
  ddosProtectionPlanName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
  /** Default `api-version` query value (default `2019-04-01`). */
  apiVersion?: string;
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
  /** Overrides the client-level `api-version` query value. */
  apiVersion?: string;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2019-04-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure DDoS Protection Plan API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const plans = await client.list("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans`. */
  async list(subscriptionId: string, options: RequestOptions = {}): Promise<DdosProtectionPlanListResult> {
    return this.request<DdosProtectionPlanListResult>(
      "GET",
      PLANS_PATH,
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    return this.request<DdosProtectionPlanListResult>(
      "GET",
      RG_PLANS_PATH,
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async get(params: PlanParams, options: RequestOptions = {}): Promise<DdosProtectionPlan> {
    return this.request<DdosProtectionPlan>("GET", PLAN_PATH, this.pathParams(params), {}, undefined, options);
  }

  /** `PUT .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async createOrUpdate(
    params: PlanParams,
    body: DdosProtectionPlan,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    return this.request<DdosProtectionPlan>("PUT", PLAN_PATH, this.pathParams(params), {}, body, options);
  }

  /** `PATCH .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async updateTags(
    params: PlanParams,
    tags: Record<string, string>,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    const body: TagsObject = { tags };
    return this.request<DdosProtectionPlan>("PATCH", PLAN_PATH, this.pathParams(params), {}, body, options);
  }

  /** `DELETE .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async delete(params: PlanParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", PLAN_PATH, this.pathParams(params), {}, undefined, options);
  }

  private pathParams(params: PlanParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      ddosProtectionPlanName: params.ddosProtectionPlanName,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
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
