/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub resource provider
 * (`Microsoft.Devices`, api-version 2019-07-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafeHeaderName,
  assertSafePathTemplate,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathParam,
} from "./security";
import type {
  CertificateBodyDescription,
  CertificateDescription,
  CertificateListDescription,
  CertificateParams,
  CertificateVerificationDescription,
  CertificateWithNonceDescription,
  ClientOptions,
  ConsumerGroupParams,
  EndpointHealthDataListResult,
  EndpointSpec,
  EventHubConsumerGroupInfo,
  EventHubConsumerGroupsListResult,
  EventHubEndpointParams,
  ExportDevicesRequest,
  FailoverInput,
  FetchLike,
  HubParams,
  ImportDevicesRequest,
  IotHubDescription,
  IotHubDescriptionListResult,
  IotHubNameAvailabilityInfo,
  IotHubQuotaMetricInfoListResult,
  IotHubSkuDescriptionListResult,
  JobParams,
  JobResponse,
  JobResponseListResult,
  KeyParams,
  NamedHubParams,
  OperationInputs,
  OperationListResult,
  PathValue,
  QueryValue,
  RegistryStatistics,
  RequestOptions,
  ResourceGroupParams,
  SharedAccessSignatureAuthorizationRule,
  SharedAccessSignatureAuthorizationRuleListResult,
  SubscriptionParams,
  TestAllRoutesInput,
  TestAllRoutesResult,
  TestRouteInput,
  TestRouteResult,
  UserSubscriptionQuotaListResult,
} from "./types";

export type * from "./types";

