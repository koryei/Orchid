/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub management API
 * (`apisguru-apis-azure.com-iothub-2019-03-22-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_SUB = "/subscriptions/{subscriptionId}";
const P_HUBS = `${P_SUB}/providers/Microsoft.Devices/IotHubs`;
const P_GROUP_HUBS = `${P_SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs`;
const P_HUB = `${P_GROUP_HUBS}/{resourceName}`;
const P_CERT = `${P_HUB}/certificates/{certificateName}`;
const P_CONSUMER = `${P_HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Devices/operations", operationId: "Operations_List" },
  { method: "GET", path: P_HUBS, operationId: "IotHubResource_ListBySubscription" },
  {
    method: "POST",
    path: `${P_SUB}/providers/Microsoft.Devices/checkNameAvailability`,
    operationId: "IotHubResource_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${P_SUB}/providers/Microsoft.Devices/usages`,
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
  },
  { method: "GET", path: P_GROUP_HUBS, operationId: "IotHubResource_ListByResourceGroup" },
  {
    method: "POST",
    path: `${P_GROUP_HUBS}/{iotHubName}/failover`,
    operationId: "IotHub_ManualFailover",
  },
  {
    method: "POST",
    path: `${P_GROUP_HUBS}/{iotHubName}/routing/routes/$testall`,
    operationId: "IotHubResource_TestAllRoutes",
  },
  {
    method: "POST",
    path: `${P_GROUP_HUBS}/{iotHubName}/routing/routes/$testnew`,
    operationId: "IotHubResource_TestRoute",
  },
  {
    method: "GET",
    path: `${P_GROUP_HUBS}/{iotHubName}/routingEndpointsHealth`,
    operationId: "IotHubResource_GetEndpointHealth",
  },
  { method: "DELETE", path: P_HUB, operationId: "IotHubResource_Delete" },
  { method: "GET", path: P_HUB, operationId: "IotHubResource_Get" },
  { method: "PATCH", path: P_HUB, operationId: "IotHubResource_Update" },
  { method: "PUT", path: P_HUB, operationId: "IotHubResource_CreateOrUpdate" },
  {
    method: "POST",
    path: `${P_HUB}/IotHubKeys/{keyName}/listkeys`,
    operationId: "IotHubResource_GetKeysForKeyName",
  },
  { method: "GET", path: `${P_HUB}/IotHubStats`, operationId: "IotHubResource_GetStats" },
  { method: "GET", path: `${P_HUB}/certificates`, operationId: "Certificates_ListByIotHub" },
  { method: "DELETE", path: P_CERT, operationId: "Certificates_Delete" },
  { method: "GET", path: P_CERT, operationId: "Certificates_Get" },
  { method: "PUT", path: P_CERT, operationId: "Certificates_CreateOrUpdate" },
  {
    method: "POST",
    path: `${P_CERT}/generateVerificationCode`,
    operationId: "Certificates_GenerateVerificationCode",
  },
  { method: "POST", path: `${P_CERT}/verify`, operationId: "Certificates_Verify" },
  {
    method: "GET",
    path: `${P_HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
    operationId: "IotHubResource_ListEventHubConsumerGroups",
  },
  { method: "DELETE", path: P_CONSUMER, operationId: "IotHubResource_DeleteEventHubConsumerGroup" },
  { method: "GET", path: P_CONSUMER, operationId: "IotHubResource_GetEventHubConsumerGroup" },
  { method: "PUT", path: P_CONSUMER, operationId: "IotHubResource_CreateEventHubConsumerGroup" },
  { method: "POST", path: `${P_HUB}/exportDevices`, operationId: "IotHubResource_ExportDevices" },
  { method: "POST", path: `${P_HUB}/importDevices`, operationId: "IotHubResource_ImportDevices" },
  { method: "GET", path: `${P_HUB}/jobs`, operationId: "IotHubResource_ListJobs" },
  { method: "GET", path: `${P_HUB}/jobs/{jobId}`, operationId: "IotHubResource_GetJob" },
  { method: "POST", path: `${P_HUB}/listkeys`, operationId: "IotHubResource_ListKeys" },
  { method: "GET", path: `${P_HUB}/quotaMetrics`, operationId: "IotHubResource_GetQuotaMetrics" },
  { method: "GET", path: `${P_HUB}/skus`, operationId: "IotHubResource_GetValidSkus" },
];

/** Path-parameter scope for subscription-level operations. */
export type SubscriptionScope = { subscriptionId: string };

/** Path-parameter scope for resource-group-level operations. */
export type ResourceGroupScope = { subscriptionId: string; resourceGroupName: string };

/** Path-parameter scope identifying a single IoT hub. */
export type HubScope = { subscriptionId: string; resourceGroupName: string; resourceName: string };

/** Path-parameter scope identifying a certificate of an IoT hub. */
export type CertificateScope = {
  subscriptionId: string;
  resourceGroupName: string;
  resourceName: string;
  certificateName: string;
};

/** Path-parameter scope identifying an Event Hub-compatible consumer group. */
export type ConsumerGroupScope = {
  subscriptionId: string;
  resourceGroupName: string;
  resourceName: string;
  eventHubEndpointName: string;
  name: string;
};

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter (default `2019-03-22`). */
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

/** Per-request configuration (query string, JSON body, extra headers). */
export interface RequestConfig {
  query?: Record<string, QueryValue>;
  body?: unknown;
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
const DEFAULT_API_VERSION = "2019-03-22";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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
 * Typed client for the Azure IoT Hub management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.iotHubResourceListBySubscription({ subscriptionId });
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

  /** Expand `{param}` placeholders, rejecting path traversal and missing values. */
  private expand(template: string, params: Record<string, string>): string {
    return template.replace(PATH_PARAM, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /providers/Microsoft.Devices/operations` */
  operationsList(config: RequestConfig = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Devices/operations", {}, config, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  iotHubResourceListBySubscription(
    scope: SubscriptionScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", P_HUBS, scope, config, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  iotHubResourceCheckNameAvailability(
    scope: SubscriptionScope,
    body: { name: string },
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${P_SUB}/providers/Microsoft.Devices/checkNameAvailability`,
      scope,
      { ...config, body },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages` */
  resourceProviderCommonGetSubscriptionQuota(
    scope: SubscriptionScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_SUB}/providers/Microsoft.Devices/usages`, scope, config, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  iotHubResourceListByResourceGroup(
    scope: ResourceGroupScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", P_GROUP_HUBS, scope, config, options);
  }

  /** `POST .../{iotHubName}/failover` */
  iotHubManualFailover(
    scope: ResourceGroupScope & { iotHubName: string },
    body: { failoverRegion: string },
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>(
      "POST",
      `${P_GROUP_HUBS}/{iotHubName}/failover`,
      scope,
      { ...config, body },
      options
    );
  }

  /** `POST .../{iotHubName}/routing/routes/$testall` */
  iotHubResourceTestAllRoutes(
    scope: ResourceGroupScope & { iotHubName: string },
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${P_GROUP_HUBS}/{iotHubName}/routing/routes/$testall`,
      scope,
      { ...config, body },
      options
    );
  }

  /** `POST .../{iotHubName}/routing/routes/$testnew` */
  iotHubResourceTestRoute(
    scope: ResourceGroupScope & { iotHubName: string },
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${P_GROUP_HUBS}/{iotHubName}/routing/routes/$testnew`,
      scope,
      { ...config, body },
      options
    );
  }

  /** `GET .../{iotHubName}/routingEndpointsHealth` */
  iotHubResourceGetEndpointHealth(
    scope: ResourceGroupScope & { iotHubName: string },
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_GROUP_HUBS}/{iotHubName}/routingEndpointsHealth`, scope, config, options);
  }

  /** `DELETE .../{resourceName}` */
  iotHubResourceDelete(
    scope: HubScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", P_HUB, scope, config, options);
  }

  /** `GET .../{resourceName}` */
  iotHubResourceGet(scope: HubScope, config: RequestConfig = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", P_HUB, scope, config, options);
  }

  /** `PATCH .../{resourceName}` */
  iotHubResourceUpdate(
    scope: HubScope,
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", P_HUB, scope, { ...config, body }, options);
  }

  /** `PUT .../{resourceName}` */
  iotHubResourceCreateOrUpdate(
    scope: HubScope,
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", P_HUB, scope, { ...config, body }, options);
  }

  /** `POST .../{resourceName}/IotHubKeys/{keyName}/listkeys` */
  iotHubResourceGetKeysForKeyName(
    scope: HubScope & { keyName: string },
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${P_HUB}/IotHubKeys/{keyName}/listkeys`, scope, config, options);
  }

  /** `GET .../{resourceName}/IotHubStats` */
  iotHubResourceGetStats(scope: HubScope, config: RequestConfig = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_HUB}/IotHubStats`, scope, config, options);
  }

  /** `GET .../{resourceName}/certificates` */
  certificatesListByIotHub(
    scope: HubScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_HUB}/certificates`, scope, config, options);
  }

  /** `DELETE .../{resourceName}/certificates/{certificateName}` */
  certificatesDelete(
    scope: CertificateScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", P_CERT, scope, config, options);
  }

  /** `GET .../{resourceName}/certificates/{certificateName}` */
  certificatesGet(
    scope: CertificateScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", P_CERT, scope, config, options);
  }

  /** `PUT .../{resourceName}/certificates/{certificateName}` */
  certificatesCreateOrUpdate(
    scope: CertificateScope,
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", P_CERT, scope, { ...config, body }, options);
  }

  /** `POST .../{resourceName}/certificates/{certificateName}/generateVerificationCode` */
  certificatesGenerateVerificationCode(
    scope: CertificateScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${P_CERT}/generateVerificationCode`, scope, config, options);
  }

  /** `POST .../{resourceName}/certificates/{certificateName}/verify` */
  certificatesVerify(
    scope: CertificateScope,
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${P_CERT}/verify`, scope, { ...config, body }, options);
  }

  /** `GET .../{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  iotHubResourceListEventHubConsumerGroups(
    scope: HubScope & { eventHubEndpointName: string },
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `${P_HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
      scope,
      config,
      options
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` */
  iotHubResourceDeleteEventHubConsumerGroup(
    scope: ConsumerGroupScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", P_CONSUMER, scope, config, options);
  }

  /** `GET .../ConsumerGroups/{name}` */
  iotHubResourceGetEventHubConsumerGroup(
    scope: ConsumerGroupScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", P_CONSUMER, scope, config, options);
  }

  /** `PUT .../ConsumerGroups/{name}` */
  iotHubResourceCreateEventHubConsumerGroup(
    scope: ConsumerGroupScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", P_CONSUMER, scope, config, options);
  }

  /** `POST .../{resourceName}/exportDevices` */
  iotHubResourceExportDevices(
    scope: HubScope,
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${P_HUB}/exportDevices`, scope, { ...config, body }, options);
  }

  /** `POST .../{resourceName}/importDevices` */
  iotHubResourceImportDevices(
    scope: HubScope,
    body: JsonObject,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${P_HUB}/importDevices`, scope, { ...config, body }, options);
  }

  /** `GET .../{resourceName}/jobs` */
  iotHubResourceListJobs(scope: HubScope, config: RequestConfig = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_HUB}/jobs`, scope, config, options);
  }

  /** `GET .../{resourceName}/jobs/{jobId}` */
  iotHubResourceGetJob(
    scope: HubScope & { jobId: string },
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_HUB}/jobs/{jobId}`, scope, config, options);
  }

  /** `POST .../{resourceName}/listkeys` */
  iotHubResourceListKeys(
    scope: HubScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${P_HUB}/listkeys`, scope, config, options);
  }

  /** `GET .../{resourceName}/quotaMetrics` */
  iotHubResourceGetQuotaMetrics(
    scope: HubScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_HUB}/quotaMetrics`, scope, config, options);
  }

  /** `GET .../{resourceName}/skus` */
  iotHubResourceGetValidSkus(
    scope: HubScope,
    config: RequestConfig = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${P_HUB}/skus`, scope, config, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    config: RequestConfig,
    options: RequestOptions
  ): Promise<T> {
    const path = this.expand(template, params);
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion };
    for (const [key, value] of Object.entries(config.query ?? {})) {
      if (value !== undefined) {
        query[key] = value;
      }
    }
    const url = this.buildUrl(path, query);
    const payload = config.body === undefined ? undefined : JSON.stringify(config.body);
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
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
