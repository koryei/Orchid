/**
 * Zero-dependency TypeScript SDK for the Google Access Context Manager API
 * (`apisguru-apis-googleapis.com-accesscontextmanager-v1beta-openapi`).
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
  { method: "GET", path: "/v1beta/accessPolicies", operationId: "accesscontextmanager.accessPolicies.list" },
  { method: "POST", path: "/v1beta/accessPolicies", operationId: "accesscontextmanager.accessPolicies.create" },
  {
    method: "DELETE",
    path: "/v1beta/{name}",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.delete",
  },
  { method: "GET", path: "/v1beta/{name}", operationId: "accesscontextmanager.operations.get" },
  {
    method: "PATCH",
    path: "/v1beta/{name}",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.patch",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/accessLevels",
    operationId: "accesscontextmanager.accessPolicies.accessLevels.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/accessLevels",
    operationId: "accesscontextmanager.accessPolicies.accessLevels.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/servicePerimeters",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/servicePerimeters",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path placeholder values keyed by placeholder name (without braces). */
export type PathParams = Record<string, string>;

/** Common Google API query parameters present on every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`1` or `2`). */
  "dollarXgafv"?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota quotaUser, max 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Access level rendering format accepted by several read operations. */
export type AccessLevelFormat = "LEVEL_FORMAT_UNSPECIFIED" | "AS_DEFINED" | "CEL";

/** One device OS restriction. */
export interface OsConstraint {
  minimumVersion?: string;
  osType?:
    | "OS_UNSPECIFIED"
    | "DESKTOP_MAC"
    | "DESKTOP_WINDOWS"
    | "DESKTOP_LINUX"
    | "DESKTOP_CHROME_OS"
    | "ANDROID"
    | "IOS";
  requireVerifiedChromeOs?: boolean;
}

/** Device specific restrictions for an access level condition. */
export interface DevicePolicy {
  allowedDeviceManagementLevels?: readonly ("MANAGEMENT_UNSPECIFIED" | "NONE" | "BASIC" | "COMPLETE")[];
  allowedEncryptionStatuses?: readonly (
    | "ENCRYPTION_UNSPECIFIED"
    | "ENCRYPTION_UNSUPPORTED"
    | "UNENCRYPTED"
    | "ENCRYPTED"
  )[];
  osConstraints?: readonly OsConstraint[];
  requireAdminApproval?: boolean;
  requireCorpOwned?: boolean;
  requireScreenlock?: boolean;
}

/** A textual expression in the Common Expression Language. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** A single requirement for an access level to be granted. */
export interface Condition {
  devicePolicy?: DevicePolicy;
  ipSubnetworks?: readonly string[];
  members?: readonly string[];
  negate?: boolean;
  regions?: readonly string[];
  requiredAccessLevels?: readonly string[];
}

/** An access level built from a set of recommended features. */
export interface BasicLevel {
  combiningFunction?: "AND" | "OR";
  conditions?: readonly Condition[];
}

/** An access level expressed in the Common Expression Language. */
export interface CustomLevel {
  expr?: Expr;
}

/** A label applied to requests to Google Cloud services. */
export interface AccessLevel {
  basic?: BasicLevel;
  custom?: CustomLevel;
  description?: string;
  name?: string;
  title?: string;
}

/** A container for access levels and service perimeters. */
export interface AccessPolicy {
  name?: string;
  parent?: string;
  title?: string;
}

/** Configuration for APIs allowed within a service perimeter. */
export interface VpcAccessibleServices {
  allowedServices?: readonly string[];
  enableRestriction?: boolean;
}

/** The concrete configuration of a service perimeter. */
export interface ServicePerimeterConfig {
  accessLevels?: readonly string[];
  resources?: readonly string[];
  restrictedServices?: readonly string[];
  unrestrictedServices?: readonly string[];
  vpcAccessibleServices?: VpcAccessibleServices;
}

/** A set of Google Cloud resources that can freely share data. */
export interface ServicePerimeter {
  description?: string;
  name?: string;
  perimeterType?: "PERIMETER_TYPE_REGULAR" | "PERIMETER_TYPE_BRIDGE";
  status?: ServicePerimeterConfig;
  title?: string;
}

