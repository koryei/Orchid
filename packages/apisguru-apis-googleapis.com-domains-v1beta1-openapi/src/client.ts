/**
 * Zero-dependency TypeScript SDK for the Cloud Domains API v1beta1
 * (`apisguru-apis-googleapis.com-domains-v1beta1-openapi`).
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
  {
    method: "GET",
    path: "/v1beta1/{location}/registrations:retrieveImportableDomains",
    operationId: "domains.projects.locations.registrations.retrieveImportableDomains",
  },
  {
    method: "GET",
    path: "/v1beta1/{location}/registrations:retrieveRegisterParameters",
    operationId: "domains.projects.locations.registrations.retrieveRegisterParameters",
  },
  {
    method: "GET",
    path: "/v1beta1/{location}/registrations:retrieveTransferParameters",
    operationId: "domains.projects.locations.registrations.retrieveTransferParameters",
  },
  {
    method: "GET",
    path: "/v1beta1/{location}/registrations:searchDomains",
    operationId: "domains.projects.locations.registrations.searchDomains",
  },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "domains.projects.locations.registrations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "domains.projects.locations.registrations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "domains.projects.locations.registrations.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "domains.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "domains.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:export", operationId: "domains.projects.locations.registrations.export" },
  {
    method: "GET",
    path: "/v1beta1/{parent}/registrations",
    operationId: "domains.projects.locations.registrations.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/registrations:import",
    operationId: "domains.projects.locations.registrations.import",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/registrations:register",
    operationId: "domains.projects.locations.registrations.register",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/registrations:transfer",
    operationId: "domains.projects.locations.registrations.transfer",
  },
  {
    method: "POST",
    path: "/v1beta1/{registration}:configureContactSettings",
    operationId: "domains.projects.locations.registrations.configureContactSettings",
  },
  {
    method: "POST",
    path: "/v1beta1/{registration}:configureDnsSettings",
    operationId: "domains.projects.locations.registrations.configureDnsSettings",
  },
  {
    method: "POST",
    path: "/v1beta1/{registration}:configureManagementSettings",
    operationId: "domains.projects.locations.registrations.configureManagementSettings",
  },
  {
    method: "POST",
    path: "/v1beta1/{registration}:resetAuthorizationCode",
    operationId: "domains.projects.locations.registrations.resetAuthorizationCode",
  },
  {
    method: "GET",
    path: "/v1beta1/{registration}:retrieveAuthorizationCode",
    operationId: "domains.projects.locations.registrations.retrieveAuthorizationCode",
  },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "domains.projects.locations.registrations.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "domains.projects.locations.registrations.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "domains.projects.locations.registrations.testIamPermissions",
  },
];

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Access token or an async provider used to obtain (and refresh) one. */
export type TokenProvider = string | (() => string | Promise<string>);

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token or token provider sent as `Authorization: Bearer`. */
  accessToken?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** The `Status` error model returned inside failed long-running operations. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** A Cloud Domains `Registration` resource. */
export interface Registration {
  readonly name?: string;
  readonly domainName?: string;
  readonly state?: string;
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly issues?: readonly string[];
  readonly supportedPrivacy?: readonly string[];
  readonly contactSettings?: JsonObject;
  readonly dnsSettings?: JsonObject;
  readonly managementSettings?: JsonObject;
  readonly pendingContactSettings?: JsonObject;
  readonly registerFailureReason?: string;
  readonly transferFailureReason?: string;
}

/** An amount of money with its currency type. */
export interface Money {
  readonly currencyCode?: string;
  readonly units?: string;
  readonly nanos?: number;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly metadata?: JsonObject;
}

/** Response for `projects.locations.list`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response for `projects.locations.operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response for `projects.locations.registrations.list`. */
export interface ListRegistrationsResponse {
  readonly registrations?: readonly Registration[];
  readonly nextPageToken?: string;
}

/** A domain authorization code used for transfers. */
export interface AuthorizationCode {
  readonly code?: string;
}

/** Parameters required to register a domain. */
export interface RegisterParameters {
  readonly domainName?: string;
  readonly availability?: string;
  readonly supportedPrivacy?: readonly string[];
  readonly domainNotices?: readonly string[];
  readonly yearlyPrice?: Money;
}

/** A domain managed in Google Domains that can be imported. */
export interface Domain {
  readonly domainName?: string;
  readonly resourceState?: string;
  readonly yearlyPrice?: Money;
}

/** Parameters required to transfer a domain from another registrar. */
export interface TransferParameters {
  readonly domainName?: string;
  readonly currentRegistrar?: string;
  readonly currentRegistrarUri?: string;
  readonly nameServers?: readonly string[];
  readonly supportedPrivacy?: readonly string[];
  readonly transferLockState?: string;
  readonly yearlyPrice?: Money;
}

/** Response for `registrations.retrieveImportableDomains`. */
export interface RetrieveImportableDomainsResponse {
  readonly domains?: readonly Domain[];
  readonly nextPageToken?: string;
}

