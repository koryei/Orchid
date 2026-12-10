/**
 * Zero-dependency TypeScript SDK for the App Engine Admin API (`v1alpha`).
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
  { method: "GET", path: "/v1alpha/apps/{appsId}/authorizedCertificates", operationId: "appengine.apps.authorizedCertificates.list" },
  { method: "POST", path: "/v1alpha/apps/{appsId}/authorizedCertificates", operationId: "appengine.apps.authorizedCertificates.create" },
  { method: "DELETE", path: "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.delete" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.get" },
  { method: "PATCH", path: "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.patch" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/authorizedDomains", operationId: "appengine.apps.authorizedDomains.list" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/domainMappings", operationId: "appengine.apps.domainMappings.list" },
  { method: "POST", path: "/v1alpha/apps/{appsId}/domainMappings", operationId: "appengine.apps.domainMappings.create" },
  { method: "DELETE", path: "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.delete" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.get" },
  { method: "PATCH", path: "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.patch" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/locations", operationId: "appengine.apps.locations.list" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/locations/{locationsId}", operationId: "appengine.apps.locations.get" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/operations", operationId: "appengine.apps.operations.list" },
  { method: "GET", path: "/v1alpha/apps/{appsId}/operations/{operationsId}", operationId: "appengine.apps.operations.get" },
  { method: "GET", path: "/v1alpha/projects/{projectsId}/locations", operationId: "appengine.projects.locations.list" },
  { method: "GET", path: "/v1alpha/projects/{projectsId}/locations/{locationsId}", operationId: "appengine.projects.locations.get" },
  { method: "GET", path: "/v1alpha/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains", operationId: "appengine.projects.locations.applications.authorizedDomains.list" },
  { method: "GET", path: "/v1alpha/projects/{projectsId}/locations/{locationsId}/operations", operationId: "appengine.projects.locations.operations.list" },
  { method: "GET", path: "/v1alpha/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}", operationId: "appengine.projects.locations.operations.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters extracted from a literal endpoint path. */
export type PathParams<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
  ? { [K in Name]: string } & PathParams<Rest>
  : unknown;

/** Shared Google API query parameters accepted by every operation. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Certificate view selector. */
export type CertificateView = "BASIC_CERTIFICATE" | "FULL_CERTIFICATE";

/** Domain override strategy for domain mapping creation. */
export type DomainOverrideStrategy = "UNSPECIFIED_DOMAIN_OVERRIDE_STRATEGY" | "STRICT" | "OVERRIDE";

/** A logical error model returned by the API. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
  error?: Status;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** A domain the user is authorized to administer. */
export interface AuthorizedDomain {
  id?: string;
  name?: string;
}

/** A DNS resource record. */
export interface ResourceRecord {
  name?: string;
  rrdata?: string;
  type?: "A" | "AAAA" | "CNAME";
}

/** SSL configuration for a domain mapping. */
export interface SslSettings {
  certificateId?: string;
  isManagedCertificate?: boolean;
}

/** A domain serving an App Engine application. */
export interface DomainMapping {
  id?: string;
  name?: string;
  resourceRecords?: readonly ResourceRecord[];
  sslSettings?: SslSettings;
}

/** Raw certificate material. */
export interface CertificateRawData {
  privateKey?: string;
  publicCertificate?: string;
}

/** A managed certificate. */
export interface ManagedCertificate {
  lastRenewalTime?: string;
  status?: string;
}

/** An SSL certificate authorized for administration. */
export interface AuthorizedCertificate {
  certificateRawData?: CertificateRawData;
  displayName?: string;
  domainMappingsCount?: number;
  domainNames?: readonly string[];
  expireTime?: string;
  id?: string;
  managedCertificate?: ManagedCertificate;
  name?: string;
  visibleDomainMappings?: readonly string[];
}

