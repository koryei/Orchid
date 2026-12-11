/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub resource-management API
 * (`apisguru-apis-azure.com-iothub-2016-02-03-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { CONSUMER_GROUP_PATH, HUB_PATH, SDK_ENDPOINTS } from "./endpoints";
import {
  LIMITS,
  assertSafeJson,
  assertSafePathSegment,
  assertSafeQuery,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";
import type {
  ClientOptions,
  CommonParams,
  ConsumerGroupParams,
  EventHubConsumerGroupInfo,
  EventHubConsumerGroupsListResult,
  ExportDevicesRequest,
  FetchLike,
  HubParams,
  ImportDevicesRequest,
  IotHubDescription,
  IotHubDescriptionListResult,
  IotHubNameAvailabilityInfo,
  IotHubQuotaMetricInfoListResult,
  IotHubSkuDescriptionListResult,
  JobResponse,
  JobResponseListResult,
  OperationInputs,
  QueryValue,
  RegistryStatistics,
  SharedAccessSignatureAuthorizationRule,
  SharedAccessSignatureAuthorizationRuleListResult,
  TokenProvider,
} from "./types";

export * from "./types";
export { SDK_ENDPOINTS } from "./endpoints";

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
const DEFAULT_API_VERSION = "2016-02-03";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return assertSafePathSegment(value, name);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure IoT Hub resource-management API.
 *
 * @example
 * const client = new IotHubClient({ subscriptionId, accessToken });
 * const hubs = await client.listBySubscription();
 */
export class IotHubClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private pendingToken: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(base);
    if (parsed.username.length > 0 || parsed.password.length > 0) {
      throw new Error("Credentials in the base URL are not allowed");
    }
    this.baseUrl = base;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    const fetchOption = options.fetch;
    this.fetchFn = fetchOption ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("//") || relative.includes("\\")) {
      throw new Error("Invalid request path");
    }
    const url = new URL(`${base}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.host !== new URL(base).host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQuery(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  async listBySubscription(params: CommonParams = {}): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs", { subscriptionId: this.subscription(params) }, this.query(params), undefined, params.signal);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  async checkNameAvailability(body: OperationInputs, params: CommonParams = {}): Promise<IotHubNameAvailabilityInfo> {
    return this.request<IotHubNameAvailabilityInfo>("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability", { subscriptionId: this.subscription(params) }, this.query(params), body, params.signal);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  async listByResourceGroup(params: CommonParams & { resourceGroupName: string }): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs", { subscriptionId: this.subscription(params), resourceGroupName: params.resourceGroupName }, this.query(params), undefined, params.signal);
  }

  /** `GET .../IotHubs/{resourceName}` */
  async get(params: HubParams): Promise<IotHubDescription> {
    return this.request<IotHubDescription>("GET", HUB_PATH, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `PUT .../IotHubs/{resourceName}` */
  async createOrUpdate(body: IotHubDescription, params: HubParams): Promise<IotHubDescription> {
    return this.request<IotHubDescription>("PUT", HUB_PATH, this.hubPath(params), this.query(params), body, params.signal);
  }

  /** `DELETE .../IotHubs/{resourceName}` */
  async delete(params: HubParams): Promise<IotHubDescription | undefined> {
    return this.request<IotHubDescription | undefined>("DELETE", HUB_PATH, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` */
  async getKeysForKeyName(params: HubParams & { keyName: string }): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>("POST", `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`, { ...this.hubPath(params), keyName: params.keyName }, this.query(params), undefined, params.signal);
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` */
  async listKeys(params: HubParams): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>("POST", `${HUB_PATH}/listkeys`, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` */
  async getStats(params: HubParams): Promise<RegistryStatistics> {
    return this.request<RegistryStatistics>("GET", `${HUB_PATH}/IotHubStats`, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` */
  async getQuotaMetrics(params: HubParams): Promise<IotHubQuotaMetricInfoListResult> {
    return this.request<IotHubQuotaMetricInfoListResult>("GET", `${HUB_PATH}/quotaMetrics`, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `GET .../IotHubs/{resourceName}/skus` */
  async getValidSkus(params: HubParams): Promise<IotHubSkuDescriptionListResult> {
    return this.request<IotHubSkuDescriptionListResult>("GET", `${HUB_PATH}/skus`, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `GET .../IotHubs/{resourceName}/jobs` */
  async listJobs(params: HubParams): Promise<JobResponseListResult> {
    return this.request<JobResponseListResult>("GET", `${HUB_PATH}/jobs`, this.hubPath(params), this.query(params), undefined, params.signal);
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` */
  async getJob(params: HubParams & { jobId: string }): Promise<JobResponse> {
    return this.request<JobResponse>("GET", `${HUB_PATH}/jobs/{jobId}`, { ...this.hubPath(params), jobId: params.jobId }, this.query(params), undefined, params.signal);
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` */
  async exportDevices(body: ExportDevicesRequest, params: HubParams): Promise<JobResponse> {
    return this.request<JobResponse>("POST", `${HUB_PATH}/exportDevices`, this.hubPath(params), this.query(params), body, params.signal);
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` */
  async importDevices(body: ImportDevicesRequest, params: HubParams): Promise<JobResponse> {
    return this.request<JobResponse>("POST", `${HUB_PATH}/importDevices`, this.hubPath(params), this.query(params), body, params.signal);
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  async listEventHubConsumerGroups(params: HubParams & { eventHubEndpointName: string }): Promise<EventHubConsumerGroupsListResult> {
    return this.request<EventHubConsumerGroupsListResult>("GET", `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`, { ...this.hubPath(params), eventHubEndpointName: params.eventHubEndpointName }, this.query(params), undefined, params.signal);
  }

  /** `GET .../ConsumerGroups/{name}` */
  async getEventHubConsumerGroup(params: ConsumerGroupParams): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>("GET", CONSUMER_GROUP_PATH, this.consumerGroupPath(params), this.query(params), undefined, params.signal);
  }

  /** `PUT .../ConsumerGroups/{name}` */
  async createEventHubConsumerGroup(params: ConsumerGroupParams): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>("PUT", CONSUMER_GROUP_PATH, this.consumerGroupPath(params), this.query(params), undefined, params.signal);
  }

  /** `DELETE .../ConsumerGroups/{name}` */
  async deleteEventHubConsumerGroup(params: ConsumerGroupParams): Promise<void> {
    await this.request<undefined>("DELETE", CONSUMER_GROUP_PATH, this.consumerGroupPath(params), this.query(params), undefined, params.signal);
  }

  private subscription(params: CommonParams): string {
    const value = params.subscriptionId ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return value;
  }

  private hubPath(params: HubParams): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      resourceName: params.resourceName,
    };
  }

  private consumerGroupPath(params: ConsumerGroupParams): Record<string, string> {
    return { ...this.hubPath(params), eventHubEndpointName: params.eventHubEndpointName, name: params.name };
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  /** Single-flight token resolution: concurrent callers share one refresh. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.pendingToken === undefined) {
      this.pendingToken = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .catch(() => {
          throw new Error("Token refresh failed");
        })
        .finally(() => {
          this.pendingToken = undefined;
        });
    }
    return this.pendingToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const token = await this.resolveToken();
    const secrets: readonly (string | undefined)[] = [this.accessToken, token];

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          const text = await response.text();
          if (text.length > LIMITS.stringLength) {
            throw new ApiError("Response body too large", response.status, undefined);
          }
          return decode<T>(text);
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const message = redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets);
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, secrets));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new IotHubClient(options)`. */
export function createClient(options: ClientOptions = {}): IotHubClient {
  return new IotHubClient(options);
}
