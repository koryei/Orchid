/**
 * Zero-dependency TypeScript SDK for the Azure Network DDoS Protection Plan API
 * (`apisguru-apis-azure.com-network-ddosprotectionplan-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans`. */
const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";

/** `GET|... /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans`. */
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans";

/** `.../ddosProtectionPlans/{ddosProtectionPlanName}`. */
const PLAN_PATH = `${GROUP_PATH}/{ddosProtectionPlanName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_PATH, operationId: "DdosProtectionPlans_List" },
  { method: "GET", path: GROUP_PATH, operationId: "DdosProtectionPlans_ListByResourceGroup" },
  { method: "DELETE", path: PLAN_PATH, operationId: "DdosProtectionPlans_Delete" },
  { method: "GET", path: PLAN_PATH, operationId: "DdosProtectionPlans_Get" },
  { method: "PATCH", path: PLAN_PATH, operationId: "DdosProtectionPlans_UpdateTags" },
  { method: "PUT", path: PLAN_PATH, operationId: "DdosProtectionPlans_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a DDoS protection plan. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** DDoS protection plan properties. */
export interface DdosProtectionPlanPropertiesFormat {
  provisioningState?: ProvisioningState;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-08-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token (Azure AD `user_impersonation` scope). */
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
const DEFAULT_API_VERSION = "2019-08-01";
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

/**
 * Typed client for the Azure Network DDoS Protection Plan API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const plans = await client.listDdosProtectionPlans("00000000-0000-0000-0000-000000000000");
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    this.assertTrusted(url);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{name}` placeholders of an OpenAPI path template. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans`. */
  async listDdosProtectionPlans(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    const path = this.buildPath(LIST_PATH, { subscriptionId });
    return this.request<DdosProtectionPlanListResult>("GET", path, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans`. */
  async listDdosProtectionPlansByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlanListResult> {
    const path = this.buildPath(GROUP_PATH, { subscriptionId, resourceGroupName });
    return this.request<DdosProtectionPlanListResult>("GET", path, undefined, options);
  }

  /** `GET .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async getDdosProtectionPlan(
    subscriptionId: string,
    resourceGroupName: string,
    ddosProtectionPlanName: string,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    const path = this.buildPath(PLAN_PATH, {
      subscriptionId,
      resourceGroupName,
      ddosProtectionPlanName,
    });
    return this.request<DdosProtectionPlan>("GET", path, undefined, options);
  }

  /** `PUT .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async createOrUpdateDdosProtectionPlan(
    subscriptionId: string,
    resourceGroupName: string,
    ddosProtectionPlanName: string,
    body: DdosProtectionPlan,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    const path = this.buildPath(PLAN_PATH, {
      subscriptionId,
      resourceGroupName,
      ddosProtectionPlanName,
    });
    return this.request<DdosProtectionPlan>("PUT", path, body, options);
  }

  /** `PATCH .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async updateDdosProtectionPlanTags(
    subscriptionId: string,
    resourceGroupName: string,
    ddosProtectionPlanName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan> {
    const path = this.buildPath(PLAN_PATH, {
      subscriptionId,
      resourceGroupName,
      ddosProtectionPlanName,
    });
    return this.request<DdosProtectionPlan>("PATCH", path, body, options);
  }

  /** `DELETE .../ddosProtectionPlans/{ddosProtectionPlanName}`. */
  async deleteDdosProtectionPlan(
    subscriptionId: string,
    resourceGroupName: string,
    ddosProtectionPlanName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.buildPath(PLAN_PATH, {
      subscriptionId,
      resourceGroupName,
      ddosProtectionPlanName,
    });
    await this.request<unknown>("DELETE", path, undefined, options);
  }

  /** Follow `nextLink` pages of the subscription-wide list. */
  async listAllDdosProtectionPlans(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DdosProtectionPlan[]> {
    const collected: DdosProtectionPlan[] = [];
    let page = await this.listDdosProtectionPlans(subscriptionId, options);
    for (;;) {
      collected.push(...(page.value ?? []));
      const next = page.nextLink;
      if (!next) {
        return collected;
      }
      const url = new URL(next);
      this.assertTrusted(url);
      page = await this.send<DdosProtectionPlanListResult>("GET", url, undefined, options);
    }
  }

  private assertTrusted(url: URL): void {
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    return this.send<T>(method, url, body, options);
  }

  private async send<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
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
          `HTTP ${response.status} for ${method} ${url.pathname}`,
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
