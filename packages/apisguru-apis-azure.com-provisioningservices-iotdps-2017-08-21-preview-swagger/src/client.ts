/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service API (`apisguru-apis-azure.com-provisioningservices-iotdps-2017-08-21-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** API root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version sent as the required `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2017-08-21-preview";

/** Path template of every operation scoped to one provisioning service. */
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";

/** Path template of every operation scoped to one certificate. */
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates/{certificateName}`;

/**
 * Compact `[path, methods]` table mirroring the OpenAPI document exactly:
 * every `(METHOD, path)` pair of the specification appears once.
 */
const ENDPOINT_TABLE: readonly (readonly [string, string])[] = [
  ["/providers/Microsoft.Devices/operations", "get"],
  ["/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability", "post"],
  ["/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices", "get"],
  [
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
    "get",
  ],
  [SERVICE_PATH, "delete,get,put"],
  [`${SERVICE_PATH}/certificates`, "get"],
  [CERTIFICATE_PATH, "delete,get,put"],
  [`${CERTIFICATE_PATH}/generateVerificationCode`, "post"],
  [`${CERTIFICATE_PATH}/verify`, "post"],
  [`${SERVICE_PATH}/keys/{keyName}/listkeys`, "post"],
  [`${SERVICE_PATH}/listkeys`, "post"],
  [`${SERVICE_PATH}/operationresults/{operationId}`, "get"],
  [`${SERVICE_PATH}/skus`, "get"],
];

/** Operation ids of the OpenAPI document keyed by `METHOD path`. */
const OPERATION_IDS: Readonly<Record<string, string>> = {
  "GET /providers/Microsoft.Devices/operations": "Operations_List",
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability":
    "IotDpsResource_CheckNameAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices":
    "IotDpsResource_ListBySubscription",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices":
    "IotDpsResource_ListByResourceGroup",
  [`DELETE ${SERVICE_PATH}`]: "IotDpsResource_Delete",
  [`GET ${SERVICE_PATH}`]: "IotDpsResource_Get",
  [`PUT ${SERVICE_PATH}`]: "IotDpsResource_CreateOrUpdate",
  [`GET ${SERVICE_PATH}/certificates`]: "DpsCertificates_List",
  [`DELETE ${CERTIFICATE_PATH}`]: "DpsCertificate_Delete",
  [`GET ${CERTIFICATE_PATH}`]: "DpsCertificate_Get",
  [`PUT ${CERTIFICATE_PATH}`]: "DpsCertificate_CreateOrUpdate",
  [`POST ${CERTIFICATE_PATH}/generateVerificationCode`]: "DpsCertificate_GenerateVerificationCode",
  [`POST ${CERTIFICATE_PATH}/verify`]: "DpsCertificate_VerifyCertificate",
  [`POST ${SERVICE_PATH}/keys/{keyName}/listkeys`]: "IotDpsResource_GetKeysForKeyName",
  [`POST ${SERVICE_PATH}/listkeys`]: "IotDpsResource_ListKeys",
  [`GET ${SERVICE_PATH}/operationresults/{operationId}`]: "IotDpsResource_GetOperationResult",
  [`GET ${SERVICE_PATH}/skus`]: "IotDpsResource_listValidSkus",
};

function fallbackOperationId(method: string, path: string): string {
  const cleaned = path
    .split("/")
    .filter((segment) => segment !== "")
    .map((segment) => {
      const param = /^\{(.+)\}$/.exec(segment);
      return param ? `by_${param[1] ?? ""}` : segment;
    })
    .join("_")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${cleaned === "" ? "root" : cleaned}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.flatMap(([path, methods]) =>
  methods.split(",").map((method) => ({
    method: method.toUpperCase(),
    path,
    operationId: OPERATION_IDS[`${method.toUpperCase()} ${path}`] ?? fallbackOperationId(method, path),
  }))
);

/** Look up one endpoint of the manifest by its OpenAPI operation id. */
export function endpointByOperationId(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** Path parameter names required by a path template, in declaration order. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name !== "");
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Reject CRLF sequences that would allow header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode a path parameter, rejecting traversal payloads. */
export function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.split("/").includes("..") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Value accepted as a request body. */
export type BodyValue = unknown;

/** Per-call options for {@link IotDpsClient.request}. */
export interface RequestOptions {
  /** Values for the `{placeholders}` of the path template. */
  path?: Record<string, PathValue>;
  /** Query-string parameters; arrays are joined with commas. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: BodyValue;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal, forwarded to `fetch`. */
  signal?: AbortSignal;
}

/** Constructor options for {@link IotDpsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Value of the required `api-version` query parameter. */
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

/** Common options accepted by every typed SDK method. */
export interface OperationOptions {
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Path parameters of an operation scoped to one provisioning service. */
export interface ServicePath {
  subscriptionId: PathValue;
  resourceGroupName: PathValue;
  provisioningServiceName: PathValue;
}

/** Path parameters of an operation scoped to one certificate. */
export interface CertificatePath extends ServicePath {
  certificateName: PathValue;
}

/** Optional certificate metadata accepted as query parameters. */
export interface CertificateQuery extends Record<string, QueryValue> {
  "certificate.name"?: string;
  "certificate.rawBytes"?: string;
  "certificate.isVerified"?: boolean;
  "certificate.purpose"?: "clientAuthentication" | "serverAuthentication";
  "certificate.created"?: string;
  "certificate.lastUpdated"?: string;
  "certificate.hasPrivateKey"?: boolean;
  "certificate.nonce"?: string;
}

/** Generic Azure resource envelope returned by the provisioning service API. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  sku?: Record<string, unknown>;
  properties?: Record<string, unknown>;
}

/** Page of Azure resources with an optional continuation link. */
export interface ArmResourceList {
  value?: ArmResource[];
  nextLink?: string;
}

/** Shared access key description. */
export interface SharedAccessKey {
  keyName: string;
  primaryKey?: string;
  secondaryKey?: string;
  rights?: string;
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
 * Typed client for the Azure IoT Device Provisioning Service API.
 *
 * @example
 * const client = new IotDpsClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.listBySubscription("sub-id");
 */
export class IotDpsClient {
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

  /** Build a same-origin URL for an endpoint path, filling path parameters. */
  buildUrl(pathTemplate: string, pathParams?: Record<string, PathValue>, query?: Record<string, QueryValue>): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = `/${resolved}`.replace(/\/{2,}/g, "/");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /** Execute one OpenAPI operation. */
  async request<T = unknown>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.path, options.query);
    const upperMethod = method.toUpperCase();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `Operations_List` — list every Microsoft.Devices REST API operation. */
  operationsList(
    options: OperationOptions = {}
  ): Promise<{ value?: { name?: string; display?: Record<string, string> }[]; nextLink?: string }> {
    return this.request("GET", "/providers/Microsoft.Devices/operations", options);
  }

  /** `IotDpsResource_CheckNameAvailability` — check if a provisioning service name is free. */
  checkNameAvailability(
    subscriptionId: PathValue,
    body: { name: string },
    options: OperationOptions = {}
  ): Promise<{ nameAvailable?: boolean; reason?: string; message?: string }> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      { ...options, path: { subscriptionId }, body }
    );
  }

  /** `IotDpsResource_ListBySubscription` — every provisioning service in a subscription. */
  listBySubscription(subscriptionId: PathValue, options: OperationOptions = {}): Promise<ArmResourceList> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices", {
      ...options,
      path: { subscriptionId },
    });
  }

  /** `IotDpsResource_ListByResourceGroup` — provisioning services of one resource group. */
  listByResourceGroup(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    options: OperationOptions = {}
  ): Promise<ArmResourceList> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      { ...options, path: { subscriptionId, resourceGroupName } }
    );
  }

  /** `IotDpsResource_Get` — metadata of one provisioning service. */
  get(path: ServicePath, options: OperationOptions = {}): Promise<ArmResource> {
    return this.request("GET", SERVICE_PATH, { ...options, path: { ...path } });
  }

  /** `IotDpsResource_CreateOrUpdate` — create or update a provisioning service. */
  createOrUpdate(path: ServicePath, body: ArmResource, options: OperationOptions = {}): Promise<ArmResource> {
    return this.request("PUT", SERVICE_PATH, { ...options, path: { ...path }, body });
  }

  /** `IotDpsResource_Delete` — delete a provisioning service (long running). */
  delete(path: ServicePath, options: OperationOptions = {}): Promise<undefined> {
    return this.request("DELETE", SERVICE_PATH, { ...options, path: { ...path } });
  }

  /** `DpsCertificates_List` — every certificate tied to a provisioning service. */
  listCertificates(path: ServicePath, options: OperationOptions = {}): Promise<{ value?: ArmResource[] }> {
    return this.request("GET", `${SERVICE_PATH}/certificates`, { ...options, path: { ...path } });
  }

  /** `DpsCertificate_Get` — one certificate of a provisioning service. */
  getCertificate(
    path: CertificatePath,
    headers: Record<string, string> = {},
    options: OperationOptions = {}
  ): Promise<ArmResource> {
    return this.request("GET", CERTIFICATE_PATH, {
      ...options,
      headers: { ...headers, ...options.headers },
      path: { ...path },
    });
  }

  /** `DpsCertificate_CreateOrUpdate` — upload or replace a certificate. */
  createOrUpdateCertificate(
    path: CertificatePath,
    body: { certificate?: string },
    headers: Record<string, string> = {},
    options: OperationOptions = {}
  ): Promise<ArmResource> {
    return this.request("PUT", CERTIFICATE_PATH, {
      ...options,
      headers: { ...headers, ...options.headers },
      path: { ...path },
      body,
    });
  }

  /** `DpsCertificate_Delete` — delete a certificate. */
  deleteCertificate(
    path: CertificatePath,
    ifMatch: string,
    query: CertificateQuery = {},
    options: OperationOptions = {}
  ): Promise<undefined> {
    return this.request("DELETE", CERTIFICATE_PATH, {
      ...options,
      headers: { "If-Match": ifMatch, ...options.headers },
      path: { ...path },
      query: { ...query, ...options.query },
    });
  }

  /** `DpsCertificate_GenerateVerificationCode` — proof-of-possession code for a certificate. */
  generateVerificationCode(
    path: CertificatePath,
    ifMatch: string,
    query: CertificateQuery = {},
    options: OperationOptions = {}
  ): Promise<{ verificationCode?: string }> {
    return this.request("POST", `${CERTIFICATE_PATH}/generateVerificationCode`, {
      ...options,
      headers: { "If-Match": ifMatch, ...options.headers },
      path: { ...path },
      query: { ...query, ...options.query },
    });
  }

  /** `DpsCertificate_VerifyCertificate` — verify a certificate. */
  verifyCertificate(
    path: CertificatePath,
    ifMatch: string,
    body: { certificate?: string },
    query: CertificateQuery = {},
    options: OperationOptions = {}
  ): Promise<ArmResource> {
    return this.request("POST", `${CERTIFICATE_PATH}/verify`, {
      ...options,
      headers: { "If-Match": ifMatch, ...options.headers },
      path: { ...path },
      query: { ...query, ...options.query },
      body,
    });
  }

  /** `IotDpsResource_ListKeys` — security metadata of a provisioning service. */
  listKeys(
    path: ServicePath,
    options: OperationOptions = {}
  ): Promise<{ value?: SharedAccessKey[]; nextLink?: string }> {
    return this.request("POST", `${SERVICE_PATH}/listkeys`, { ...options, path: { ...path } });
  }

  /** `IotDpsResource_GetKeysForKeyName` — one shared access policy by name. */
  getKey(path: ServicePath, keyName: PathValue, options: OperationOptions = {}): Promise<SharedAccessKey> {
    return this.request("POST", `${SERVICE_PATH}/keys/{keyName}/listkeys`, {
      ...options,
      path: { ...path, keyName },
    });
  }

  /** `IotDpsResource_GetOperationResult` — status of a long running operation. */
  getOperationResult(
    path: ServicePath,
    operationId: PathValue,
    asyncinfo: QueryValue,
    options: OperationOptions = {}
  ): Promise<{ status?: string; error?: Record<string, string> }> {
    return this.request("GET", `${SERVICE_PATH}/operationresults/{operationId}`, {
      ...options,
      path: { ...path, operationId },
      query: { asyncinfo, ...options.query },
    });
  }

  /** `IotDpsResource_listValidSkus` — valid SKUs of a provisioning service. */
  listValidSkus(
    path: ServicePath,
    options: OperationOptions = {}
  ): Promise<{ value?: { name?: string }[]; nextLink?: string }> {
    return this.request("GET", `${SERVICE_PATH}/skus`, { ...options, path: { ...path } });
  }
}

/** Convenience factory mirroring `new IotDpsClient(options)`. */
export function createClient(options: ClientOptions = {}): IotDpsClient {
  return new IotDpsClient(options);
}
