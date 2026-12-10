/**
 * Zero-dependency TypeScript SDK for the Google Cloud Domains API v1
 * (`apisguru-apis-googleapis.com-domains-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./pathfix";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/{location}/registrations:retrieveImportableDomains", operationId: "domains.projects.locations.registrations.retrieveImportableDomains" },
  { method: "GET", path: "/v1/{location}/registrations:retrieveRegisterParameters", operationId: "domains.projects.locations.registrations.retrieveRegisterParameters" },
  { method: "GET", path: "/v1/{location}/registrations:retrieveTransferParameters", operationId: "domains.projects.locations.registrations.retrieveTransferParameters" },
  { method: "GET", path: "/v1/{location}/registrations:searchDomains", operationId: "domains.projects.locations.registrations.searchDomains" },
  { method: "DELETE", path: "/v1/{name}", operationId: "domains.projects.locations.registrations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "domains.projects.locations.registrations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "domains.projects.locations.registrations.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "domains.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "domains.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:export", operationId: "domains.projects.locations.registrations.export" },
  { method: "GET", path: "/v1/{parent}/registrations", operationId: "domains.projects.locations.registrations.list" },
  { method: "POST", path: "/v1/{parent}/registrations:import", operationId: "domains.projects.locations.registrations.import" },
  { method: "POST", path: "/v1/{parent}/registrations:register", operationId: "domains.projects.locations.registrations.register" },
  { method: "POST", path: "/v1/{parent}/registrations:transfer", operationId: "domains.projects.locations.registrations.transfer" },
  { method: "POST", path: "/v1/{registration}:configureContactSettings", operationId: "domains.projects.locations.registrations.configureContactSettings" },
  { method: "POST", path: "/v1/{registration}:configureDnsSettings", operationId: "domains.projects.locations.registrations.configureDnsSettings" },
  { method: "POST", path: "/v1/{registration}:configureManagementSettings", operationId: "domains.projects.locations.registrations.configureManagementSettings" },
  { method: "POST", path: "/v1/{registration}:resetAuthorizationCode", operationId: "domains.projects.locations.registrations.resetAuthorizationCode" },
  { method: "GET", path: "/v1/{registration}:retrieveAuthorizationCode", operationId: "domains.projects.locations.registrations.retrieveAuthorizationCode" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "domains.projects.locations.registrations.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "domains.projects.locations.registrations.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "domains.projects.locations.registrations.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Opaque JSON object returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Long-running operation resource. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  error?: JsonObject;
  response?: JsonObject;
}

/** A `Registration` resource. */
export interface Registration extends JsonObject {
  name?: string;
  domainName?: string;
  state?: string;
  labels?: Record<string, string>;
  createTime?: string;
  expireTime?: string;
  issues?: readonly string[];
  contactSettings?: JsonObject;
  dnsSettings?: JsonObject;
  managementSettings?: JsonObject;
  pendingContactSettings?: JsonObject;
  registerFailureReason?: string;
  supportedPrivacy?: readonly string[];
  transferFailureReason?: string;
}

/** An IAM policy. */
export interface Policy extends JsonObject {
  version?: number;
  etag?: string;
  bindings?: readonly JsonObject[];
  auditConfigs?: readonly JsonObject[];
}

/** A Google Cloud location. */
export interface LocationResource extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** A domain authorization code. */
export interface AuthorizationCode extends JsonObject {
  code?: string;
}

/** Parameters required to register a domain. */
export interface RegisterParameters extends JsonObject {
  domainName?: string;
  availability?: string;
  domainNotices?: readonly string[];
  supportedPrivacy?: readonly string[];
  yearlyPrice?: JsonObject;
}

