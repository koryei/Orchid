/**
 * Zero-dependency TypeScript SDK for the Google Cloud Certificate Manager API
 * (`apisguru-apis-googleapis.com-certificatemanager-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "certificatemanager.projects.locations.trustConfigs.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "certificatemanager.projects.locations.trustConfigs.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "certificatemanager.projects.locations.trustConfigs.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "certificatemanager.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "certificatemanager.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "certificatemanager.projects.locations.operations.cancel" },
  {
    method: "GET",
    path: "/v1/{parent}/certificateIssuanceConfigs",
    operationId: "certificatemanager.projects.locations.certificateIssuanceConfigs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/certificateIssuanceConfigs",
    operationId: "certificatemanager.projects.locations.certificateIssuanceConfigs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/certificateMapEntries",
    operationId: "certificatemanager.projects.locations.certificateMaps.certificateMapEntries.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/certificateMapEntries",
    operationId: "certificatemanager.projects.locations.certificateMaps.certificateMapEntries.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/certificateMaps",
    operationId: "certificatemanager.projects.locations.certificateMaps.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/certificateMaps",
    operationId: "certificatemanager.projects.locations.certificateMaps.create",
  },
  { method: "GET", path: "/v1/{parent}/certificates", operationId: "certificatemanager.projects.locations.certificates.list" },
  {
    method: "POST",
    path: "/v1/{parent}/certificates",
    operationId: "certificatemanager.projects.locations.certificates.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/dnsAuthorizations",
    operationId: "certificatemanager.projects.locations.dnsAuthorizations.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/dnsAuthorizations",
    operationId: "certificatemanager.projects.locations.dnsAuthorizations.create",
  },
  { method: "GET", path: "/v1/{parent}/trustConfigs", operationId: "certificatemanager.projects.locations.trustConfigs.list" },
  {
    method: "POST",
    path: "/v1/{parent}/trustConfigs",
    operationId: "certificatemanager.projects.locations.trustConfigs.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every operation of the API. */
export interface GlobalParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Query parameters shared by every `list` operation. */
export interface ListParams extends GlobalParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link CertificateManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as a bearer header. */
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

/** `google.rpc.Status` error model. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  readonly [key: string]: unknown;
}

/** A generic empty response body. */
export type Empty = Record<string, unknown>;

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** The response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Defines TLS certificate. */
export interface Certificate {
  readonly name?: string;
  readonly description?: string;
  readonly scope?: "DEFAULT" | "EDGE_CACHE" | "ALL_REGIONS" | string;
  readonly labels?: Record<string, string>;
  readonly managed?: ManagedCertificate;
  readonly selfManaged?: SelfManagedCertificate;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly expireTime?: string;
  readonly pemCertificate?: string;
  readonly sanDnsnames?: readonly string[];
}

/** Configuration and state of a managed certificate. */
export interface ManagedCertificate {
  readonly domains?: readonly string[];
  readonly dnsAuthorizations?: readonly string[];
  readonly issuanceConfig?: string;
  readonly authorizationAttemptInfo?: readonly AuthorizationAttemptInfo[];
  readonly provisioningIssue?: ProvisioningIssue;
  readonly state?: string;
}

/** Certificate data for a self-managed certificate. */
export interface SelfManagedCertificate {
  readonly pemCertificate?: string;
  readonly pemPrivateKey?: string;
}

/** State of the latest attempt to authorize a domain. */
export interface AuthorizationAttemptInfo {
  readonly domain?: string;
  readonly details?: string;
  readonly failureReason?: string;
  readonly state?: string;
}

/** Information about issues with provisioning a managed certificate. */
export interface ProvisioningIssue {
  readonly details?: string;
  readonly reason?: string;
}

/** Defines a collection of certificate configurations. */
export interface CertificateMap {
  readonly name?: string;
  readonly description?: string;
  readonly labels?: Record<string, string>;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly gclbTargets?: readonly GclbTarget[];
}

/** Describes a target proxy that uses a certificate map. */
export interface GclbTarget {
  readonly ipConfigs?: readonly IpConfig[];
  readonly targetHttpsProxy?: string;
  readonly targetSslProxy?: string;
}

/** Defines IP configuration where a certificate map is serving. */
export interface IpConfig {
  readonly ipAddress?: string;
  readonly ports?: readonly number[];
}