const SUB = "/subscriptions/{subscriptionId}";
const DEVICES = `${SUB}/providers/Microsoft.Devices`;
const RG_HUBS = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs`;
const HUB = `${RG_HUBS}/{resourceName}`;
const NAMED_HUB = `${RG_HUBS}/{iotHubName}`;
const CERT = `${HUB}/certificates/{certificateName}`;
const GROUPS = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const OP = "IotHubResource_";

/**
 * One row per OpenAPI operation: `[method, path, operationId, layout]`.
 *
 * The layout letters describe the positional arguments after the first
 * parameter: `b` = request body, `i` = `If-Match` value, `o` = per-call
 * options and `O` = the call takes options only (no path parameters).
 */
const ROWS: readonly (readonly [string, string, string, string])[] = [
  ["GET", "/providers/Microsoft.Devices/operations", "Operations_List", "O"],
  ["GET", `${DEVICES}/IotHubs`, `${OP}ListBySubscription`, "o"],
  ["POST", `${DEVICES}/checkNameAvailability`, `${OP}CheckNameAvailability`, "bo"],
  ["GET", `${DEVICES}/usages`, "ResourceProviderCommon_GetSubscriptionQuota", "o"],
  ["GET", RG_HUBS, `${OP}ListByResourceGroup`, "o"],
  ["POST", `${NAMED_HUB}/failover`, "IotHub_ManualFailover", "bo"],
  ["POST", `${NAMED_HUB}/routing/routes/$testall`, `${OP}TestAllRoutes`, "bo"],
  ["POST", `${NAMED_HUB}/routing/routes/$testnew`, `${OP}TestRoute`, "bo"],
  ["GET", `${NAMED_HUB}/routingEndpointsHealth`, `${OP}GetEndpointHealth`, "o"],
  ["DELETE", HUB, `${OP}Delete`, "o"],
  ["GET", HUB, `${OP}Get`, "o"],
  ["PATCH", HUB, `${OP}Update`, "bo"],
  ["PUT", HUB, `${OP}CreateOrUpdate`, "boi"],
  ["POST", `${HUB}/IotHubKeys/{keyName}/listkeys`, `${OP}GetKeysForKeyName`, "o"],
  ["GET", `${HUB}/IotHubStats`, `${OP}GetStats`, "o"],
  ["GET", `${HUB}/certificates`, "Certificates_ListByIotHub", "o"],
  ["DELETE", CERT, "Certificates_Delete", "io"],
  ["GET", CERT, "Certificates_Get", "o"],
  ["PUT", CERT, "Certificates_CreateOrUpdate", "boi"],
  ["POST", `${CERT}/generateVerificationCode`, "Certificates_GenerateVerificationCode", "io"],
  ["POST", `${CERT}/verify`, "Certificates_Verify", "bio"],
  ["GET", GROUPS, `${OP}ListEventHubConsumerGroups`, "o"],
  ["DELETE", `${GROUPS}/{name}`, `${OP}DeleteEventHubConsumerGroup`, "o"],
  ["GET", `${GROUPS}/{name}`, `${OP}GetEventHubConsumerGroup`, "o"],
  ["PUT", `${GROUPS}/{name}`, `${OP}CreateEventHubConsumerGroup`, "o"],
  ["POST", `${HUB}/exportDevices`, `${OP}ExportDevices`, "bo"],
  ["POST", `${HUB}/importDevices`, `${OP}ImportDevices`, "bo"],
  ["GET", `${HUB}/jobs`, `${OP}ListJobs`, "o"],
  ["GET", `${HUB}/jobs/{jobId}`, `${OP}GetJob`, "o"],
  ["POST", `${HUB}/listkeys`, `${OP}ListKeys`, "o"],
  ["GET", `${HUB}/quotaMetrics`, `${OP}GetQuotaMetrics`, "o"],
  ["GET", `${HUB}/skus`, `${OP}GetValidSkus`, "o"],
];

/**
 * 100% of the operations defined in the OpenAPI document.
 *
 * This table is the single source of truth for route method/path pairs: the
 * client methods address an operation by its table index, so every path
 * template is stored (and compressed) exactly once.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Look up one path parameter on an arbitrary scoped parameter object. */
function pathValue(params: object, key: string): PathValue | undefined {
  const record = params as Record<string, PathValue | undefined>;
  const value = record[key];
  if (value === undefined && key === "name") {
    return record.consumerGroupName;
  }
  return value;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

const BASE = "https://management.azure.com";
const VERSION = "2019-07-01-preview";

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (!text) {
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

/** Typed client for the Azure IoT Hub resource provider. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly v: string;
  private readonly a: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly m: number;
  private readonly d: number;
  private readonly r: number;
  private readonly f: FetchLike;
  private p: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.v = options.apiVersion ?? VERSION;
    this.a = options.accessToken;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.m = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.r = options.retryAfterMs ?? 2_000;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: object = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    assertSafePathTemplate(pathTemplate);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathValue(pathParams, key);
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Dispatch one operation by its index in {@link SDK_ENDPOINTS}: the single
   * request path shared by every client method.
   */
  async dispatch<T>(
    index: number,
    pathParams: object,
    options: RequestOptions = {},
    body?: unknown,
    ifMatch?: string
  ): Promise<T> {
    const { method, path } = SDK_ENDPOINTS[index]!;
    const url = this.buildUrl(path, pathParams, { "api-version": options.apiVersion ?? this.v });
    const extraHeaders = ifMatch ? { "If-Match": ifMatch } : {};

    for (let attempt = 0; attempt <= this.m; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted === true) {
        controller.abort();
      } else {
        options.signal?.addEventListener("abort", forwardAbort, { once: true });
      }
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.h, ...extraHeaders })) {
          headers.set(assertSafeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        token = await this.token();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(sanitizeJson(body));
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 429 || (response.status > 501 && response.status < 505)) {
          if (attempt < this.m) {
            const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
            await wait(
              Number.isFinite(retryAfter) && retryAfter > 0
                ? Math.min(retryAfter * 1000, this.r)
                : this.d * (attempt + 1)
            );
            continue;
          }
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = controller.signal.aborted;
        if (attempt < this.m && !aborted) {
          await wait(this.d * (attempt + 1));
          continue;
        }
        const message = aborted
          ? `Request aborted after ${this.t}ms for ${method} ${path}`
          : error instanceof Error
            ? error.message
            : "Request failed";
        throw new Error(redactSecrets(message, token));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Resolve the bearer token with a single-flight guard so that concurrent
   * requests never trigger overlapping refresh calls (OAuth refresh mutex).
   */
  private async token(): Promise<string | undefined> {
    const a = this.a;
    if (typeof a !== "function") {
      return a;
    }
    if (this.p === null) {
      this.p = Promise.resolve()
        .then(() => a())
        .finally(() => {
          this.p = null;
        });
    }
    return this.p;
  }
}

/** One generated client method. */
type Method = (params: object, a?: unknown, b?: unknown, c?: unknown) => Promise<unknown>;

const proto = OrchidClient.prototype as unknown as Record<string, Method>;

ROWS.forEach(([, , operationId, layout], index) => {
  const name = (operationId.charAt(0).toLowerCase() + operationId.slice(1)).replace(
    /_([A-Za-z])/g,
    (_m, c: string) => c.toUpperCase()
  );
  const optionsOnly = layout === "O";
  proto[name] = async function (
    this: OrchidClient,
    params: object,
    a?: unknown,
    b?: unknown,
    c?: unknown
  ): Promise<unknown> {
    const args: unknown[] = optionsOnly ? [params] : [a, b, c];
    return this.dispatch(
      index,
      optionsOnly ? {} : params,
      args[optionsOnly ? 0 : layout.indexOf("o")] as RequestOptions | undefined,
      args[layout.indexOf("b")],
      args[layout.indexOf("i")] as string | undefined
    );
  };
});

/** Typed surface of {@link OrchidClient}; every method is one endpoint row. */
export interface OrchidClient {
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  iotHubResourceListBySubscription(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<IotHubDescriptionListResult>;
  iotHubResourceCheckNameAvailability(
    params: SubscriptionParams,
    body: OperationInputs,
    options?: RequestOptions
  ): Promise<IotHubNameAvailabilityInfo>;
  resourceProviderCommonGetSubscriptionQuota(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<UserSubscriptionQuotaListResult>;
  iotHubResourceListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<IotHubDescriptionListResult>;
  iotHubManualFailover(params: NamedHubParams, body: FailoverInput, options?: RequestOptions): Promise<void>;
  iotHubResourceTestAllRoutes(
    params: NamedHubParams,
    body: TestAllRoutesInput,
    options?: RequestOptions
  ): Promise<TestAllRoutesResult>;
  iotHubResourceTestRoute(
    params: NamedHubParams,
    body: TestRouteInput,
    options?: RequestOptions
  ): Promise<TestRouteResult>;
  iotHubResourceGetEndpointHealth(
    params: NamedHubParams,
    options?: RequestOptions
  ): Promise<EndpointHealthDataListResult>;
  iotHubResourceDelete(params: HubParams, options?: RequestOptions): Promise<IotHubDescription | undefined>;
  iotHubResourceGet(params: HubParams, options?: RequestOptions): Promise<IotHubDescription>;
  iotHubResourceUpdate(
    params: HubParams,
    body: { readonly tags?: Record<string, string> },
    options?: RequestOptions
  ): Promise<IotHubDescription>;
  iotHubResourceCreateOrUpdate(
    params: HubParams,
    body: IotHubDescription,
    options?: RequestOptions,
    ifMatch?: string
  ): Promise<IotHubDescription>;
  iotHubResourceGetKeysForKeyName(
    params: KeyParams,
    options?: RequestOptions
  ): Promise<SharedAccessSignatureAuthorizationRule>;
  iotHubResourceGetStats(params: HubParams, options?: RequestOptions): Promise<RegistryStatistics>;
  certificatesListByIotHub(params: HubParams, options?: RequestOptions): Promise<CertificateListDescription>;
  certificatesDelete(params: CertificateParams, ifMatch: string, options?: RequestOptions): Promise<void>;
  certificatesGet(params: CertificateParams, options?: RequestOptions): Promise<CertificateDescription>;
  certificatesCreateOrUpdate(
    params: CertificateParams,
    body: CertificateBodyDescription,
    options?: RequestOptions,
    ifMatch?: string
  ): Promise<CertificateDescription>;
  certificatesGenerateVerificationCode(
    params: CertificateParams,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<CertificateWithNonceDescription>;
  certificatesVerify(
    params: CertificateParams,
    body: CertificateVerificationDescription,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<CertificateDescription>;
  iotHubResourceListEventHubConsumerGroups(
    params: EventHubEndpointParams,
    options?: RequestOptions
  ): Promise<EventHubConsumerGroupsListResult>;
  iotHubResourceDeleteEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options?: RequestOptions
  ): Promise<void>;
  iotHubResourceGetEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options?: RequestOptions
  ): Promise<EventHubConsumerGroupInfo>;
  iotHubResourceCreateEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options?: RequestOptions
  ): Promise<EventHubConsumerGroupInfo>;
  iotHubResourceExportDevices(
    params: HubParams,
    body: ExportDevicesRequest,
    options?: RequestOptions
  ): Promise<JobResponse>;
  iotHubResourceImportDevices(
    params: HubParams,
    body: ImportDevicesRequest,
    options?: RequestOptions
  ): Promise<JobResponse>;
  iotHubResourceListJobs(params: HubParams, options?: RequestOptions): Promise<JobResponseListResult>;
  iotHubResourceGetJob(params: JobParams, options?: RequestOptions): Promise<JobResponse>;
  iotHubResourceListKeys(
    params: HubParams,
    options?: RequestOptions
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult>;
  iotHubResourceGetQuotaMetrics(
    params: HubParams,
    options?: RequestOptions
  ): Promise<IotHubQuotaMetricInfoListResult>;
  iotHubResourceGetValidSkus(
    params: HubParams,
    options?: RequestOptions
  ): Promise<IotHubSkuDescriptionListResult>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