/** A domain managed in Google Domains. */
export interface Domain extends JsonObject {
  domainName?: string;
  resourceState?: string;
  yearlyPrice?: JsonObject;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse extends JsonObject {
  locations?: readonly LocationResource[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse extends JsonObject {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{parent}/registrations`. */
export interface ListRegistrationsResponse extends JsonObject {
  registrations?: readonly Registration[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{location}/registrations:retrieveImportableDomains`. */
export interface RetrieveImportableDomainsResponse extends JsonObject {
  domains?: readonly Domain[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{location}/registrations:retrieveRegisterParameters`. */
export interface RetrieveRegisterParametersResponse extends JsonObject {
  registerParameters?: RegisterParameters;
}

/** Response of `GET /v1/{location}/registrations:retrieveTransferParameters`. */
export interface RetrieveTransferParametersResponse extends JsonObject {
  transferParameters?: JsonObject;
}

/** Response of `GET /v1/{location}/registrations:searchDomains`. */
export interface SearchDomainsResponse extends JsonObject {
  registerParameters?: readonly RegisterParameters[];
}

/** Response of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: readonly string[];
}

/** Query parameters shared by every Google API operation. */
export interface CommonParams {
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
  xgafv?: "1" | "2";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Params of `GET /v1/{location}/registrations:retrieveImportableDomains`. */
export interface RetrieveImportableDomainsParams extends CommonParams {
  location: string;
  pageSize?: number;
  pageToken?: string;
}

/** Params of `GET /v1/{location}/registrations:retrieveRegisterParameters`. */
export interface RetrieveRegisterParametersParams extends CommonParams {
  location: string;
  domainName: string;
}

/** Params of `GET /v1/{location}/registrations:retrieveTransferParameters`. */
export interface RetrieveTransferParametersParams extends CommonParams {
  location: string;
  domainName: string;
}

/** Params of `GET /v1/{location}/registrations:searchDomains`. */
export interface SearchDomainsParams extends CommonParams {
  location: string;
  query: string;
}

/** Params of `GET /v1/{name}/locations`. */
export interface ListLocationsParams extends CommonParams {
  name: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Params of `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends CommonParams {
  name: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Params of `GET /v1/{parent}/registrations`. */
export interface ListRegistrationsParams extends CommonParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Params of `GET /v1/{registration}:retrieveAuthorizationCode`. */
export interface RetrieveAuthorizationCodeParams extends CommonParams {
  registration: string;
}

/** Params of `GET /v1/{resource}:getIamPolicy`. */
export interface GetIamPolicyParams extends CommonParams {
  resource: string;
  requestedPolicyVersion?: number;
}

/** Params of `GET /v1/{name}`. */
export interface GetRegistrationParams extends CommonParams {
  name: string;
}

/** Params of `DELETE /v1/{name}`. */
export interface DeleteRegistrationParams extends CommonParams {
  name: string;
}

/** Params of `PATCH /v1/{name}`. */
export interface PatchRegistrationParams extends CommonParams {
  name: string;
  updateMask?: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{name}:export`. */
export interface ExportRegistrationParams extends CommonParams {
  name: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{parent}/registrations:import`. */
export interface ImportRegistrationParams extends CommonParams {
  parent: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{parent}/registrations:register`. */
export interface RegisterDomainParams extends CommonParams {
  parent: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{parent}/registrations:transfer`. */
export interface TransferDomainParams extends CommonParams {
  parent: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{registration}:configureContactSettings`. */
export interface ConfigureContactSettingsParams extends CommonParams {
  registration: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{registration}:configureDnsSettings`. */
export interface ConfigureDnsSettingsParams extends CommonParams {
  registration: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{registration}:configureManagementSettings`. */
export interface ConfigureManagementSettingsParams extends CommonParams {
  registration: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{registration}:resetAuthorizationCode`. */
export interface ResetAuthorizationCodeParams extends CommonParams {
  registration: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyParams extends CommonParams {
  resource: string;
  body?: JsonObject;
}

/** Params of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsParams extends CommonParams {
  resource: string;
  body?: JsonObject;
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

const DEFAULT_BASE_URL = "https://domains.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COMMON_KEYS = [
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
  "xgafv",
] as const;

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

function pickCommon(params: CommonParams): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of COMMON_KEYS) {
    const value = params[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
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
 * Typed client for the Google Cloud Domains API v1.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ACCESS_TOKEN });
 * const page = await client.listRegistrations({ parent: "projects/p/locations/global" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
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
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key === "xgafv" ? "$.xgafv" : key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{location}/registrations:retrieveImportableDomains`. */
  async retrieveImportableDomains(
    params: RetrieveImportableDomainsParams,
    options: RequestOptions = {}
  ): Promise<RetrieveImportableDomainsResponse> {
    const path = fillPath("/v1/{location}/registrations:retrieveImportableDomains", { location: params.location });
    const query = { ...pickCommon(params), pageSize: params.pageSize, pageToken: params.pageToken, key: params.key ?? this.apiKey };
    return this.request<RetrieveImportableDomainsResponse>("GET", path, query, undefined, options);
  }

  /** `GET /v1/{location}/registrations:retrieveRegisterParameters`. */
  async retrieveRegisterParameters(
    params: RetrieveRegisterParametersParams,
    options: RequestOptions = {}
  ): Promise<RetrieveRegisterParametersResponse> {
    const path = fillPath("/v1/{location}/registrations:retrieveRegisterParameters", { location: params.location });
    const query = { ...pickCommon(params), domainName: params.domainName, key: params.key ?? this.apiKey };
    return this.request<RetrieveRegisterParametersResponse>("GET", path, query, undefined, options);
  }

  /** `GET /v1/{location}/registrations:retrieveTransferParameters`. */
  async retrieveTransferParameters(
    params: RetrieveTransferParametersParams,
    options: RequestOptions = {}
  ): Promise<RetrieveTransferParametersResponse> {
    const path = fillPath("/v1/{location}/registrations:retrieveTransferParameters", { location: params.location });
    const query = { ...pickCommon(params), domainName: params.domainName, key: params.key ?? this.apiKey };
    return this.request<RetrieveTransferParametersResponse>("GET", path, query, undefined, options);
  }

  /** `GET /v1/{location}/registrations:searchDomains`. */
  async searchDomains(params: SearchDomainsParams, options: RequestOptions = {}): Promise<SearchDomainsResponse> {
    const path = fillPath("/v1/{location}/registrations:searchDomains", { location: params.location });
    const query = { ...pickCommon(params), query: params.query, key: params.key ?? this.apiKey };
    return this.request<SearchDomainsResponse>("GET", path, query, undefined, options);
  }

  /** `DELETE /v1/{name}`. */
  async deleteRegistration(params: DeleteRegistrationParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{name}", { name: params.name });
    return this.request<Operation>("DELETE", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, undefined, options);
  }

  /** `GET /v1/{name}`. */
  async getRegistration(params: GetRegistrationParams, options: RequestOptions = {}): Promise<Registration> {
    const path = fillPath("/v1/{name}", { name: params.name });
    return this.request<Registration>("GET", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, undefined, options);
  }

  /** `PATCH /v1/{name}`. */
  async patchRegistration(params: PatchRegistrationParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{name}", { name: params.name });
    const query = { ...pickCommon(params), updateMask: params.updateMask, key: params.key ?? this.apiKey };
    return this.request<Operation>("PATCH", path, query, params.body, options);
  }

  /** `GET /v1/{name}/locations`. */
  async listLocations(params: ListLocationsParams, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    const path = fillPath("/v1/{name}/locations", { name: params.name });
    const query = { ...pickCommon(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, key: params.key ?? this.apiKey };
    return this.request<ListLocationsResponse>("GET", path, query, undefined, options);
  }

  /** `GET /v1/{name}/operations`. */
  async listOperations(params: ListOperationsParams, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    const path = fillPath("/v1/{name}/operations", { name: params.name });
    const query = { ...pickCommon(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, key: params.key ?? this.apiKey };
    return this.request<ListOperationsResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1/{name}:export`. */
  async exportRegistration(params: ExportRegistrationParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{name}:export", { name: params.name });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `GET /v1/{parent}/registrations`. */
  async listRegistrations(params: ListRegistrationsParams, options: RequestOptions = {}): Promise<ListRegistrationsResponse> {
    const path = fillPath("/v1/{parent}/registrations", { parent: params.parent });
    const query = { ...pickCommon(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, key: params.key ?? this.apiKey };
    return this.request<ListRegistrationsResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1/{parent}/registrations:import`. */
  async importRegistration(params: ImportRegistrationParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{parent}/registrations:import", { parent: params.parent });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{parent}/registrations:register`. */
  async registerDomain(params: RegisterDomainParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{parent}/registrations:register", { parent: params.parent });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{parent}/registrations:transfer`. */
  async transferDomain(params: TransferDomainParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{parent}/registrations:transfer", { parent: params.parent });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{registration}:configureContactSettings`. */
  async configureContactSettings(
    params: ConfigureContactSettingsParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = fillPath("/v1/{registration}:configureContactSettings", { registration: params.registration });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{registration}:configureDnsSettings`. */
  async configureDnsSettings(params: ConfigureDnsSettingsParams, options: RequestOptions = {}): Promise<Operation> {
    const path = fillPath("/v1/{registration}:configureDnsSettings", { registration: params.registration });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{registration}:configureManagementSettings`. */
  async configureManagementSettings(
    params: ConfigureManagementSettingsParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = fillPath("/v1/{registration}:configureManagementSettings", { registration: params.registration });
    return this.request<Operation>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{registration}:resetAuthorizationCode`. */
  async resetAuthorizationCode(
    params: ResetAuthorizationCodeParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationCode> {
    const path = fillPath("/v1/{registration}:resetAuthorizationCode", { registration: params.registration });
    return this.request<AuthorizationCode>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `GET /v1/{registration}:retrieveAuthorizationCode`. */
  async retrieveAuthorizationCode(
    params: RetrieveAuthorizationCodeParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationCode> {
    const path = fillPath("/v1/{registration}:retrieveAuthorizationCode", { registration: params.registration });
    return this.request<AuthorizationCode>("GET", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, undefined, options);
  }

  /** `GET /v1/{resource}:getIamPolicy`. */
  async getIamPolicy(params: GetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    const path = fillPath("/v1/{resource}:getIamPolicy", { resource: params.resource });
    const query = {
      ...pickCommon(params),
      "options.requestedPolicyVersion": params.requestedPolicyVersion,
      key: params.key ?? this.apiKey,
    };
    return this.request<Policy>("GET", path, query, undefined, options);
  }

  /** `POST /v1/{resource}:setIamPolicy`. */
  async setIamPolicy(params: SetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    const path = fillPath("/v1/{resource}:setIamPolicy", { resource: params.resource });
    return this.request<Policy>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  /** `POST /v1/{resource}:testIamPermissions`. */
  async testIamPermissions(
    params: TestIamPermissionsParams,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    const path = fillPath("/v1/{resource}:testIamPermissions", { resource: params.resource });
    return this.request<TestIamPermissionsResponse>("POST", path, { ...pickCommon(params), key: params.key ?? this.apiKey }, params.body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
