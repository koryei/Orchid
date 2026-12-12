/**
 * Request engine of the Azure IoT Hub management SDK.
 *
 * One generic retrying `fetch` pipeline (timeouts, abort forwarding,
 * `Retry-After` backoff, JSON decoding, origin locking) plus a thin typed
 * method per operation. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */
import { endpointByOperationId } from "./endpoints";
import type {
  CertificateBodyDescription,
  CertificateDescription,
  CertificateListDescription,
  CertificateVerificationDescription,
  CertificateWithNonceDescription,
  ClientOptions,
  EndpointHealthDataListResult,
  EventHubConsumerGroupInfo,
  EventHubConsumerGroupsListResult,
  ExportDevicesRequest,
  FailoverInput,
  FetchLike,
  ImportDevicesRequest,
  IotHubDescription,
  IotHubDescriptionListResult,
  IotHubNameAvailabilityInfo,
  IotHubQuotaMetricInfoListResult,
  IotHubSkuDescriptionListResult,
  JobResponse,
  JobResponseListResult,
  OperationInputs,
  OperationListResult,
  PathParams,
  QueryValue,
  RegistryStatistics,
  RequestOptions,
  SharedAccessSignatureAuthorizationRule,
  SharedAccessSignatureAuthorizationRuleListResult,
  TagsResource,
  TestAllRoutesInput,
  TestAllRoutesResult,
  TestRouteInput,
  TestRouteResult,
  UserSubscriptionQuotaListResult,
} from "./types";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-22-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

/** Error thrown when every attempt exceeded the configured per-attempt timeout. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

/** One parsed HTTP response. */
export interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Everything one call needs besides the operation and its path parameters. */
export interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string | undefined>;
  readonly signal?: AbortSignal;
}