/** A logical error model usable across REST and RPC APIs. */
export interface Status {
  code?: number;
  details?: readonly Record<string, unknown>[];
  message?: string;
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** Response to a list access policies request. */
export interface ListAccessPoliciesResponse {
  accessPolicies?: readonly AccessPolicy[];
  nextPageToken?: string;
}

/** Response to a list access levels request. */
export interface ListAccessLevelsResponse {
  accessLevels?: readonly AccessLevel[];
  nextPageToken?: string;
}

/** Response to a list service perimeters request. */
export interface ListServicePerimetersResponse {
  nextPageToken?: string;
  servicePerimeters?: readonly ServicePerimeter[];
}

/** Parameters for `GET /v1beta/accessPolicies`. */
export interface ListAccessPoliciesParams extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
  /** Required. Container resource name, e.g. `organizations/{org_id}`. */
  parent?: string;
}

/** Parameters for `GET /v1beta/{parent}/accessLevels`. */
export interface ListAccessLevelsParams extends GoogleQueryParams {
  accessLevelFormat?: AccessLevelFormat;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for `GET /v1beta/{parent}/servicePerimeters`. */
export interface ListServicePerimetersParams extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for `GET /v1beta/{name}` (operations.get). */
export interface GetOperationParams extends GoogleQueryParams {
  accessLevelFormat?: AccessLevelFormat;
}

/** Parameters for `PATCH /v1beta/{name}` (servicePerimeters.patch). */
export interface PatchServicePerimeterParams extends GoogleQueryParams {
  /** Required. Mask controlling which fields get updated. Must be non-empty. */
  updateMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://accesscontextmanager.googleapis.com";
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

function encodePathSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(value);
  });
}

function googleQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Access Context Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policies = await client.listAccessPolicies({ parent: "organizations/123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta/accessPolicies` — list every AccessPolicy under a container. */
  listAccessPolicies(
    params: ListAccessPoliciesParams = {},
    options: RequestOptions = {}
  ): Promise<ListAccessPoliciesResponse> {
    return this.request<ListAccessPoliciesResponse>("GET", "/v1beta/accessPolicies", {
      ...googleQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      parent: params.parent,
    }, options);
  }

  /** `POST /v1beta/accessPolicies` — create an AccessPolicy. */
  createAccessPolicy(
    body: AccessPolicy,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/accessPolicies",
      googleQuery(params),
      options,
      body
    );
  }

  /** `GET /v1beta/{parent}/accessLevels` — list access levels of a policy. */
  listAccessLevels(
    parent: string,
    params: ListAccessLevelsParams = {},
    options: RequestOptions = {}
  ): Promise<ListAccessLevelsResponse> {
    return this.request<ListAccessLevelsResponse>(
      "GET",
      "/v1beta/{parent}/accessLevels",
      {
        ...googleQuery(params),
        accessLevelFormat: params.accessLevelFormat,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options,
      undefined,
      { parent }
    );
  }

  /** `POST /v1beta/{parent}/accessLevels` — create an access level. */
  createAccessLevel(
    parent: string,
    body: AccessLevel,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/accessLevels",
      googleQuery(params),
      options,
      body,
      { parent }
    );
  }

  /** `GET /v1beta/{parent}/servicePerimeters` — list service perimeters. */
  listServicePerimeters(
    parent: string,
    params: ListServicePerimetersParams = {},
    options: RequestOptions = {}
  ): Promise<ListServicePerimetersResponse> {
    return this.request<ListServicePerimetersResponse>(
      "GET",
      "/v1beta/{parent}/servicePerimeters",
      { ...googleQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      options,
      undefined,
      { parent }
    );
  }

  /** `POST /v1beta/{parent}/servicePerimeters` — create a service perimeter. */
  createServicePerimeter(
    parent: string,
    body: ServicePerimeter,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/servicePerimeters",
      googleQuery(params),
      options,
      body,
      { parent }
    );
  }

  /** `GET /v1beta/{name}` — get the latest state of a long-running operation. */
  getOperation(
    name: string,
    params: GetOperationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      "/v1beta/{name}",
      { ...googleQuery(params), accessLevelFormat: params.accessLevelFormat },
      options,
      undefined,
      { name }
    );
  }

  /** `DELETE /v1beta/{name}` — delete a service perimeter by resource name. */
  deleteServicePerimeter(
    name: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1beta/{name}", googleQuery(params), options, undefined, {
      name,
    });
  }

  /** `PATCH /v1beta/{name}` — update a service perimeter. */
  patchServicePerimeter(
    name: string,
    body: ServicePerimeter,
    params: PatchServicePerimeterParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1beta/{name}",
      { ...googleQuery(params), updateMask: params.updateMask },
      options,
      body,
      { name }
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    pathParams: PathParams = {}
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathParams);
    const effectiveQuery: Record<string, QueryValue> = { ...query };
    if (effectiveQuery.key === undefined && this.apiKey !== undefined) {
      effectiveQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, effectiveQuery);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
