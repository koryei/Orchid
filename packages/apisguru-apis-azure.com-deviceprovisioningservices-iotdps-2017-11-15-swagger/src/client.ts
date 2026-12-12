/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service (iotDps) resource provider, API version 2017-11-15.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound request is hardened: origin-locked URLs, strict path-segment
 * encoding, header/query sanitising, prototype-pollution and denial-of-service
 * guards for JSON payloads, single-flight credential refresh, and secret
 * redaction in error messages.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeJson,
  assertSafeQueryKey,
  assertSafeQueryValue,
  encodePathSegment,
  redactSecrets,
  sanitizeHeaderValue,
} from "./security";
import type {
  AsyncOperationResult,
  CertificateBodyDescription,
  CertificateListDescription,
  CertificateParams,
  CertificateQuery,
  CertificateResponse,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  IotDpsSkuDefinitionListResult,
  NameAvailabilityInfo,
  OperationInputs,
  OperationListResult,
  OperationResultParams,
  OperationsListParams,
  ProvisioningServiceDescription,
  ProvisioningServiceDescriptionListResult,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  ServiceParams,
  SharedAccessSignatureAuthorizationRule,
  SharedAccessSignatureAuthorizationRuleListResult,
  SubscriptionParams,
  TagsResource,
  VerificationCodeRequest,
  VerificationCodeResponse,
} from "./types";

export type * from "./types";

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
const CERTIFICATE = `${SERVICE}/certificates/{certificateName}`;
const SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices";

/** One row per OpenAPI operation: `METHOD|path|operationId`. */
const ROWS: readonly string[] = [
  "GET|/providers/Microsoft.Devices/operations|Operations_List",
  `POST|${SUBSCRIPTION}/checkProvisioningServiceNameAvailability|IotDpsResource_CheckProvisioningServiceNameAvailability`,
  `GET|${SUBSCRIPTION}/provisioningServices|IotDpsResource_ListBySubscription`,
  `GET|/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices|IotDpsResource_ListByResourceGroup`,
  `DELETE|${SERVICE}|IotDpsResource_Delete`,
  `GET|${SERVICE}|IotDpsResource_Get`,
  `PATCH|${SERVICE}|IotDpsResource_Update`,
  `PUT|${SERVICE}|IotDpsResource_CreateOrUpdate`,
  `GET|${SERVICE}/certificates|DpsCertificate_List`,
  `DELETE|${CERTIFICATE}|DpsCertificate_Delete`,
  `GET|${CERTIFICATE}|DpsCertificate_Get`,
  `PUT|${CERTIFICATE}|DpsCertificate_CreateOrUpdate`,
  `POST|${CERTIFICATE}/generateVerificationCode|DpsCertificate_GenerateVerificationCode`,
  `POST|${CERTIFICATE}/verify|DpsCertificate_VerifyCertificate`,
  `POST|${SERVICE}/keys/{keyName}/listkeys|IotDpsResource_ListKeysForKeyName`,
  `POST|${SERVICE}/listkeys|IotDpsResource_ListKeys`,
  `GET|${SERVICE}/operationresults/{operationId}|IotDpsResource_GetOperationResult`,
  `GET|${SERVICE}/skus|IotDpsResource_listValidSkus`,
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split("|");
  return { method, path, operationId };
});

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-11-15";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Substitute `{name}` placeholders with strict-encoded path parameters. */
function fill(path: string, params: object): string {
  const record = params as unknown as Record<string, unknown>;
  return path.replace(/\{(\w+)\}/g, (_all, name: string) => encodePathSegment(String(record[name] ?? ""), name));
}

/** Deep-copy a parsed JSON response, dropping prototype-polluting keys. */
function sanitizeJson(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item));
  }
  const record = value as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    out[key] = sanitizeJson(record[key]);
  }
  return out;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text));
    }
    return text;
  }
  return sanitizeJson(parsed);
}

/** Forward certificate metadata as `certificate.*` query parameters. */
function certQuery(certificate: CertificateQuery | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(certificate ?? {})) {
    out[`certificate.${key}`] = value as QueryValue;
  }
  return out;
}

/** Path/header/query fields shared by every call. */
interface CallParams {
  apiVersion?: string;
  ifMatch?: string;
  certificate?: CertificateQuery;
}

/**
 * Typed client for the Azure Device Provisioning Service resource provider.
 *
 * @example
 * const client = new IotDpsClient({ accessToken: token });
 * const services = await client.listBySubscription({ subscriptionId: "sub" });
 */