/** Rejects header values carrying CRLF, which would split the header block. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new Error("The operation was aborted");
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      reject(abortReason(signal as AbortSignal));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

/** Substitutes `{placeholders}` of a path template with encoded values. */
export function fillPath(template: string, params: PathParams): string {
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Typed client for the Azure IoT Hub management API. */
export class IotHubClient {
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

  /** Calls any operation of the table by its operation id. */
  async callOperation<T = unknown>(
    operationId: string,
    params: PathParams = {},
    options: RequestOptions & { body?: unknown; headers?: Record<string, string | undefined> } = {}
  ): Promise<T> {
    const result = await this.send(operationId, params, options);
    return result.data as T;
  }

  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("Operations_List", {}, options);
  }

  listBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<IotHubDescriptionListResult> {
    return this.call<IotHubDescriptionListResult>("IotHubResource_ListBySubscription", { subscriptionId }, options);
  }

  checkNameAvailability(subscriptionId: string, body: OperationInputs, options: RequestOptions = {}): Promise<IotHubNameAvailabilityInfo> {
    return this.call<IotHubNameAvailabilityInfo>("IotHubResource_CheckNameAvailability", { subscriptionId }, { ...options, body });
  }

  getSubscriptionQuota(subscriptionId: string, options: RequestOptions = {}): Promise<UserSubscriptionQuotaListResult> {
    return this.call<UserSubscriptionQuotaListResult>("ResourceProviderCommon_GetSubscriptionQuota", { subscriptionId }, options);
  }

  listByResourceGroup(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<IotHubDescriptionListResult> {
    return this.call<IotHubDescriptionListResult>("IotHubResource_ListByResourceGroup", { subscriptionId, resourceGroupName }, options);
  }

  manualFailover(subscriptionId: string, resourceGroupName: string, iotHubName: string, body: FailoverInput, options: RequestOptions = {}): Promise<void> {
    return this.void("IotHub_ManualFailover", { subscriptionId, resourceGroupName, iotHubName }, { ...options, body });
  }

  testAllRoutes(subscriptionId: string, resourceGroupName: string, iotHubName: string, body: TestAllRoutesInput, options: RequestOptions = {}): Promise<TestAllRoutesResult> {
    return this.call<TestAllRoutesResult>("IotHubResource_TestAllRoutes", { subscriptionId, resourceGroupName, iotHubName }, { ...options, body });
  }

  testRoute(subscriptionId: string, resourceGroupName: string, iotHubName: string, body: TestRouteInput, options: RequestOptions = {}): Promise<TestRouteResult> {
    return this.call<TestRouteResult>("IotHubResource_TestRoute", { subscriptionId, resourceGroupName, iotHubName }, { ...options, body });
  }

  getEndpointHealth(subscriptionId: string, resourceGroupName: string, iotHubName: string, options: RequestOptions = {}): Promise<EndpointHealthDataListResult> {
    return this.call<EndpointHealthDataListResult>("IotHubResource_GetEndpointHealth", { subscriptionId, resourceGroupName, iotHubName }, options);
  }

  deleteIotHub(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.call<IotHubDescription>("IotHubResource_Delete", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  getIotHub(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.call<IotHubDescription>("IotHubResource_Get", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  updateIotHub(subscriptionId: string, resourceGroupName: string, resourceName: string, body: TagsResource, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.call<IotHubDescription>("IotHubResource_Update", { subscriptionId, resourceGroupName, resourceName }, { ...options, body });
  }

  createOrUpdateIotHub(subscriptionId: string, resourceGroupName: string, resourceName: string, body: IotHubDescription, ifMatch?: string, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.call<IotHubDescription>("IotHubResource_CreateOrUpdate", { subscriptionId, resourceGroupName, resourceName }, { ...options, body, headers: { "If-Match": ifMatch } });
  }

  getKeysForKeyName(subscriptionId: string, resourceGroupName: string, resourceName: string, keyName: string, options: RequestOptions = {}): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.call<SharedAccessSignatureAuthorizationRule>("IotHubResource_GetKeysForKeyName", { subscriptionId, resourceGroupName, resourceName, keyName }, options);
  }

  getStats(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<RegistryStatistics> {
    return this.call<RegistryStatistics>("IotHubResource_GetStats", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  listCertificates(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<CertificateListDescription> {
    return this.call<CertificateListDescription>("Certificates_ListByIotHub", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  deleteCertificate(subscriptionId: string, resourceGroupName: string, resourceName: string, certificateName: string, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.void("Certificates_Delete", { subscriptionId, resourceGroupName, resourceName, certificateName }, { ...options, headers: { "If-Match": ifMatch } });
  }

  getCertificate(subscriptionId: string, resourceGroupName: string, resourceName: string, certificateName: string, options: RequestOptions = {}): Promise<CertificateDescription> {
    return this.call<CertificateDescription>("Certificates_Get", { subscriptionId, resourceGroupName, resourceName, certificateName }, options);
  }

  createOrUpdateCertificate(subscriptionId: string, resourceGroupName: string, resourceName: string, certificateName: string, body: CertificateBodyDescription, ifMatch?: string, options: RequestOptions = {}): Promise<CertificateDescription> {
    return this.call<CertificateDescription>("Certificates_CreateOrUpdate", { subscriptionId, resourceGroupName, resourceName, certificateName }, { ...options, body, headers: { "If-Match": ifMatch } });
  }

  generateVerificationCode(subscriptionId: string, resourceGroupName: string, resourceName: string, certificateName: string, ifMatch: string, options: RequestOptions = {}): Promise<CertificateWithNonceDescription> {
    return this.call<CertificateWithNonceDescription>("Certificates_GenerateVerificationCode", { subscriptionId, resourceGroupName, resourceName, certificateName }, { ...options, headers: { "If-Match": ifMatch } });
  }

  verifyCertificate(subscriptionId: string, resourceGroupName: string, resourceName: string, certificateName: string, body: CertificateVerificationDescription, ifMatch: string, options: RequestOptions = {}): Promise<CertificateDescription> {
    return this.call<CertificateDescription>("Certificates_Verify", { subscriptionId, resourceGroupName, resourceName, certificateName }, { ...options, body, headers: { "If-Match": ifMatch } });
  }

  listEventHubConsumerGroups(subscriptionId: string, resourceGroupName: string, resourceName: string, eventHubEndpointName: string, options: RequestOptions = {}): Promise<EventHubConsumerGroupsListResult> {
    return this.call<EventHubConsumerGroupsListResult>("IotHubResource_ListEventHubConsumerGroups", { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName }, options);
  }

  deleteEventHubConsumerGroup(subscriptionId: string, resourceGroupName: string, resourceName: string, eventHubEndpointName: string, name: string, options: RequestOptions = {}): Promise<void> {
    return this.void("IotHubResource_DeleteEventHubConsumerGroup", { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name }, options);
  }

  getEventHubConsumerGroup(subscriptionId: string, resourceGroupName: string, resourceName: string, eventHubEndpointName: string, name: string, options: RequestOptions = {}): Promise<EventHubConsumerGroupInfo> {
    return this.call<EventHubConsumerGroupInfo>("IotHubResource_GetEventHubConsumerGroup", { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name }, options);
  }

  createEventHubConsumerGroup(subscriptionId: string, resourceGroupName: string, resourceName: string, eventHubEndpointName: string, name: string, options: RequestOptions = {}): Promise<EventHubConsumerGroupInfo> {
    return this.call<EventHubConsumerGroupInfo>("IotHubResource_CreateEventHubConsumerGroup", { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name }, options);
  }

  exportDevices(subscriptionId: string, resourceGroupName: string, resourceName: string, body: ExportDevicesRequest, options: RequestOptions = {}): Promise<JobResponse> {
    return this.call<JobResponse>("IotHubResource_ExportDevices", { subscriptionId, resourceGroupName, resourceName }, { ...options, body });
  }

  importDevices(subscriptionId: string, resourceGroupName: string, resourceName: string, body: ImportDevicesRequest, options: RequestOptions = {}): Promise<JobResponse> {
    return this.call<JobResponse>("IotHubResource_ImportDevices", { subscriptionId, resourceGroupName, resourceName }, { ...options, body });
  }

  listJobs(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<JobResponseListResult> {
    return this.call<JobResponseListResult>("IotHubResource_ListJobs", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  getJob(subscriptionId: string, resourceGroupName: string, resourceName: string, jobId: string, options: RequestOptions = {}): Promise<JobResponse> {
    return this.call<JobResponse>("IotHubResource_GetJob", { subscriptionId, resourceGroupName, resourceName, jobId }, options);
  }

  listKeys(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.call<SharedAccessSignatureAuthorizationRuleListResult>("IotHubResource_ListKeys", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  getQuotaMetrics(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<IotHubQuotaMetricInfoListResult> {
    return this.call<IotHubQuotaMetricInfoListResult>("IotHubResource_GetQuotaMetrics", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  getValidSkus(subscriptionId: string, resourceGroupName: string, resourceName: string, options: RequestOptions = {}): Promise<IotHubSkuDescriptionListResult> {
    return this.call<IotHubSkuDescriptionListResult>("IotHubResource_GetValidSkus", { subscriptionId, resourceGroupName, resourceName }, options);
  }

  private async call<T>(operationId: string, params: PathParams, options: SendOptions = {}): Promise<T> {
    const result = await this.send(operationId, params, options);
    return result.data as T;
  }

  private async void(operationId: string, params: PathParams, options: SendOptions = {}): Promise<void> {
    await this.send(operationId, params, options);
  }

  private async send(operationId: string, params: PathParams, options: SendOptions): Promise<RawResult> {
    const endpoint = endpointByOperationId(operationId);
    const path = fillPath(endpoint.path, params);
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;
    let timedOut = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortReason(options.signal);
      }
      const controller = new AbortController();
      let timedOutThisAttempt = false;
      const timer = setTimeout(() => {
        timedOutThisAttempt = true;
        controller.abort(new TimeoutError(`Request timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort(abortReason(options.signal as AbortSignal));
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }

        const response = await this.fetchFn(url, { method: endpoint.method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${endpoint.method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortReason(options.signal);
        }
        lastError = error;
        timedOut = timedOutThisAttempt;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (timedOut) {
      throw new TimeoutError(`Request timed out after ${this.timeoutMs}ms: ${endpoint.method} ${path}`);
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${endpoint.method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const retryAfter = header === null ? 0 : Number(header);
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