/** Response of the authorized certificates list operation. */
export interface ListAuthorizedCertificatesResponse {
  certificates?: readonly AuthorizedCertificate[];
  nextPageToken?: string;
}

/** Response of the authorized domains list operation. */
export interface ListAuthorizedDomainsResponse {
  domains?: readonly AuthorizedDomain[];
  nextPageToken?: string;
}

/** Response of the domain mappings list operation. */
export interface ListDomainMappingsResponse {
  domainMappings?: readonly DomainMapping[];
  nextPageToken?: string;
}

/** Response of the locations list operation. */
export interface ListLocationsResponse {
  locations?: readonly Location[];
  nextPageToken?: string;
}

/** Response of the operations list operation. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** A generic empty message. */
export interface Empty {
  readonly empty?: never;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth bearer token sent in the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://appengine.googleapis.com";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the App Engine Admin API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const locations = await client.appsLocationsList({ appsId: "myapp" });
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(relative, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation, substituting `{name}` path placeholders from `params`. */
  async request<T>(method: string, path: string, params: object = {}, options: RequestOptions = {}): Promise<T> {
    let resolved = path;
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params) as [string, QueryValue][]) {
      const token = `{${key}}`;
      if (resolved.includes(token)) {
        if (value === undefined || value === null || value === "") {
          throw new Error(`Missing required path parameter: ${key}`);
        }
        resolved = resolved.replace(token, encodeURIComponent(String(value)));
      } else {
        query[key] = value;
      }
    }
    if (this.apiKey !== undefined) {
      query["key"] = query["key"] ?? this.apiKey;
    }
    const url = this.buildUrl(resolved, query);
    return this.execute<T>(method, url, options);
  }

  private async execute<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json");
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v1alpha/apps/{appsId}/authorizedCertificates` */
  async appsAuthorizedCertificatesList(
    params: PathParams<"/v1alpha/apps/{appsId}/authorizedCertificates"> & {
      pageSize?: number;
      pageToken?: string;
      view?: CertificateView;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListAuthorizedCertificatesResponse> {
    return this.request("GET", "/v1alpha/apps/{appsId}/authorizedCertificates", params, options);
  }

  /** `POST /v1alpha/apps/{appsId}/authorizedCertificates` */
  async appsAuthorizedCertificatesCreate(
    params: PathParams<"/v1alpha/apps/{appsId}/authorizedCertificates"> & CommonQuery,
    body: AuthorizedCertificate,
    options: RequestOptions = {}
  ): Promise<AuthorizedCertificate> {
    return this.request("POST", "/v1alpha/apps/{appsId}/authorizedCertificates", params, { ...options, body });
  }

  /** `DELETE /v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}` */
  async appsAuthorizedCertificatesDelete(
    params: PathParams<"/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request("DELETE", "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", params, options);
  }

  /** `GET /v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}` */
  async appsAuthorizedCertificatesGet(
    params: PathParams<"/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}"> & {
      view?: CertificateView;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<AuthorizedCertificate> {
    return this.request("GET", "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", params, options);
  }

  /** `PATCH /v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}` */
  async appsAuthorizedCertificatesPatch(
    params: PathParams<"/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}"> & {
      updateMask?: string;
    } & CommonQuery,
    body: AuthorizedCertificate,
    options: RequestOptions = {}
  ): Promise<AuthorizedCertificate> {
    return this.request("PATCH", "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", params, { ...options, body });
  }

  /** `GET /v1alpha/apps/{appsId}/authorizedDomains` */
  async appsAuthorizedDomainsList(
    params: PathParams<"/v1alpha/apps/{appsId}/authorizedDomains"> & {
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListAuthorizedDomainsResponse> {
    return this.request("GET", "/v1alpha/apps/{appsId}/authorizedDomains", params, options);
  }

  /** `GET /v1alpha/apps/{appsId}/domainMappings` */
  async appsDomainMappingsList(
    params: PathParams<"/v1alpha/apps/{appsId}/domainMappings"> & {
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListDomainMappingsResponse> {
    return this.request("GET", "/v1alpha/apps/{appsId}/domainMappings", params, options);
  }

  /** `POST /v1alpha/apps/{appsId}/domainMappings` */
  async appsDomainMappingsCreate(
    params: PathParams<"/v1alpha/apps/{appsId}/domainMappings"> & {
      noManagedCertificate?: boolean;
      overrideStrategy?: DomainOverrideStrategy;
    } & CommonQuery,
    body: DomainMapping,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1alpha/apps/{appsId}/domainMappings", params, { ...options, body });
  }

  /** `DELETE /v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}` */
  async appsDomainMappingsDelete(
    params: PathParams<"/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("DELETE", "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}", params, options);
  }

  /** `GET /v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}` */
  async appsDomainMappingsGet(
    params: PathParams<"/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<DomainMapping> {
    return this.request("GET", "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}", params, options);
  }

  /** `PATCH /v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}` */
  async appsDomainMappingsPatch(
    params: PathParams<"/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}"> & {
      noManagedCertificate?: boolean;
      updateMask?: string;
    } & CommonQuery,
    body: DomainMapping,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("PATCH", "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}", params, { ...options, body });
  }

  /** `GET /v1alpha/apps/{appsId}/locations` */
  async appsLocationsList(
    params: PathParams<"/v1alpha/apps/{appsId}/locations"> & {
      filter?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request("GET", "/v1alpha/apps/{appsId}/locations", params, options);
  }

  /** `GET /v1alpha/apps/{appsId}/locations/{locationsId}` */
  async appsLocationsGet(
    params: PathParams<"/v1alpha/apps/{appsId}/locations/{locationsId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Location> {
    return this.request("GET", "/v1alpha/apps/{appsId}/locations/{locationsId}", params, options);
  }

  /** `GET /v1alpha/apps/{appsId}/operations` */
  async appsOperationsList(
    params: PathParams<"/v1alpha/apps/{appsId}/operations"> & {
      filter?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request("GET", "/v1alpha/apps/{appsId}/operations", params, options);
  }

  /** `GET /v1alpha/apps/{appsId}/operations/{operationsId}` */
  async appsOperationsGet(
    params: PathParams<"/v1alpha/apps/{appsId}/operations/{operationsId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("GET", "/v1alpha/apps/{appsId}/operations/{operationsId}", params, options);
  }

  /** `GET /v1alpha/projects/{projectsId}/locations` */
  async projectsLocationsList(
    params: PathParams<"/v1alpha/projects/{projectsId}/locations"> & {
      filter?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request("GET", "/v1alpha/projects/{projectsId}/locations", params, options);
  }

  /** `GET /v1alpha/projects/{projectsId}/locations/{locationsId}` */
  async projectsLocationsGet(
    params: PathParams<"/v1alpha/projects/{projectsId}/locations/{locationsId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Location> {
    return this.request("GET", "/v1alpha/projects/{projectsId}/locations/{locationsId}", params, options);
  }

  /** `GET /v1alpha/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains` */
  async projectsLocationsApplicationsAuthorizedDomainsList(
    params: PathParams<"/v1alpha/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains"> & {
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListAuthorizedDomainsResponse> {
    return this.request(
      "GET",
      "/v1alpha/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
      params,
      options
    );
  }

  /** `GET /v1alpha/projects/{projectsId}/locations/{locationsId}/operations` */
  async projectsLocationsOperationsList(
    params: PathParams<"/v1alpha/projects/{projectsId}/locations/{locationsId}/operations"> & {
      filter?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request("GET", "/v1alpha/projects/{projectsId}/locations/{locationsId}/operations", params, options);
  }

  /** `GET /v1alpha/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}` */
  async projectsLocationsOperationsGet(
    params: PathParams<"/v1alpha/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}"> & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("GET", "/v1alpha/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}", params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
