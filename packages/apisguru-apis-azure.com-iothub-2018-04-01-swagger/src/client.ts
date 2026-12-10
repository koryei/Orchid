/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub API
 * (`apisguru-apis-azure.com-iothub-2018-04-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Devices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
    operationId: "IotHubResource_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
    operationId: "IotHubResource_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
    operationId: "IotHubResource_ListByResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall",
    operationId: "IotHubResource_TestAllRoutes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew",
    operationId: "IotHubResource_TestRoute",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth",
    operationId: "IotHubResource_GetEndpointHealth",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
    operationId: "IotHubResource_GetKeysForKeyName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
    operationId: "IotHubResource_GetStats",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
    operationId: "Certificates_ListByIotHub",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
    operationId: "Certificates_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
    operationId: "Certificates_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
    operationId: "Certificates_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
    operationId: "Certificates_GenerateVerificationCode",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
    operationId: "Certificates_Verify",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
    operationId: "IotHubResource_ListEventHubConsumerGroups",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
    operationId: "IotHubResource_DeleteEventHubConsumerGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
    operationId: "IotHubResource_GetEventHubConsumerGroup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
    operationId: "IotHubResource_CreateEventHubConsumerGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
    operationId: "IotHubResource_ExportDevices",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
    operationId: "IotHubResource_ImportDevices",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
    operationId: "IotHubResource_ListJobs",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
    operationId: "IotHubResource_GetJob",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
    operationId: "IotHubResource_ListKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
    operationId: "IotHubResource_GetQuotaMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
    operationId: "IotHubResource_GetValidSkus",
  },
];

/** Recursive JSON value returned by the Azure IoT Hub REST API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

/** JSON object returned by the Azure IoT Hub REST API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version sent as the `api-version` query parameter. */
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
  apiVersion?: string;
  ifMatch?: string;
}

/** Low-level request parameters used by every generated method. */
export interface CallParams extends RequestOptions {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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
const DEFAULT_API_VERSION = "2018-04-01";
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

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure IoT Hub API.
 *
 * @example
 * const client = new OrchidClient();
 * const hubs = await client.iotHubResourceListBySubscription("sub-id");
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

  /** Expand `{param}` placeholders of an OpenAPI path template. */
  expandPath(template: string, params: Record<string, string> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Execute one OpenAPI operation. */
  async request<T = JsonValue>(method: string, pathTemplate: string, params: CallParams = {}): Promise<T> {
    const path = this.expandPath(pathTemplate, params.path);
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
      ...params.query,
    };
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (params.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(params.ifMatch));
        }
        let body: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

  /** `GET /providers/Microsoft.Devices/operations` */
  operationsList(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/providers/Microsoft.Devices/operations", options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  iotHubResourceListBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs", {
      ...options,
      path: { subscriptionId },
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  iotHubResourceCheckNameAvailability(
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability", {
      ...options,
      path: { subscriptionId },
      body,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages` */
  resourceProviderCommonGetSubscriptionQuota(subscriptionId: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages", {
      ...options,
      path: { subscriptionId },
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  iotHubResourceListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
      { ...options, path: { subscriptionId, resourceGroupName } }
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testall` */
  iotHubResourceTestAllRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall",
      { ...options, path: { subscriptionId, resourceGroupName, iotHubName }, body }
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testnew` */
  iotHubResourceTestRoute(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew",
      { ...options, path: { subscriptionId, resourceGroupName, iotHubName }, body }
    );
  }

  /** `GET .../IotHubs/{iotHubName}/routingEndpointsHealth` */
  iotHubResourceGetEndpointHealth(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth",
      { ...options, path: { subscriptionId, resourceGroupName, iotHubName } }
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` */
  iotHubResourceDelete(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}` */
  iotHubResourceGet(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `PATCH .../IotHubs/{resourceName}` */
  iotHubResourceUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName }, body }
    );
  }

  /** `PUT .../IotHubs/{resourceName}` */
  iotHubResourceCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName }, body }
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` */
  iotHubResourceGetKeysForKeyName(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    keyName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, keyName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` */
  iotHubResourceGetStats(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates` */
  certificatesListByIotHub(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `DELETE .../IotHubs/{resourceName}/certificates/{certificateName}` */
  certificatesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, certificateName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates/{certificateName}` */
  certificatesGet(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, certificateName } }
    );
  }

  /** `PUT .../IotHubs/{resourceName}/certificates/{certificateName}` */
  certificatesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, certificateName }, body }
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` */
  certificatesGenerateVerificationCode(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, certificateName } }
    );
  }

  /** `POST .../certificates/{certificateName}/verify` */
  certificatesVerify(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, certificateName }, body }
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  iotHubResourceListEventHubConsumerGroups(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName } }
    );
  }

  /** `DELETE .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}` */
  iotHubResourceDeleteEventHubConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name } }
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}` */
  iotHubResourceGetEventHubConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name } }
    );
  }

  /** `PUT .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}` */
  iotHubResourceCreateEventHubConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name } }
    );
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` */
  iotHubResourceExportDevices(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName }, body }
    );
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` */
  iotHubResourceImportDevices(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName }, body }
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs` */
  iotHubResourceListJobs(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` */
  iotHubResourceGetJob(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    jobId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName, jobId } }
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` */
  iotHubResourceListKeys(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` */
  iotHubResourceGetQuotaMetrics(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }

  /** `GET .../IotHubs/{resourceName}/skus` */
  iotHubResourceGetValidSkus(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
      { ...options, path: { subscriptionId, resourceGroupName, resourceName } }
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
