/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub management API
 * (`apisguru-apis-azure.com-iothub-2019-11-04-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P_ROOT = "/providers/Microsoft.Devices/operations";
const P_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices";
const P_HUBS = `${P_SUB}/IotHubs`;
const P_HUB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const P_RES = `${P_HUB}/{resourceName}`;
const P_CERT = `${P_RES}/certificates/{certificateName}`;
const P_CG = `${P_RES}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P_ROOT, operationId: "Operations_List" },
  { method: "GET", path: P_HUBS, operationId: "IotHubResource_ListBySubscription" },
  { method: "POST", path: `${P_SUB}/checkNameAvailability`, operationId: "IotHubResource_CheckNameAvailability" },
  { method: "GET", path: `${P_SUB}/usages`, operationId: "ResourceProviderCommon_GetSubscriptionQuota" },
  { method: "GET", path: P_HUB, operationId: "IotHubResource_ListByResourceGroup" },
  { method: "POST", path: `${P_HUB}/{iotHubName}/failover`, operationId: "IotHub_ManualFailover" },
  { method: "POST", path: `${P_HUB}/{iotHubName}/routing/routes/$testall`, operationId: "IotHubResource_TestAllRoutes" },
  { method: "POST", path: `${P_HUB}/{iotHubName}/routing/routes/$testnew`, operationId: "IotHubResource_TestRoute" },
  { method: "GET", path: `${P_HUB}/{iotHubName}/routingEndpointsHealth`, operationId: "IotHubResource_GetEndpointHealth" },
  { method: "DELETE", path: P_RES, operationId: "IotHubResource_Delete" },
  { method: "GET", path: P_RES, operationId: "IotHubResource_Get" },
  { method: "PATCH", path: P_RES, operationId: "IotHubResource_Update" },
  { method: "PUT", path: P_RES, operationId: "IotHubResource_CreateOrUpdate" },
  { method: "POST", path: `${P_RES}/IotHubKeys/{keyName}/listkeys`, operationId: "IotHubResource_GetKeysForKeyName" },
  { method: "GET", path: `${P_RES}/IotHubStats`, operationId: "IotHubResource_GetStats" },
  { method: "GET", path: `${P_RES}/certificates`, operationId: "Certificates_ListByIotHub" },
  { method: "DELETE", path: P_CERT, operationId: "Certificates_Delete" },
  { method: "GET", path: P_CERT, operationId: "Certificates_Get" },
  { method: "PUT", path: P_CERT, operationId: "Certificates_CreateOrUpdate" },
  { method: "POST", path: `${P_CERT}/generateVerificationCode`, operationId: "Certificates_GenerateVerificationCode" },
  { method: "POST", path: `${P_CERT}/verify`, operationId: "Certificates_Verify" },
  { method: "GET", path: P_CG, operationId: "IotHubResource_ListEventHubConsumerGroups" },
  { method: "DELETE", path: `${P_CG}/{name}`, operationId: "IotHubResource_DeleteEventHubConsumerGroup" },
  { method: "GET", path: `${P_CG}/{name}`, operationId: "IotHubResource_GetEventHubConsumerGroup" },
  { method: "PUT", path: `${P_CG}/{name}`, operationId: "IotHubResource_CreateEventHubConsumerGroup" },
  { method: "POST", path: `${P_RES}/exportDevices`, operationId: "IotHubResource_ExportDevices" },
  { method: "POST", path: `${P_RES}/importDevices`, operationId: "IotHubResource_ImportDevices" },
  { method: "GET", path: `${P_RES}/jobs`, operationId: "IotHubResource_ListJobs" },
  { method: "GET", path: `${P_RES}/jobs/{jobId}`, operationId: "IotHubResource_GetJob" },
  { method: "POST", path: `${P_RES}/listkeys`, operationId: "IotHubResource_ListKeys" },
  { method: "GET", path: `${P_RES}/quotaMetrics`, operationId: "IotHubResource_GetQuotaMetrics" },
  { method: "GET", path: `${P_RES}/skus`, operationId: "IotHubResource_GetValidSkus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by the Azure management plane. */
export type JsonObject = Record<string, unknown>;

/** Path parameters keyed by their OpenAPI template name. */
export type PathParams = Record<string, string | undefined>;

/** Path parameters identifying a subscription-scoped resource collection. */
export interface SubscriptionPath {
  subscriptionId?: string;
}

/** Path parameters identifying an IoT hub. */
export interface HubPath extends SubscriptionPath {
  resourceGroupName: string;
  resourceName: string;
}

/** Path parameters identifying an IoT hub by its `iotHubName` template name. */
export interface HubNamePath extends SubscriptionPath {
  resourceGroupName: string;
  iotHubName: string;
}

/** Path parameters identifying one certificate of an IoT hub. */
export interface CertificatePath extends HubPath {
  certificateName: string;
}

/** Path parameters identifying one consumer group of an IoT hub endpoint. */
export interface ConsumerGroupPath extends HubPath {
  eventHubEndpointName: string;
  name: string;
}

/** Path parameters identifying one shared access policy of an IoT hub. */
export interface KeyPath extends HubPath {
  keyName: string;
}

/** Path parameters identifying one job of an IoT hub. */
export interface JobPath extends HubPath {
  jobId: string;
}

/** The common properties of an Azure resource. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The description of an IoT hub. */
export interface IotHubDescription extends AzureResource {
  readonly etag?: string;
  readonly properties?: JsonObject;
  readonly sku?: { readonly name: string; readonly capacity?: number; readonly tier?: string };
}

/** The X509 certificate of an IoT hub. */
export interface CertificateDescription extends AzureResource {
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** A page of results with an optional next link. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id substituted into `{subscriptionId}` path segments. */
  subscriptionId?: string;
  /** API version query parameter (default `2019-11-04`). */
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
  /** Extra query parameters merged over `api-version`. */
  query?: Record<string, QueryValue>;
  /** Extra headers merged into the request. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

interface SendOptions extends RequestOptions {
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
const DEFAULT_API_VERSION = "2019-11-04";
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

function readParam(params: object, name: string): string | undefined {
  const raw = (params as Record<string, unknown>)[name];
  return typeof raw === "string" && raw.length > 0 ? raw : undefined;
}

function fillPath(template: string, params: object, fallbackSubscription: string | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = readParam(params, name) ?? (name === "subscriptionId" ? fallbackSubscription : undefined);
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function tryParse(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as unknown as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure IoT Hub management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000-1111", accessToken: token });
 * const hubs = await client.listIotHubsBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for an endpoint template, filling path and query parameters. */
  buildUrl(template: string, path: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = fillPath(template, path, this.subscriptionId);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries({ "api-version": this.apiVersion, ...query })) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Devices/operations` */
  operationsList(o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("GET", P_ROOT, {}, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  listIotHubsBySubscription(p: SubscriptionPath = {}, o: RequestOptions = {}): Promise<ListResult<IotHubDescription>> {
    return this.send("GET", P_HUBS, p, o);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  checkNameAvailability(body: JsonObject, p: SubscriptionPath = {}, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_SUB}/checkNameAvailability`, p, { ...o, body });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages` */
  getSubscriptionQuota(p: SubscriptionPath = {}, o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("GET", `${P_SUB}/usages`, p, o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  listIotHubsByResourceGroup(
    p: SubscriptionPath & { resourceGroupName: string },
    o: RequestOptions = {}
  ): Promise<ListResult<IotHubDescription>> {
    return this.send("GET", P_HUB, p, o);
  }

  /** `POST .../IotHubs/{iotHubName}/failover` */
  manualFailover(p: HubNamePath, body: JsonObject, o: RequestOptions = {}): Promise<void> {
    return this.send("POST", `${P_HUB}/{iotHubName}/failover`, p, { ...o, body });
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testall` */
  testAllRoutes(p: HubNamePath, body: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_HUB}/{iotHubName}/routing/routes/$testall`, p, { ...o, body });
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testnew` */
  testRoute(p: HubNamePath, body: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_HUB}/{iotHubName}/routing/routes/$testnew`, p, { ...o, body });
  }

  /** `GET .../IotHubs/{iotHubName}/routingEndpointsHealth` */
  getEndpointHealth(p: HubNamePath, o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("GET", `${P_HUB}/{iotHubName}/routingEndpointsHealth`, p, o);
  }

  /** `DELETE .../IotHubs/{resourceName}` */
  deleteIotHub(p: HubPath, o: RequestOptions = {}): Promise<IotHubDescription> {
    return this.send("DELETE", P_RES, p, o);
  }

  /** `GET .../IotHubs/{resourceName}` */
  getIotHub(p: HubPath, o: RequestOptions = {}): Promise<IotHubDescription> {
    return this.send("GET", P_RES, p, o);
  }

  /** `PATCH .../IotHubs/{resourceName}` */
  updateIotHub(p: HubPath, body: JsonObject, o: RequestOptions = {}): Promise<IotHubDescription> {
    return this.send("PATCH", P_RES, p, { ...o, body });
  }

  /** `PUT .../IotHubs/{resourceName}` */
  createOrUpdateIotHub(p: HubPath, body: JsonObject, o: RequestOptions = {}): Promise<IotHubDescription> {
    return this.send("PUT", P_RES, p, { ...o, body });
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` */
  getKeysForKeyName(p: KeyPath, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_RES}/IotHubKeys/{keyName}/listkeys`, p, o);
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` */
  getIotHubStats(p: HubPath, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("GET", `${P_RES}/IotHubStats`, p, o);
  }

  /** `GET .../IotHubs/{resourceName}/certificates` */
  listCertificates(p: HubPath, o: RequestOptions = {}): Promise<ListResult<CertificateDescription>> {
    return this.send("GET", `${P_RES}/certificates`, p, o);
  }

  /** `DELETE .../IotHubs/{resourceName}/certificates/{certificateName}` */
  deleteCertificate(p: CertificatePath, o: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", P_CERT, p, o);
  }

  /** `GET .../IotHubs/{resourceName}/certificates/{certificateName}` */
  getCertificate(p: CertificatePath, o: RequestOptions = {}): Promise<CertificateDescription> {
    return this.send("GET", P_CERT, p, o);
  }

  /** `PUT .../IotHubs/{resourceName}/certificates/{certificateName}` */
  createOrUpdateCertificate(
    p: CertificatePath,
    body: JsonObject,
    o: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.send("PUT", P_CERT, p, { ...o, body });
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` */
  generateVerificationCode(p: CertificatePath, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_CERT}/generateVerificationCode`, p, o);
  }

  /** `POST .../certificates/{certificateName}/verify` */
  verifyCertificate(p: CertificatePath, body: JsonObject, o: RequestOptions = {}): Promise<CertificateDescription> {
    return this.send("POST", `${P_CERT}/verify`, p, { ...o, body });
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  listEventHubConsumerGroups(
    p: HubPath & { eventHubEndpointName: string },
    o: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.send("GET", P_CG, p, o);
  }

  /** `DELETE .../ConsumerGroups/{name}` */
  deleteEventHubConsumerGroup(p: ConsumerGroupPath, o: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", `${P_CG}/{name}`, p, o);
  }

  /** `GET .../ConsumerGroups/{name}` */
  getEventHubConsumerGroup(p: ConsumerGroupPath, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("GET", `${P_CG}/{name}`, p, o);
  }

  /** `PUT .../ConsumerGroups/{name}` */
  createEventHubConsumerGroup(p: ConsumerGroupPath, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("PUT", `${P_CG}/{name}`, p, o);
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` */
  exportDevices(p: HubPath, body: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_RES}/exportDevices`, p, { ...o, body });
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` */
  importDevices(p: HubPath, body: JsonObject, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("POST", `${P_RES}/importDevices`, p, { ...o, body });
  }

  /** `GET .../IotHubs/{resourceName}/jobs` */
  listJobs(p: HubPath, o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("GET", `${P_RES}/jobs`, p, o);
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` */
  getJob(p: JobPath, o: RequestOptions = {}): Promise<JsonObject> {
    return this.send("GET", `${P_RES}/jobs/{jobId}`, p, o);
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` */
  listKeys(p: HubPath, o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("POST", `${P_RES}/listkeys`, p, o);
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` */
  getQuotaMetrics(p: HubPath, o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("GET", `${P_RES}/quotaMetrics`, p, o);
  }

  /** `GET .../IotHubs/{resourceName}/skus` */
  getValidSkus(p: HubPath, o: RequestOptions = {}): Promise<ListResult<JsonObject>> {
    return this.send("GET", `${P_RES}/skus`, p, o);
  }

  private async send<T>(method: string, template: string, path: object, options: SendOptions): Promise<T> {
    const url = this.buildUrl(template, path, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return decode<T>(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, tryParse(text));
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
    throw new Error(`Request failed: ${method} ${template}`);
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