/** Defines a certificate map entry. */
export interface CertificateMapEntry {
  readonly name?: string;
  readonly description?: string;
  readonly hostname?: string;
  readonly certificates?: readonly string[];
  readonly labels?: Record<string, string>;
  readonly matcher?: "MATCHER_UNSPECIFIED" | "PRIMARY" | string;
  readonly state?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** Specifies how to issue and manage a certificate. */
export interface CertificateIssuanceConfig {
  readonly name?: string;
  readonly description?: string;
  readonly labels?: Record<string, string>;
  readonly lifetime?: string;
  readonly rotationWindowPercentage?: number;
  readonly keyAlgorithm?: string;
  readonly certificateAuthorityConfig?: CertificateAuthorityConfig;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** The CA that issues the workload certificate. */
export interface CertificateAuthorityConfig {
  readonly certificateAuthorityServiceConfig?: CertificateAuthorityServiceConfig;
}

/** Contains information required to contact CA service. */
export interface CertificateAuthorityServiceConfig {
  readonly caPool?: string;
}

/** A DnsAuthorization resource. */
export interface DnsAuthorization {
  readonly name?: string;
  readonly description?: string;
  readonly domain?: string;
  readonly type?: string;
  readonly labels?: Record<string, string>;
  readonly dnsResourceRecord?: DnsResourceRecord;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** The DNS resource record to add to DNS configuration. */
export interface DnsResourceRecord {
  readonly name?: string;
  readonly type?: string;
  readonly data?: string;
}

/** Defines a trust config. */
export interface TrustConfig {
  readonly name?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly labels?: Record<string, string>;
  readonly trustStores?: readonly TrustStore[];
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** Defines a trust store. */
export interface TrustStore {
  readonly trustAnchors?: readonly TrustAnchor[];
  readonly intermediateCas?: readonly IntermediateCA[];
}

/** Defines a trust anchor. */
export interface TrustAnchor {
  readonly pemCertificate?: string;
}

/** Defines an intermediate CA. */
export interface IntermediateCA {
  readonly pemCertificate?: string;
}

/** Response for `ListCertificates`. */
export interface ListCertificatesResponse {
  readonly certificates?: readonly Certificate[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response for `ListCertificateMaps`. */
export interface ListCertificateMapsResponse {
  readonly certificateMaps?: readonly CertificateMap[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response for `ListCertificateMapEntries`. */
export interface ListCertificateMapEntriesResponse {
  readonly certificateMapEntries?: readonly CertificateMapEntry[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response for `ListCertificateIssuanceConfigs`. */
export interface ListCertificateIssuanceConfigsResponse {
  readonly certificateIssuanceConfigs?: readonly CertificateIssuanceConfig[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response for `ListDnsAuthorizations`. */
export interface ListDnsAuthorizationsResponse {
  readonly dnsAuthorizations?: readonly DnsAuthorization[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response for `ListTrustConfigs`. */
export interface ListTrustConfigsResponse {
  readonly trustConfigs?: readonly TrustConfig[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Parameters for `trustConfigs.delete`. */
export interface DeleteTrustConfigParams extends GlobalParams {
  etag?: string;
}

/** Parameters for `trustConfigs.patch`. */
export interface PatchTrustConfigParams extends GlobalParams {
  updateMask?: string;
}

/** Parameters for `certificateIssuanceConfigs.create`. */
export interface CreateCertificateIssuanceConfigParams extends GlobalParams {
  certificateIssuanceConfigId?: string;
}

/** Parameters for `certificateMapEntries.create`. */
export interface CreateCertificateMapEntryParams extends GlobalParams {
  certificateMapEntryId?: string;
}

/** Parameters for `certificateMaps.create`. */
export interface CreateCertificateMapParams extends GlobalParams {
  certificateMapId?: string;
}

/** Parameters for `certificates.create`. */
export interface CreateCertificateParams extends GlobalParams {
  certificateId?: string;
}

/** Parameters for `dnsAuthorizations.create`. */
export interface CreateDnsAuthorizationParams extends GlobalParams {
  dnsAuthorizationId?: string;
}

/** Parameters for `trustConfigs.create`. */
export interface CreateTrustConfigParams extends GlobalParams {
  trustConfigId?: string;
}

const DEFAULT_BASE_URL = "https://certificatemanager.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path value");
  }
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error("Invalid path value (traversal blocked)");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function fillPath(template: string, name: string): string {
  return template.split("{name}").join(encodePathValue(name)).split("{parent}").join(encodePathValue(name));
}

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out[key] = typeof value === "object" ? JSON.stringify(value) : String(value);
  }
  return out;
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
 * Typed client for the Google Cloud Certificate Manager API.
 *
 * @example
 * const client = new CertificateManagerClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const maps = await client.listCertificateMaps("projects/p/locations/global");
 */
export class CertificateManagerClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path. */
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

  /** `DELETE /v1/{name}` — deletes a single TrustConfig. */
  async deleteTrustConfig(
    name: string,
    params: DeleteTrustConfigParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", fillPath("/v1/{name}", name), toQuery(params), undefined, options);
  }

  /** `GET /v1/{name}` — gets details of a single TrustConfig. */
  async getTrustConfig(name: string, params: GlobalParams = {}, options: RequestOptions = {}): Promise<TrustConfig> {
    return this.request<TrustConfig>("GET", fillPath("/v1/{name}", name), toQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates a TrustConfig. */
  async patchTrustConfig(
    name: string,
    body: TrustConfig,
    params: PatchTrustConfigParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", fillPath("/v1/{name}", name), toQuery(params), body, options);
  }

  /** `GET /v1/{name}/locations` — lists supported locations. */
  async listLocations(
    name: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      fillPath("/v1/{name}/locations", name),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — lists operations matching a filter. */
  async listOperations(
    name: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      fillPath("/v1/{name}/operations", name),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", fillPath("/v1/{name}:cancel", name), toQuery(params), body, options);
  }

  /** `GET /v1/{parent}/certificateIssuanceConfigs` — lists issuance configs. */
  async listCertificateIssuanceConfigs(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListCertificateIssuanceConfigsResponse> {
    return this.request<ListCertificateIssuanceConfigsResponse>(
      "GET",
      fillPath("/v1/{parent}/certificateIssuanceConfigs", parent),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/certificateIssuanceConfigs` — creates an issuance config. */
  async createCertificateIssuanceConfig(
    parent: string,
    body: CertificateIssuanceConfig,
    params: CreateCertificateIssuanceConfigParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      fillPath("/v1/{parent}/certificateIssuanceConfigs", parent),
      toQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/certificateMapEntries` — lists certificate map entries. */
  async listCertificateMapEntries(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListCertificateMapEntriesResponse> {
    return this.request<ListCertificateMapEntriesResponse>(
      "GET",
      fillPath("/v1/{parent}/certificateMapEntries", parent),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/certificateMapEntries` — creates a certificate map entry. */
  async createCertificateMapEntry(
    parent: string,
    body: CertificateMapEntry,
    params: CreateCertificateMapEntryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      fillPath("/v1/{parent}/certificateMapEntries", parent),
      toQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/certificateMaps` — lists certificate maps. */
  async listCertificateMaps(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListCertificateMapsResponse> {
    return this.request<ListCertificateMapsResponse>(
      "GET",
      fillPath("/v1/{parent}/certificateMaps", parent),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/certificateMaps` — creates a certificate map. */
  async createCertificateMap(
    parent: string,
    body: CertificateMap,
    params: CreateCertificateMapParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/certificateMaps", parent), toQuery(params), body, options);
  }

  /** `GET /v1/{parent}/certificates` — lists certificates. */
  async listCertificates(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListCertificatesResponse> {
    return this.request<ListCertificatesResponse>(
      "GET",
      fillPath("/v1/{parent}/certificates", parent),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/certificates` — creates a certificate. */
  async createCertificate(
    parent: string,
    body: Certificate,
    params: CreateCertificateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/certificates", parent), toQuery(params), body, options);
  }

  /** `GET /v1/{parent}/dnsAuthorizations` — lists DNS authorizations. */
  async listDnsAuthorizations(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListDnsAuthorizationsResponse> {
    return this.request<ListDnsAuthorizationsResponse>(
      "GET",
      fillPath("/v1/{parent}/dnsAuthorizations", parent),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/dnsAuthorizations` — creates a DNS authorization. */
  async createDnsAuthorization(
    parent: string,
    body: DnsAuthorization,
    params: CreateDnsAuthorizationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      fillPath("/v1/{parent}/dnsAuthorizations", parent),
      toQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/trustConfigs` — lists TrustConfigs. */
  async listTrustConfigs(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTrustConfigsResponse> {
    return this.request<ListTrustConfigsResponse>(
      "GET",
      fillPath("/v1/{parent}/trustConfigs", parent),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/trustConfigs` — creates a TrustConfig. */
  async createTrustConfig(
    parent: string,
    body: TrustConfig,
    params: CreateTrustConfigParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/trustConfigs", parent), toQuery(params), body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const queryWithKey: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && queryWithKey["key"] === undefined) {
      queryWithKey["key"] = this.apiKey;
    }
    const url = this.buildUrl(path, queryWithKey);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeader(this.accessToken)}`);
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

/** Convenience factory mirroring `new CertificateManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): CertificateManagerClient {
  return new CertificateManagerClient(options);
}
