/**
 * Zero-dependency TypeScript SDK for the Cloud Domains API v1alpha2
 * (`apisguru-apis-googleapis.com-domains-v1alpha2-openapi`).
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
    path: "/v1alpha2/{location}/registrations:retrieveImportableDomains",
    operationId: "domains.projects.locations.registrations.retrieveImportableDomains",
  },
  {
    method: "GET",
    path: "/v1alpha2/{location}/registrations:retrieveRegisterParameters",
    operationId: "domains.projects.locations.registrations.retrieveRegisterParameters",
  },
  {
    method: "GET",
    path: "/v1alpha2/{location}/registrations:retrieveTransferParameters",
    operationId: "domains.projects.locations.registrations.retrieveTransferParameters",
  },
  {
    method: "GET",
    path: "/v1alpha2/{location}/registrations:searchDomains",
    operationId: "domains.projects.locations.registrations.searchDomains",
  },
  { method: "DELETE", path: "/v1alpha2/{name}", operationId: "domains.projects.locations.registrations.delete" },
  { method: "GET", path: "/v1alpha2/{name}", operationId: "domains.projects.locations.registrations.get" },
  { method: "PATCH", path: "/v1alpha2/{name}", operationId: "domains.projects.locations.registrations.patch" },
  { method: "GET", path: "/v1alpha2/{name}/locations", operationId: "domains.projects.locations.list" },
  { method: "GET", path: "/v1alpha2/{name}/operations", operationId: "domains.projects.locations.operations.list" },
  { method: "POST", path: "/v1alpha2/{name}:export", operationId: "domains.projects.locations.registrations.export" },
  {
    method: "GET",
    path: "/v1alpha2/{parent}/registrations",
    operationId: "domains.projects.locations.registrations.list",
  },
  {
    method: "POST",
    path: "/v1alpha2/{parent}/registrations:import",
    operationId: "domains.projects.locations.registrations.import",
  },
  {
    method: "POST",
    path: "/v1alpha2/{parent}/registrations:register",
    operationId: "domains.projects.locations.registrations.register",
  },
  {
    method: "POST",
    path: "/v1alpha2/{parent}/registrations:transfer",
    operationId: "domains.projects.locations.registrations.transfer",
  },
  {
    method: "POST",
    path: "/v1alpha2/{registration}:configureContactSettings",
    operationId: "domains.projects.locations.registrations.configureContactSettings",
  },
  {
    method: "POST",
    path: "/v1alpha2/{registration}:configureDnsSettings",
    operationId: "domains.projects.locations.registrations.configureDnsSettings",
  },
  {
    method: "POST",
    path: "/v1alpha2/{registration}:configureManagementSettings",
    operationId: "domains.projects.locations.registrations.configureManagementSettings",
  },
  {
    method: "POST",
    path: "/v1alpha2/{registration}:resetAuthorizationCode",
    operationId: "domains.projects.locations.registrations.resetAuthorizationCode",
  },
  {
    method: "GET",
    path: "/v1alpha2/{registration}:retrieveAuthorizationCode",
    operationId: "domains.projects.locations.registrations.retrieveAuthorizationCode",
  },
  {
    method: "GET",
    path: "/v1alpha2/{resource}:getIamPolicy",
    operationId: "domains.projects.locations.registrations.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha2/{resource}:setIamPolicy",
    operationId: "domains.projects.locations.registrations.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha2/{resource}:testIamPermissions",
    operationId: "domains.projects.locations.registrations.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Query parameters shared by every Cloud Domains operation. */
export interface CommonQuery {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Per-call options. */
export interface CallOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  bearerToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Long-running operation resource. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
}

/** Registration resource. */
export interface Registration extends JsonObject {
  name?: string;
  domainName?: string;
  state?: string;
}

/** IAM policy resource. */
export interface Policy extends JsonObject {
  version?: number;
  etag?: string;
}