export class IotDpsClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private accessToken: string | undefined;
  private refreshing: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const basePath = base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname;
    const url = new URL(`${base.origin}${basePath}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryKey(key);
        assertSafeQueryValue(text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Devices/operations` — list all available REST API operations. */
  operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call("GET", "/providers/Microsoft.Devices/operations", params, undefined, options);
  }

  /** `POST .../checkProvisioningServiceNameAvailability` — check whether a service name is usable. */
  checkProvisioningServiceNameAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<NameAvailabilityInfo> {
    return this.call("POST", `${SUBSCRIPTION}/checkProvisioningServiceNameAvailability`, params, params.body, options);
  }

  /** `GET .../providers/Microsoft.Devices/provisioningServices` — list by subscription. */
  listBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescriptionListResult> {
    return this.call("GET", `${SUBSCRIPTION}/provisioningServices`, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices` — list by resource group. */
  listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescriptionListResult> {
    return this.call(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      params,
      undefined,
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}` — get metadata without SAS keys. */
  getProvisioningService(params: ServiceParams, options: RequestOptions = {}): Promise<ProvisioningServiceDescription> {
    return this.call("GET", SERVICE, params, undefined, options);
  }

  /** `PUT .../provisioningServices/{provisioningServiceName}` — create or update a provisioning service. */
  createOrUpdateProvisioningService(
    params: ServiceParams & { body: ProvisioningServiceDescription },
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.call("PUT", SERVICE, params, params.body, options);
  }

  /** `PATCH .../provisioningServices/{provisioningServiceName}` — update the tags of a provisioning service. */
  updateProvisioningService(
    params: ServiceParams & { body: TagsResource },
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.call("PATCH", SERVICE, params, params.body, options);
  }

  /** `DELETE .../provisioningServices/{provisioningServiceName}` — delete a provisioning service. */
  deleteProvisioningService(params: ServiceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DELETE", SERVICE, params, undefined, options);
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/certificates` — list certificates. */
  listCertificates(params: ServiceParams, options: RequestOptions = {}): Promise<CertificateListDescription> {
    return this.call("GET", `${SERVICE}/certificates`, params, undefined, options);
  }

  /** `GET .../certificates/{certificateName}` — get one certificate. */
  getCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<CertificateResponse> {
    return this.call("GET", CERTIFICATE, params, undefined, options);
  }

  /** `PUT .../certificates/{certificateName}` — add or update a certificate. */
  createOrUpdateCertificate(
    params: CertificateParams & { body: CertificateBodyDescription },
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.call("PUT", CERTIFICATE, params, params.body, options);
  }

  /** `DELETE .../certificates/{certificateName}` — delete a certificate. */
  deleteCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DELETE", CERTIFICATE, params, undefined, options);
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` — proof-of-possession code. */
  generateVerificationCode(params: CertificateParams, options: RequestOptions = {}): Promise<VerificationCodeResponse> {
    return this.call("POST", `${CERTIFICATE}/generateVerificationCode`, params, undefined, options);
  }

  /** `POST .../certificates/{certificateName}/verify` — verify certificate private key possession. */
  verifyCertificate(
    params: CertificateParams & { body: VerificationCodeRequest },
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.call("POST", `${CERTIFICATE}/verify`, params, params.body, options);
  }

  /** `POST .../provisioningServices/{provisioningServiceName}/listkeys` — list the SAS keys. */
  listKeys(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.call("POST", `${SERVICE}/listkeys`, params, undefined, options);
  }

  /** `POST .../provisioningServices/{provisioningServiceName}/keys/{keyName}/listkeys` — keys for one policy. */
  listKeysForKeyName(
    params: ServiceParams & { keyName: string },
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.call("POST", `${SERVICE}/keys/{keyName}/listkeys`, params, undefined, options);
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/operationresults/{operationId}` — poll a long running operation. */
  getOperationResult(params: OperationResultParams, options: RequestOptions = {}): Promise<AsyncOperationResult> {
    return this.request(
      "GET",
      fill(`${SERVICE}/operationresults/{operationId}`, params),
      { asyncinfo: params.asyncinfo, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/skus` — valid SKUs and tiers. */
  listValidSkus(params: ServiceParams, options: RequestOptions = {}): Promise<IotDpsSkuDefinitionListResult> {
    return this.call("GET", `${SERVICE}/skus`, params, undefined, options);
  }

  private async call<T>(
    method: string,
    path: string,
    params: CallParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      method,
      fill(path, params),
      { ...certQuery(params.certificate), "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
      params.ifMatch
    );
  }

  /** Single-flight credential acquisition: concurrent callers share one refresh. */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.refreshing === null) {
      this.refreshing = this.tokenProvider().then(
        (token) => {
          this.accessToken = token;
          this.refreshing = null;
          return token;
        },
        (error: unknown) => {
          this.refreshing = null;
          throw error;
        }
      );
    }
    return this.refreshing;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    ifMatch?: string
  ): Promise<T> {
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const url = this.buildUrl(path, query);
    const callerAborted = (): boolean => options.signal !== undefined && options.signal.aborted;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (callerAborted()) {
        throw new Error("Request aborted by the caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.currentToken();
        if (controller.signal.aborted) {
          throw new Error("Request aborted before dispatch");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeaderName(key);
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, [token]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerAborted() || attempt >= this.maxRetries) {
          throw this.redactError(error);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private redactError(error: unknown): Error {
    const message = error instanceof Error ? error.message : "Request failed";
    return new Error(redactSecrets(message, [this.accessToken]));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new IotDpsClient(options)`. */
export function createClient(options: ClientOptions = {}): IotDpsClient {
  return new IotDpsClient(options);
}