/** Response for `registrations.retrieveRegisterParameters`. */
export interface RetrieveRegisterParametersResponse {
  readonly registerParameters?: RegisterParameters;
}

/** Response for `registrations.retrieveTransferParameters`. */
export interface RetrieveTransferParametersResponse {
  readonly transferParameters?: TransferParameters;
}

/** Response for `registrations.searchDomains`. */
export interface SearchDomainsResponse {
  readonly registerParameters?: readonly RegisterParameters[];
}

/** An Identity and Access Management policy. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly JsonObject[];
  readonly etag?: string;
  readonly auditConfigs?: readonly JsonObject[];
}

/** Response for `registrations.testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Details of a contact associated with a registration. */
export interface Contact {
  readonly email?: string;
  readonly phoneNumber?: string;
  readonly faxNumber?: string;
  readonly postalAddress?: JsonObject;
}

/** Contact information of a registration. */
export interface ContactSettings {
  readonly registrantContact?: Contact;
  readonly adminContact?: Contact;
  readonly technicalContact?: Contact;
  readonly privacy?: string;
}

/** DNS configuration of a registration. */
export interface DnsSettings {
  readonly customDns?: JsonObject;
  readonly glueRecords?: readonly JsonObject[];
  readonly googleDomainsDns?: JsonObject;
}

/** Renewal, billing and transfer settings of a registration. */
export interface ManagementSettings {
  readonly preferredRenewalMethod?: string;
  readonly renewalMethod?: string;
  readonly transferLockState?: string;
}

/** Body of `registrations.import`. */
export interface ImportDomainRequest {
  readonly domainName?: string;
  readonly labels?: Readonly<Record<string, string>>;
}

/** Body of `registrations.configureContactSettings`. */
export interface ConfigureContactSettingsRequest {
  readonly contactSettings?: ContactSettings;
  readonly updateMask?: string;
  readonly contactNotices?: readonly string[];
  readonly validateOnly?: boolean;
}

/** Body of `registrations.configureDnsSettings`. */
export interface ConfigureDnsSettingsRequest {
  readonly dnsSettings?: DnsSettings;
  readonly updateMask?: string;
  readonly validateOnly?: boolean;
}

/** Body of `registrations.configureManagementSettings`. */
export interface ConfigureManagementSettingsRequest {
  readonly managementSettings?: ManagementSettings;
  readonly updateMask?: string;
}

/** Body of `registrations.register`. */
export interface RegisterDomainRequest {
  readonly registration?: Registration;
  readonly domainNotices?: readonly string[];
  readonly contactNotices?: readonly string[];
  readonly yearlyPrice?: Money;
  readonly validateOnly?: boolean;
}

/** Body of `registrations.transfer`. */
export interface TransferDomainRequest {
  readonly registration?: Registration;
  readonly authorizationCode?: AuthorizationCode;
  readonly contactNotices?: readonly string[];
  readonly yearlyPrice?: Money;
  readonly validateOnly?: boolean;
}