/** Domain transfer authorization code. */
export interface AuthorizationCode extends JsonObject {
  code?: string;
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

/** Args of `retrieveImportableDomains`. */
export type RetrieveImportableDomainsArgs = CommonQuery & {
  location: string;
  pageSize?: number;
  pageToken?: string;
};

/** Args of `retrieveRegisterParameters`. */
export type RetrieveRegisterParametersArgs = CommonQuery & { location: string; domainName?: string };

/** Args of `retrieveTransferParameters`. */
export type RetrieveTransferParametersArgs = CommonQuery & { location: string; domainName?: string };

/** Args of `searchDomains`. */
export type SearchDomainsArgs = CommonQuery & { location: string; query?: string };

/** Args of `deleteRegistration` / `getRegistration`. */
export type RegistrationNameArgs = CommonQuery & { name: string };

/** Args of `patchRegistration`. */
export type PatchRegistrationArgs = RegistrationNameArgs & { updateMask?: string; body?: JsonObject };

/** Args of `listLocations` / `listOperations`. */
export type ListArgs = CommonQuery & { name: string; filter?: string; pageSize?: number; pageToken?: string };

/** Args of `exportRegistration`. */
export type ExportRegistrationArgs = RegistrationNameArgs & { body?: JsonObject };

/** Args of `listRegistrations`. */
export type ListRegistrationsArgs = CommonQuery & {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Args of `importRegistration` / `registerDomain` / `transferDomain`. */
export type RegistrationParentArgs = CommonQuery & { parent: string; body?: JsonObject };

/** Args of the configure/reset registration operations. */
export type RegistrationActionArgs = CommonQuery & { registration: string; body?: JsonObject };

/** Args of `retrieveAuthorizationCode`. */
export type RetrieveAuthorizationCodeArgs = CommonQuery & { registration: string };

/** Args of `getIamPolicy`. */
export type GetIamPolicyArgs = CommonQuery & { resource: string; requestedPolicyVersion?: number };

/** Args of `setIamPolicy` / `testIamPermissions`. */
export type ResourceBodyArgs = CommonQuery & { resource: string; body?: JsonObject };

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

function fill(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (!value) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value).replace(/%2F/g, "/");
  });
}

function commonQuery(args: CommonQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": args.xgafv,
    access_token: args.accessToken,
    alt: args.alt,
    callback: args.callback,
    fields: args.fields,
    key: args.key,
    oauth_token: args.oauthToken,
    prettyPrint: args.prettyPrint,
    quotaUser: args.quotaUser,
    upload_protocol: args.uploadProtocol,
    uploadType: args.uploadType,
  };
}

