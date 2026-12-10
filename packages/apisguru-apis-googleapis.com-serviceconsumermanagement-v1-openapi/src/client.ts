/**
 * Zero-dependency TypeScript SDK for the Service Consumer Management API
 * (`apisguru-apis-googleapis.com-serviceconsumermanagement-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "serviceconsumermanagement.services.tenancyUnits.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "serviceconsumermanagement.operations.list" },
  { method: "POST", path: "/v1/{name}:applyProjectConfig", operationId: "serviceconsumermanagement.services.tenancyUnits.applyProjectConfig" },
  { method: "POST", path: "/v1/{name}:attachProject", operationId: "serviceconsumermanagement.services.tenancyUnits.attachProject" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "serviceconsumermanagement.operations.cancel" },
  { method: "POST", path: "/v1/{name}:deleteProject", operationId: "serviceconsumermanagement.services.tenancyUnits.deleteProject" },
  { method: "POST", path: "/v1/{name}:removeProject", operationId: "serviceconsumermanagement.services.tenancyUnits.removeProject" },
  { method: "POST", path: "/v1/{name}:undeleteProject", operationId: "serviceconsumermanagement.services.tenancyUnits.undeleteProject" },
  { method: "GET", path: "/v1/{parent}/tenancyUnits", operationId: "serviceconsumermanagement.services.tenancyUnits.list" },
  { method: "POST", path: "/v1/{parent}/tenancyUnits", operationId: "serviceconsumermanagement.services.tenancyUnits.create" },
  { method: "POST", path: "/v1/{parent}:addProject", operationId: "serviceconsumermanagement.services.tenancyUnits.addProject" },
  { method: "GET", path: "/v1/{parent}:search", operationId: "serviceconsumermanagement.services.search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object as used by the Google API payloads. */
export type JsonObject = Record<string, unknown>;

