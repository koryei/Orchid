/**
 * Zero-dependency TypeScript SDK for the Google Backup and DR Service API
 * (`apisguru-apis-googleapis.com-backupdr-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { globalQuery, type GlobalParams, type QueryValue } from "./query";

export type { GlobalParams, QueryValue } from "./query";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "backupdr.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "backupdr.projects.locations.operations.get" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "backupdr.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "backupdr.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "backupdr.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/managementServers", operationId: "backupdr.projects.locations.managementServers.list" },
  { method: "POST", path: "/v1/{parent}/managementServers", operationId: "backupdr.projects.locations.managementServers.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "backupdr.projects.locations.managementServers.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "backupdr.projects.locations.managementServers.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "backupdr.projects.locations.managementServers.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON object shape used for loosely typed Google payloads. */
export type JsonObject = Record<string, unknown>;

/** A long-running operation returned by the Backup and DR API. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** The `Status` error model shared by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Network configuration for a ManagementServer instance. */
export interface NetworkConfig {
  readonly network?: string;
  readonly peeringMode?: string;
}

/** Management URI for the ManagementServer resource. */
export interface ManagementURI {
  readonly api?: string;
  readonly webUi?: string;
}

/** ManagementServer describes a single BackupDR ManagementServer instance. */
export interface ManagementServer {
  readonly name?: string;
  readonly description?: string;
  readonly type?: string;
  readonly state?: string;
  readonly networks?: readonly NetworkConfig[];
  readonly labels?: Record<string, string>;
  readonly etag?: string;
  readonly oauth2ClientId?: string;
  readonly managementUri?: ManagementURI;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** Response message for listing management servers. */
export interface ListManagementServersResponse {
  readonly managementServers?: readonly ManagementServer[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** An Identity and Access Management policy. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly JsonObject[];
  readonly auditConfigs?: readonly JsonObject[];
  readonly etag?: string;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  readonly [key: string]: unknown;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 bearer token sent on every request. */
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

/** Path parameters shared by the `{name}` operation routes. */
export interface OperationNameParams extends GlobalParams {
  name: string;
  requestId?: string;
}

/** Path parameters for the `{parent}` management server routes. */
export interface ManagementServerParams extends GlobalParams {
  parent: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  managementServerId?: string;
  requestId?: string;
}

/** Path parameters for the `{resource}` IAM routes. */
export interface IamParams extends GlobalParams {
  resource: string;
  "options.requestedPolicyVersion"?: number;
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

const DEFAULT_BASE_URL = "https://backupdr.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Percent-encode a resource name segment by segment. */
export function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("..")) {
    throw new Error("Path traversal is not allowed in path parameters");
  }
  return value
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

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

/**
 * Typed client for the Google Backup and DR Service API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const servers = await client.listManagementServers({ parent: "projects/p/locations/us-central1" });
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

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(params: OperationNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      `/v1/${encodePathSegment(params.name)}`,
      { ...globalQuery(params), requestId: params.requestId },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  async getOperation(params: OperationNameParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      `/v1/${encodePathSegment(params.name)}`,
      { ...globalQuery(params) },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/locations` — list supported locations for this service. */
  async listLocations(
    params: OperationNameParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      `/v1/${encodePathSegment(params.name)}/locations`,
      {
        ...globalQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations matching a filter. */
  async listOperations(
    params: OperationNameParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      `/v1/${encodePathSegment(params.name)}/operations`,
      {
        ...globalQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    params: OperationNameParams,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      `/v1/${encodePathSegment(params.name)}:cancel`,
      { ...globalQuery(params) },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/managementServers` — list management servers. */
  async listManagementServers(
    params: ManagementServerParams,
    options: RequestOptions = {}
  ): Promise<ListManagementServersResponse> {
    return this.request<ListManagementServersResponse>(
      "GET",
      `/v1/${encodePathSegment(params.parent)}/managementServers`,
      {
        ...globalQuery(params),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/managementServers` — create a management server. */
  async createManagementServer(
    params: ManagementServerParams,
    body: ManagementServer,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodePathSegment(params.parent)}/managementServers`,
      {
        ...globalQuery(params),
        managementServerId: params.managementServerId,
        requestId: params.requestId,
      },
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — get the IAM policy for a resource. */
  async getIamPolicy(params: IamParams, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      `/v1/${encodePathSegment(params.resource)}:getIamPolicy`,
      {
        ...globalQuery(params),
        "options.requestedPolicyVersion": params["options.requestedPolicyVersion"],
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — set the IAM policy for a resource. */
  async setIamPolicy(
    params: IamParams,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      `/v1/${encodePathSegment(params.resource)}:setIamPolicy`,
      { ...globalQuery(params) },
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — list caller permissions on a resource. */
  async testIamPermissions(
    params: IamParams,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      `/v1/${encodePathSegment(params.resource)}:testIamPermissions`,
      { ...globalQuery(params) },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const effectiveQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && effectiveQuery.key === undefined) {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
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