/** Body of `registrations.setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Body of `registrations.testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Query parameters of `registrations.retrieveImportableDomains`. */
export type RetrieveImportableDomainsParams = {
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters of `registrations.retrieveRegisterParameters`. */
export type RetrieveRegisterParametersParams = {
  domainName?: string;
};

/** Query parameters of `registrations.retrieveTransferParameters`. */
export type RetrieveTransferParametersParams = {
  domainName?: string;
};

/** Query parameters of `registrations.searchDomains`. */
export type SearchDomainsParams = {
  query?: string;
};

/** Query parameters of `registrations.patch`. */
export type PatchRegistrationParams = {
  updateMask?: string;
};

/** Query parameters of `projects.locations.list`. */
export type ListLocationsParams = {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters of `projects.locations.operations.list`. */
export type ListOperationsParams = {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters of `projects.locations.registrations.list`. */
export type ListRegistrationsParams = {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters of `registrations.getIamPolicy`. */
export type GetIamPolicyParams = {
  "options.requestedPolicyVersion"?: number;
};

/** Query parameters shared by every Google API method. */
export type CommonParams = {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

const DEFAULT_BASE_URL = "https://domains.googleapis.com";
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Invalid path segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Typed client for the Cloud Domains API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const registrations = await client.listRegistrations("projects/p/locations/global");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path with optional query values. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET /v1beta1/{location}/registrations:retrieveImportableDomains` */
  async retrieveImportableDomains(
    location: string,
    params: RetrieveImportableDomainsParams = {},
    options: RequestOptions = {}
  ): Promise<RetrieveImportableDomainsResponse> {
    return this.request(
      "GET",
      "/v1beta1/{location}/registrations:retrieveImportableDomains",
      { location },
      params,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{location}/registrations:retrieveRegisterParameters` */
  async retrieveRegisterParameters(
    location: string,
    params: RetrieveRegisterParametersParams = {},
    options: RequestOptions = {}
  ): Promise<RetrieveRegisterParametersResponse> {
    return this.request(
      "GET",
      "/v1beta1/{location}/registrations:retrieveRegisterParameters",
      { location },
      params,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{location}/registrations:retrieveTransferParameters` */
  async retrieveTransferParameters(
    location: string,
    params: RetrieveTransferParametersParams = {},
    options: RequestOptions = {}
  ): Promise<RetrieveTransferParametersResponse> {
    return this.request(
      "GET",
      "/v1beta1/{location}/registrations:retrieveTransferParameters",
      { location },
      params,
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{location}/registrations:searchDomains` */
  async searchDomains(
    location: string,
    params: SearchDomainsParams = {},
    options: RequestOptions = {}
  ): Promise<SearchDomainsResponse> {
    return this.request(
      "GET",
      "/v1beta1/{location}/registrations:searchDomains",
      { location },
      params,
      undefined,
      options
    );
  }

  /** `DELETE /v1beta1/{name}` */
  async deleteRegistration(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request("DELETE", "/v1beta1/{name}", { name }, {}, undefined, options);
  }

  /** `GET /v1beta1/{name}` */
  async getRegistration(name: string, options: RequestOptions = {}): Promise<Registration> {
    return this.request("GET", "/v1beta1/{name}", { name }, {}, undefined, options);
  }

  /** `PATCH /v1beta1/{name}` */
  async patchRegistration(
    name: string,
    body: Registration,
    params: PatchRegistrationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("PATCH", "/v1beta1/{name}", { name }, params, body, options);
  }

  /** `GET /v1beta1/{name}/locations` */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request("GET", "/v1beta1/{name}/locations", { name }, params, undefined, options);
  }

  /** `GET /v1beta1/{name}/operations` */
  async listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request("GET", "/v1beta1/{name}/operations", { name }, params, undefined, options);
  }

  /** `POST /v1beta1/{name}:export` */
  async exportRegistration(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request("POST", "/v1beta1/{name}:export", { name }, {}, body, options);
  }

  /** `GET /v1beta1/{parent}/registrations` */
  async listRegistrations(
    parent: string,
    params: ListRegistrationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListRegistrationsResponse> {
    return this.request("GET", "/v1beta1/{parent}/registrations", { parent }, params, undefined, options);
  }

  /** `POST /v1beta1/{parent}/registrations:import` */
  async importRegistration(
    parent: string,
    body: ImportDomainRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1beta1/{parent}/registrations:import", { parent }, {}, body, options);
  }

  /** `POST /v1beta1/{parent}/registrations:register` */
  async registerDomain(
    parent: string,
    body: RegisterDomainRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1beta1/{parent}/registrations:register", { parent }, {}, body, options);
  }

  /** `POST /v1beta1/{parent}/registrations:transfer` */
  async transferDomain(
    parent: string,
    body: TransferDomainRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1beta1/{parent}/registrations:transfer", { parent }, {}, body, options);
  }

  /** `POST /v1beta1/{registration}:configureContactSettings` */
  async configureContactSettings(
    registration: string,
    body: ConfigureContactSettingsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request(
      "POST",
      "/v1beta1/{registration}:configureContactSettings",
      { registration },
      {},
      body,
      options
    );
  }

  /** `POST /v1beta1/{registration}:configureDnsSettings` */
  async configureDnsSettings(
    registration: string,
    body: ConfigureDnsSettingsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request("POST", "/v1beta1/{registration}:configureDnsSettings", { registration }, {}, body, options);
  }

  /** `POST /v1beta1/{registration}:configureManagementSettings` */
  async configureManagementSettings(
    registration: string,
    body: ConfigureManagementSettingsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request(
      "POST",
      "/v1beta1/{registration}:configureManagementSettings",
      { registration },
      {},
      body,
      options
    );
  }

  /** `POST /v1beta1/{registration}:resetAuthorizationCode` */
  async resetAuthorizationCode(
    registration: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<AuthorizationCode> {
    return this.request(
      "POST",
      "/v1beta1/{registration}:resetAuthorizationCode",
      { registration },
      {},
      body,
      options
    );
  }

  /** `GET /v1beta1/{registration}:retrieveAuthorizationCode` */
  async retrieveAuthorizationCode(registration: string, options: RequestOptions = {}): Promise<AuthorizationCode> {
    return this.request(
      "GET",
      "/v1beta1/{registration}:retrieveAuthorizationCode",
      { registration },
      {},
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` */
  async getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request("GET", "/v1beta1/{resource}:getIamPolicy", { resource }, params, undefined, options);
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {}, body, options);
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, {}, body, options);
  }

  private async authToken(): Promise<string | undefined> {
    const provider = this.accessToken;
    if (provider === undefined) {
      return undefined;
    }
    if (typeof provider === "string") {
      return provider;
    }
    if (this.tokenInFlight === null) {
      this.tokenInFlight = Promise.resolve(provider()).finally(() => {
        this.tokenInFlight = null;
      });
    }
    return this.tokenInFlight;
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Readonly<Record<string, QueryValue>>,
    body: object | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, pathParams), query);
    const token = await this.authToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted) {
        controller.abort();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