/**
 * Typed client for the Cloud Domains API v1alpha2.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.TOKEN });
 * const registration = await client.getRegistration({ name: "projects/p/locations/global/registrations/example.com" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1alpha2/{location}/registrations:retrieveImportableDomains` */
  async retrieveImportableDomains(
    args: RetrieveImportableDomainsArgs,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{location}/registrations:retrieveImportableDomains", { location: args.location }),
      { ...commonQuery(args), pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1alpha2/{location}/registrations:retrieveRegisterParameters` */
  async retrieveRegisterParameters(
    args: RetrieveRegisterParametersArgs,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{location}/registrations:retrieveRegisterParameters", { location: args.location }),
      { ...commonQuery(args), domainName: args.domainName },
      undefined,
      options
    );
  }

  /** `GET /v1alpha2/{location}/registrations:retrieveTransferParameters` */
  async retrieveTransferParameters(
    args: RetrieveTransferParametersArgs,
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{location}/registrations:retrieveTransferParameters", { location: args.location }),
      { ...commonQuery(args), domainName: args.domainName },
      undefined,
      options
    );
  }

  /** `GET /v1alpha2/{location}/registrations:searchDomains` */
  async searchDomains(args: SearchDomainsArgs, options: CallOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{location}/registrations:searchDomains", { location: args.location }),
      { ...commonQuery(args), query: args.query },
      undefined,
      options
    );
  }

  /** `DELETE /v1alpha2/{name}` */
  async deleteRegistration(args: RegistrationNameArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "DELETE",
      fill("/v1alpha2/{name}", { name: args.name }),
      { ...commonQuery(args) },
      undefined,
      options
    );
  }

  /** `GET /v1alpha2/{name}` */
  async getRegistration(args: RegistrationNameArgs, options: CallOptions = {}): Promise<Registration> {
    return this.request(
      "GET",
      fill("/v1alpha2/{name}", { name: args.name }),
      { ...commonQuery(args) },
      undefined,
      options
    );
  }

  /** `PATCH /v1alpha2/{name}` */
  async patchRegistration(args: PatchRegistrationArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "PATCH",
      fill("/v1alpha2/{name}", { name: args.name }),
      { ...commonQuery(args), updateMask: args.updateMask },
      args.body,
      options
    );
  }

  /** `GET /v1alpha2/{name}/locations` */
  async listLocations(args: ListArgs, options: CallOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{name}/locations", { name: args.name }),
      { ...commonQuery(args), filter: args.filter, pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1alpha2/{name}/operations` */
  async listOperations(args: ListArgs, options: CallOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{name}/operations", { name: args.name }),
      { ...commonQuery(args), filter: args.filter, pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1alpha2/{name}:export` */
  async exportRegistration(args: ExportRegistrationArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{name}:export", { name: args.name }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `GET /v1alpha2/{parent}/registrations` */
  async listRegistrations(args: ListRegistrationsArgs, options: CallOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      fill("/v1alpha2/{parent}/registrations", { parent: args.parent }),
      { ...commonQuery(args), filter: args.filter, pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1alpha2/{parent}/registrations:import` */
  async importRegistration(args: RegistrationParentArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{parent}/registrations:import", { parent: args.parent }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{parent}/registrations:register` */
  async registerDomain(args: RegistrationParentArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{parent}/registrations:register", { parent: args.parent }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{parent}/registrations:transfer` */
  async transferDomain(args: RegistrationParentArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{parent}/registrations:transfer", { parent: args.parent }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{registration}:configureContactSettings` */
  async configureContactSettings(args: RegistrationActionArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{registration}:configureContactSettings", { registration: args.registration }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{registration}:configureDnsSettings` */
  async configureDnsSettings(args: RegistrationActionArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{registration}:configureDnsSettings", { registration: args.registration }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{registration}:configureManagementSettings` */
  async configureManagementSettings(args: RegistrationActionArgs, options: CallOptions = {}): Promise<Operation> {
    return this.request(
      "POST",
      fill("/v1alpha2/{registration}:configureManagementSettings", { registration: args.registration }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{registration}:resetAuthorizationCode` */
  async resetAuthorizationCode(args: RegistrationActionArgs, options: CallOptions = {}): Promise<AuthorizationCode> {
    return this.request(
      "POST",
      fill("/v1alpha2/{registration}:resetAuthorizationCode", { registration: args.registration }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `GET /v1alpha2/{registration}:retrieveAuthorizationCode` */
  async retrieveAuthorizationCode(
    args: RetrieveAuthorizationCodeArgs,
    options: CallOptions = {}
  ): Promise<AuthorizationCode> {
    return this.request(
      "GET",
      fill("/v1alpha2/{registration}:retrieveAuthorizationCode", { registration: args.registration }),
      { ...commonQuery(args) },
      undefined,
      options
    );
  }

  /** `GET /v1alpha2/{resource}:getIamPolicy` */
  async getIamPolicy(args: GetIamPolicyArgs, options: CallOptions = {}): Promise<Policy> {
    return this.request(
      "GET",
      fill("/v1alpha2/{resource}:getIamPolicy", { resource: args.resource }),
      { ...commonQuery(args), "options.requestedPolicyVersion": args.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v1alpha2/{resource}:setIamPolicy` */
  async setIamPolicy(args: ResourceBodyArgs, options: CallOptions = {}): Promise<Policy> {
    return this.request(
      "POST",
      fill("/v1alpha2/{resource}:setIamPolicy", { resource: args.resource }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  /** `POST /v1alpha2/{resource}:testIamPermissions` */
  async testIamPermissions(
    args: ResourceBodyArgs,
    options: CallOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request(
      "POST",
      fill("/v1alpha2/{resource}:testIamPermissions", { resource: args.resource }),
      { ...commonQuery(args) },
      args.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: CallOptions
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
        if (this.bearerToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.bearerToken}`));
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
