/**
 * Zero-dependency TypeScript SDK for the Azure App Service Web Resource Provider API
 * (`apisguru-apis-azure.com-web-resourceprovider-2016-03-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Web/publishingUsers/web", operationId: "GetPublishingUser" },
  { method: "PUT", path: "/providers/Microsoft.Web/publishingUsers/web", operationId: "UpdatePublishingUser" },
  { method: "GET", path: "/providers/Microsoft.Web/sourcecontrols", operationId: "ListSourceControls" },
  { method: "GET", path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}", operationId: "GetSourceControl" },
  { method: "PUT", path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}", operationId: "UpdateSourceControl" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters", operationId: "BillingMeters_List" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability", operationId: "CheckNameAvailability" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations", operationId: "GetSubscriptionDeploymentLocations" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions", operationId: "ListGeoRegions" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName", operationId: "ListSiteIdentifiersAssignedToHostName" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers", operationId: "ListPremierAddOnOffers" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/skus", operationId: "ListSkus" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet", operationId: "VerifyHostingEnvironmentVnet" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources", operationId: "Move" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate", operationId: "Validate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources", operationId: "ValidateMove" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON value as returned by the Azure Resource Manager surface. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Readonly<Record<string, string>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter value (default `2016-03-01`). */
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
}

/** Filters accepted by `BillingMeters_List`. */
export interface BillingMetersParams {
  /** Azure location of the billable resource. */
  billingLocation?: string;
}

/** Filters accepted by `ListGeoRegions`. */
export interface GeoRegionsParams {
  /** Name of SKU used to filter the regions. */
  sku?: string;
  /** Keep only regions supporting Linux workers. */
  linuxWorkersEnabled?: boolean;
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
const DEFAULT_API_VERSION = "2016-03-01";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure App Service Web Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000" });
 * const skus = await client.listSkus("0000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /providers/Microsoft.Web/publishingUsers/web` — gets the publishing user. */
  async getPublishingUser(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Web/publishingUsers/web", { options });
  }

  /** `PUT /providers/Microsoft.Web/publishingUsers/web` — updates the publishing user. */
  async updatePublishingUser(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/providers/Microsoft.Web/publishingUsers/web", { body, options });
  }

  /** `GET /providers/Microsoft.Web/sourcecontrols` — lists available source controls. */
  async listSourceControls(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Web/sourcecontrols", { options });
  }

  /** `GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}` — gets a source control token. */
  async getSourceControl(sourceControlType: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}", {
      pathParams: { sourceControlType },
      options,
    });
  }

  /** `PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}` — updates a source control token. */
  async updateSourceControl(
    sourceControlType: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}", {
      pathParams: { sourceControlType },
      body,
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters` — lists billing meters. */
  async listBillingMeters(
    subscriptionId: string,
    params: BillingMetersParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters", {
      pathParams: { subscriptionId },
      query: { billingLocation: params.billingLocation },
      options,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability` — checks a name. */
  async checkNameAvailability(
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability",
      { pathParams: { subscriptionId }, body, options }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations` — lists regions and stamps. */
  async getSubscriptionDeploymentLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations",
      { pathParams: { subscriptionId }, options }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions` — lists geographical regions. */
  async listGeoRegions(
    subscriptionId: string,
    params: GeoRegionsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions", {
      pathParams: { subscriptionId },
      query: { sku: params.sku, linuxWorkersEnabled: params.linuxWorkersEnabled },
      options,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName` — lists apps by hostname. */
  async listSiteIdentifiersAssignedToHostName(
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName",
      { pathParams: { subscriptionId }, body, options }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers` — lists premier add-on offers. */
  async listPremierAddOnOffers(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers",
      { pathParams: { subscriptionId }, options }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/skus` — lists all SKUs. */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Web/skus", {
      pathParams: { subscriptionId },
      options,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet` — validates a VNET. */
  async verifyHostingEnvironmentVnet(
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet",
      { pathParams: { subscriptionId }, body, options }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources` — moves resources. */
  async moveResources(
    subscriptionId: string,
    resourceGroupName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      { pathParams: { subscriptionId, resourceGroupName }, body, options }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate` — validates a resource. */
  async validate(
    subscriptionId: string,
    resourceGroupName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate",
      { pathParams: { subscriptionId, resourceGroupName }, body, options }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources` — validates a move. */
  async validateMove(
    subscriptionId: string,
    resourceGroupName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources",
      { pathParams: { subscriptionId, resourceGroupName }, body, options }
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    init: {
      pathParams?: PathParams;
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const path = fillPath(pathTemplate, init.pathParams ?? {});
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(init.query ?? {}) });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      const signal = init.options.signal;
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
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
        signal?.removeEventListener("abort", forwardAbort);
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