/** Common system query parameters accepted by every operation. */
export interface SystemParams {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

const SYSTEM_KEYS: readonly string[] = [
  "$.xgafv",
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
];

/** The `Status` error model embedded in an {@link Operation}. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** Long-running operation returned by most mutating calls. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: JsonObject;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: JsonObject;
}

/** Response message for `operations.list`. */
export interface ListOperationsResponse {
  readonly nextPageToken?: string;
  readonly operations?: readonly Operation[];
}

/** Status of a tenant resource inside a tenancy unit. */
export type TenantResourceStatus =
  | "STATUS_UNSPECIFIED"
  | "PENDING_CREATE"
  | "ACTIVE"
  | "PENDING_DELETE"
  | "FAILED"
  | "DELETED";

/** Resource constituting a tenancy unit. */
export interface TenantResource {
  readonly resource?: string;
  readonly status?: TenantResourceStatus;
  readonly tag?: string;
}

/** Representation of a tenancy unit. */
export interface TenancyUnit {
  readonly consumer?: string;
  readonly createTime?: string;
  readonly name?: string;
  readonly service?: string;
  readonly tenantResources?: readonly TenantResource[];
}

/** Response message for `tenancyUnits.list`. */
export interface ListTenancyUnitsResponse {
  readonly nextPageToken?: string;
  readonly tenancyUnits?: readonly TenancyUnit[];
}

/** Response message for `services.search`. */
export interface SearchTenancyUnitsResponse {
  readonly nextPageToken?: string;
  readonly tenancyUnits?: readonly TenancyUnit[];
}

/** Billing configuration for a tenant project. */
export interface BillingConfig {
  readonly billingAccount?: string;
}

/** IAM service account configuration for a tenant project. */
export interface ServiceAccountConfig {
  readonly accountId?: string;
  readonly tenantProjectRoles?: readonly string[];
}

/** A single IAM policy binding applied to a tenant project. */
export interface PolicyBinding {
  readonly members?: readonly string[];
  readonly role?: string;
}

/** Ownership and policy settings for a tenant project. */
export interface TenantProjectPolicy {
  readonly policyBindings?: readonly PolicyBinding[];
}

/** Configuration of a tenant project within a tenancy unit. */
export interface TenantProjectConfig {
  readonly billingConfig?: BillingConfig;
  readonly folder?: string;
  readonly labels?: Record<string, string>;
  readonly serviceAccountConfig?: ServiceAccountConfig;
  readonly services?: readonly string[];
  readonly tenantProjectPolicy?: TenantProjectPolicy;
}

/** Body of `tenancyUnits.addProject`. */
export interface AddTenantProjectRequest {
  readonly projectConfig?: TenantProjectConfig;
  readonly tag?: string;
}

/** Body of `tenancyUnits.applyProjectConfig`. */
export interface ApplyTenantProjectConfigRequest {
  readonly projectConfig?: TenantProjectConfig;
  readonly tag?: string;
}

/** Body of `tenancyUnits.attachProject`. */
export interface AttachTenantProjectRequest {
  readonly externalResource?: string;
  readonly reservedResource?: string;
  readonly tag?: string;
}

/** Body of `tenancyUnits.create`. */
export interface CreateTenancyUnitRequest {
  readonly tenancyUnitId?: string;
}

/** Body of `tenancyUnits.deleteProject`. */
export interface DeleteTenantProjectRequest {
  readonly tag?: string;
}

/** Body of `tenancyUnits.removeProject`. */
export interface RemoveTenantProjectRequest {
  readonly tag?: string;
}

/** Body of `tenancyUnits.undeleteProject`. */
export interface UndeleteTenantProjectRequest {
  readonly tag?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://serviceconsumermanagement.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function queryFrom(source: unknown, keys: readonly string[]): Record<string, QueryValue> {
  const record = source === undefined || source === null ? {} : (source as Record<string, unknown>);
  const query: Record<string, QueryValue> = {};
  for (const key of keys) {
    const value = record[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    } else {
      query[key] = String(value);
    }
  }
  return query;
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
 * Typed client for the Service Consumer Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: await getToken() });
 * const units = await client.listTenancyUnits({ parent: "services/x/projects/1" });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template plus path/query parameters. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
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
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const apiKey = query["key"] ?? this.apiKey;
    if (apiKey !== undefined) {
      url.searchParams.set("key", String(apiKey));
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "" && key !== "key") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — delete a tenancy unit. */
  async deleteTenancyUnit(
    params: DeleteTenancyUnitParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { name: params.name }, queryFrom(params, SYSTEM_KEYS), undefined, options);
  }

  /** `GET /v1/{name}` — list operations matching a filter. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}",
      { name: params.name },
      queryFrom(params, ["filter", "pageSize", "pageToken", ...SYSTEM_KEYS]),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:applyProjectConfig` — apply a configuration to a tenant project. */
  async applyProjectConfig(
    params: ApplyProjectConfigParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{name}:applyProjectConfig",
      { name: params.name },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:attachProject` — attach an existing project to a tenancy unit. */
  async attachProject(params: AttachProjectParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{name}:attachProject",
      { name: params.name },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(params: CancelOperationParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{name}:cancel",
      { name: params.name },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:deleteProject` — delete a tenant project resource. */
  async deleteProject(params: DeleteProjectParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{name}:deleteProject",
      { name: params.name },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:removeProject` — remove a tenant project resource. */
  async removeProject(params: RemoveProjectParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{name}:removeProject",
      { name: params.name },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:undeleteProject` — undelete a previously deleted tenant project. */
  async undeleteProject(params: UndeleteProjectParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{name}:undeleteProject",
      { name: params.name },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/tenancyUnits` — find the tenancy unit for a service consumer. */
  async listTenancyUnits(
    params: ListTenancyUnitsParams,
    options: RequestOptions = {}
  ): Promise<ListTenancyUnitsResponse> {
    return this.request<ListTenancyUnitsResponse>(
      "GET",
      "/v1/{parent}/tenancyUnits",
      { parent: params.parent },
      queryFrom(params, ["filter", "pageSize", "pageToken", ...SYSTEM_KEYS]),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/tenancyUnits` — create a tenancy unit with no tenant resources. */
  async createTenancyUnit(
    params: CreateTenancyUnitParams,
    options: RequestOptions = {}
  ): Promise<TenancyUnit> {
    return this.request<TenancyUnit>(
      "POST",
      "/v1/{parent}/tenancyUnits",
      { parent: params.parent },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}:addProject` — add a new tenant project to the tenancy unit. */
  async addProject(params: AddProjectParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}:addProject",
      { parent: params.parent },
      queryFrom(params, SYSTEM_KEYS),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}:search` — search tenancy units for a managed service. */
  async search(
    params: SearchParams,
    options: RequestOptions = {}
  ): Promise<SearchTenancyUnitsResponse> {
    return this.request<SearchTenancyUnitsResponse>(
      "GET",
      "/v1/{parent}:search",
      { parent: params.parent },
      queryFrom(params, ["pageSize", "pageToken", "query", ...SYSTEM_KEYS]),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Parameters of `DELETE /v1/{name}`. */
export interface DeleteTenancyUnitParams extends SystemParams {
  readonly name: string;
}

/** Parameters of `GET /v1/{name}`. */
export interface ListOperationsParams extends SystemParams {
  readonly name: string;
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `POST /v1/{name}:applyProjectConfig`. */
export interface ApplyProjectConfigParams extends SystemParams {
  readonly name: string;
  readonly body?: ApplyTenantProjectConfigRequest;
}

/** Parameters of `POST /v1/{name}:attachProject`. */
export interface AttachProjectParams extends SystemParams {
  readonly name: string;
  readonly body?: AttachTenantProjectRequest;
}

/** Parameters of `POST /v1/{name}:cancel`. */
export interface CancelOperationParams extends SystemParams {
  readonly name: string;
  readonly body?: JsonObject;
}

/** Parameters of `POST /v1/{name}:deleteProject`. */
export interface DeleteProjectParams extends SystemParams {
  readonly name: string;
  readonly body?: DeleteTenantProjectRequest;
}

/** Parameters of `POST /v1/{name}:removeProject`. */
export interface RemoveProjectParams extends SystemParams {
  readonly name: string;
  readonly body?: RemoveTenantProjectRequest;
}

/** Parameters of `POST /v1/{name}:undeleteProject`. */
export interface UndeleteProjectParams extends SystemParams {
  readonly name: string;
  readonly body?: UndeleteTenantProjectRequest;
}

/** Parameters of `GET /v1/{parent}/tenancyUnits`. */
export interface ListTenancyUnitsParams extends SystemParams {
  readonly parent: string;
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/tenancyUnits`. */
export interface CreateTenancyUnitParams extends SystemParams {
  readonly parent: string;
  readonly body?: CreateTenancyUnitRequest;
}

/** Parameters of `POST /v1/{parent}:addProject`. */
export interface AddProjectParams extends SystemParams {
  readonly parent: string;
  readonly body?: AddTenantProjectRequest;
}

/** Parameters of `GET /v1/{parent}:search`. */
export interface SearchParams extends SystemParams {
  readonly parent: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly query?: string;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
