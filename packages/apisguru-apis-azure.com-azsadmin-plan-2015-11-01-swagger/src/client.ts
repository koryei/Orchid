/**
 * Zero-dependency TypeScript SDK for the Azure Stack Subscriptions Admin Plan API
 * (`apisguru-apis-azure.com-azsadmin-plan-2015-11-01-swagger`).
 *
 * Plan management over an Azure Stack admin management endpoint using only Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PLANS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans";
const PLAN_PATH = `${PLANS_PATH}/{plan}`;

/** 100% of the operations defined in the Plan OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/plans",
    operationId: "Plans_ListAll",
  },
  { method: "GET", path: PLANS_PATH, operationId: "Plans_List" },
  { method: "DELETE", path: PLAN_PATH, operationId: "Plans_Delete" },
  { method: "GET", path: PLAN_PATH, operationId: "Plans_Get" },
  { method: "PUT", path: PLAN_PATH, operationId: "Plans_CreateOrUpdate" },
  { method: "GET", path: `${PLAN_PATH}/metricDefinitions`, operationId: "Plans_ListMetricDefinitions" },
  { method: "GET", path: `${PLAN_PATH}/metrics`, operationId: "Plans_ListMetrics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a plan. */
export interface PlanProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly externalReferenceId?: string;
  readonly name?: string;
  readonly quotaIds?: readonly string[];
  readonly skuIds?: readonly string[];
  readonly subscriptionCount?: number;
}

/** A plan represents a package of quotas and capabilities offered to tenants. */
export interface Plan {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PlanProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** List of plans. */
export interface PlanList {
  readonly nextLink?: string;
  readonly value?: readonly Plan[];
}

/** Retention and grain of one metric availability window. */
export interface MetricAvailability {
  readonly retention?: string;
  readonly timeGrain?: string;
}

/** Metric definition. */
export interface MetricDefinition {
  readonly metricAvailabilities?: readonly MetricAvailability[];
  readonly name?: string;
  readonly primaryAggregationType?: string;
  readonly unit?: string;
}

/** List of metric definitions. */
export interface MetricDefinitionList {
  readonly nextLink?: string;
  readonly value?: readonly MetricDefinition[];
}

/** One sampled metric value. */
export interface MetricValue {
  readonly average?: number;
  readonly count?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly properties?: Readonly<Record<string, string>>;
  readonly timeStamp?: string;
  readonly total?: number;
}

/** Resource metric set for a particular resource. */
export interface Metric {
  readonly endTime?: string;
  readonly metricUnit?: string;
  readonly metricValues?: readonly MetricValue[];
  readonly startTime?: string;
  readonly timeGrain?: string;
}

/** List of metrics. */
export interface MetricList {
  readonly nextLink?: string;
  readonly value?: readonly Metric[];
}

/** Constructor options for {@link PlanClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2015-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  for (const part of value.split(/[/\\]/)) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Stack Subscriptions Admin Plan API.
 *
 * @example
 * const client = new PlanClient({ token: process.env.AZURE_TOKEN });
 * const plans = await client.listPlans(subscriptionId, resourceGroupName);
 */
export class PlanClient {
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/plans` - list all plans. */
  async listAllPlans(subscriptionId: string, options: RequestOptions = {}): Promise<PlanList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/plans", {
      subscriptionId,
    });
    return this.send<PlanList>("GET", path, { signal: options.signal });
  }

  /** `GET {plans}` - get the list of plans under a resource group. */
  async listPlans(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PlanList> {
    const path = fillPath(PLANS_PATH, { subscriptionId, resourceGroupName });
    return this.send<PlanList>("GET", path, { signal: options.signal });
  }

  /** `DELETE {plan}` - delete the specified plan. */
  async deletePlan(
    subscriptionId: string,
    resourceGroupName: string,
    plan: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(PLAN_PATH, { subscriptionId, resourceGroupName, plan });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET {plan}` - get the specified plan. */
  async getPlan(
    subscriptionId: string,
    resourceGroupName: string,
    plan: string,
    options: RequestOptions = {}
  ): Promise<Plan> {
    const path = fillPath(PLAN_PATH, { subscriptionId, resourceGroupName, plan });
    return this.send<Plan>("GET", path, { signal: options.signal });
  }

  /** `PUT {plan}` - create or update the plan. */
  async createOrUpdatePlan(
    subscriptionId: string,
    resourceGroupName: string,
    plan: string,
    body: Plan,
    options: RequestOptions = {}
  ): Promise<Plan> {
    const path = fillPath(PLAN_PATH, { subscriptionId, resourceGroupName, plan });
    return this.send<Plan>("PUT", path, { body, signal: options.signal });
  }

  /** `GET {plan}/metricDefinitions` - get the metric definitions of the specified plan. */
  async listMetricDefinitions(
    subscriptionId: string,
    resourceGroupName: string,
    plan: string,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionList> {
    const path = fillPath(`${PLAN_PATH}/metricDefinitions`, { subscriptionId, resourceGroupName, plan });
    return this.send<MetricDefinitionList>("GET", path, { signal: options.signal });
  }

  /** `GET {plan}/metrics` - get the metrics of the specified plan. */
  async listMetrics(
    subscriptionId: string,
    resourceGroupName: string,
    plan: string,
    options: RequestOptions = {}
  ): Promise<MetricList> {
    const path = fillPath(`${PLAN_PATH}/metrics`, { subscriptionId, resourceGroupName, plan });
    return this.send<MetricList>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new PlanClient(options)`. */
export function createClient(options: ClientOptions = {}): PlanClient {
  return new PlanClient(options);
}
