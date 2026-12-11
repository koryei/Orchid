/**
 * Zero-dependency TypeScript SDK for the Google Cloud App Hub API (v1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import {
  DEFAULT_JSON_LIMITS,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafeQuery,
  encodePathValue,
  redactError,
  redactSecrets,
} from "./security";
import type {
  Application,
  CancelOperationRequest,
  DetachServiceProjectAttachmentRequest,
  DetachServiceProjectAttachmentResponse,
  Empty,
  ListApplicationsResponse,
  ListDiscoveredServicesResponse,
  ListDiscoveredWorkloadsResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListServiceProjectAttachmentsResponse,
  ListServicesResponse,
  ListWorkloadsResponse,
  LookupServiceProjectAttachmentResponse,
  Operation,
  Policy,
  Service,
  ServiceProjectAttachment,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  Workload,
} from "./types";

/** Default API origin for App Hub. */
export const DEFAULT_BASE_URL = "https://apphub.googleapis.com";

/** OAuth scope required by every App Hub operation. */
export const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link AppHubClient}. */
export interface AppHubClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth 2.0 access token or a provider function invoked per request. */
  token?: AuthToken;
  /** API key sent as the `key` query parameter when no token is configured. */
  apiKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

/** Query parameters shared by every App Hub request. */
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

/** Parameters for `apphub.projects.locations.serviceProjectAttachments.delete`. */
export interface DeleteServiceProjectAttachmentParams extends CommonQuery {
  /** Required. Value for name. */
  name: string;
  /** Optional. A unique request id used for deduplication on retries. */
  requestId?: string;
}

/** Parameters for `apphub.projects.locations.serviceProjectAttachments.get`. */
export interface GetServiceProjectAttachmentParams extends CommonQuery {
  /** Required. Value for name. */
  name: string;
}

/** Parameters for `apphub.projects.locations.workloads.patch`. */
export interface PatchWorkloadParams extends CommonQuery {
  /** Identifier. The resource name of the Workload. */
  name: string;
  /** Optional. A unique request id used for deduplication on retries. */
  requestId?: string;
  /** Required. Field mask of the fields to overwrite. */
  updateMask?: string;
}

/** Parameters for `apphub.projects.locations.list`. */
export interface ListLocationsParams extends CommonQuery {
  /** The resource that owns the locations collection, if applicable. */
  name: string;
  /** A filter to narrow down results. */
  filter?: string;
  /** The maximum number of results to return. */
  pageSize?: number;
  /** A page token from a previous response. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.operations.list`. */
export interface ListOperationsParams extends CommonQuery {
  /** The name of the operation's parent resource. */
  name: string;
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.operations.cancel`. */
export interface CancelOperationParams extends CommonQuery {
  /** The name of the operation resource to be cancelled. */
  name: string;
}

/** Parameters for `apphub.projects.locations.detachServiceProjectAttachment`. */
export interface DetachServiceProjectAttachmentParams extends CommonQuery {
  /** Required. Value for name. */
  name: string;
}

/** Parameters for `apphub.projects.locations.lookupServiceProjectAttachment`. */
export interface LookupServiceProjectAttachmentParams extends CommonQuery {
  /** Required. Value for name. */
  name: string;
}

/** Parameters for `apphub.projects.locations.applications.list`. */
export interface ListApplicationsParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Optional. Filtering results. */
  filter?: string;
  /** Optional. Hint for how to order the results. */
  orderBy?: string;
  /** Optional. Requested page size. */
  pageSize?: number;
  /** Optional. A token identifying a page of results. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.applications.create`. */
export interface CreateApplicationParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Required. The Application identifier. */
  applicationId?: string;
  /** Optional. A unique request id used for deduplication on retries. */
  requestId?: string;
}

/** Parameters for `apphub.projects.locations.discoveredServices.list`. */
export interface ListDiscoveredServicesParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Optional. Filtering results. */
  filter?: string;
  /** Optional. Hint for how to order the results. */
  orderBy?: string;
  /** Optional. Requested page size. */
  pageSize?: number;
  /** Optional. A token identifying a page of results. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.discoveredWorkloads.list`. */
export interface ListDiscoveredWorkloadsParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Optional. Filtering results. */
  filter?: string;
  /** Optional. Hint for how to order the results. */
  orderBy?: string;
  /** Optional. Requested page size. */
  pageSize?: number;
  /** Optional. A token identifying a page of results. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.serviceProjectAttachments.list`. */
export interface ListServiceProjectAttachmentsParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Optional. Filtering results. */
  filter?: string;
  /** Optional. Hint for how to order the results. */
  orderBy?: string;
  /** Optional. Requested page size. */
  pageSize?: number;
  /** Optional. A token identifying a page of results. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.serviceProjectAttachments.create`. */
export interface CreateServiceProjectAttachmentParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Required. The service project attachment identifier. */
  serviceProjectAttachmentId?: string;
  /** Optional. A unique request id used for deduplication on retries. */
  requestId?: string;
}

/** Parameters for `apphub.projects.locations.applications.services.list`. */
export interface ListServicesParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Optional. Filtering results. */
  filter?: string;
  /** Optional. Hint for how to order the results. */
  orderBy?: string;
  /** Optional. Requested page size. */
  pageSize?: number;
  /** Optional. A token identifying a page of results. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.applications.services.create`. */
export interface CreateServiceParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Required. The Service identifier. */
  serviceId?: string;
  /** Optional. A unique request id used for deduplication on retries. */
  requestId?: string;
}

/** Parameters for `apphub.projects.locations.applications.workloads.list`. */
export interface ListWorkloadsParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Optional. Filtering results. */
  filter?: string;
  /** Optional. Hint for how to order the results. */
  orderBy?: string;
  /** Optional. Requested page size. */
  pageSize?: number;
  /** Optional. A token identifying a page of results. */
  pageToken?: string;
}

/** Parameters for `apphub.projects.locations.applications.workloads.create`. */
export interface CreateWorkloadParams extends CommonQuery {
  /** Required. Value for parent. */
  parent: string;
  /** Required. The Workload identifier. */
  workloadId?: string;
  /** Optional. A unique request id used for deduplication on retries. */
  requestId?: string;
}

/** Parameters for `apphub.projects.locations.applications.getIamPolicy`. */
export interface GetIamPolicyParams extends CommonQuery {
  /** REQUIRED: The resource for which the policy is being requested. */
  resource: string;
  /** Optional. The maximum policy version that will be used to format the policy. */
  "options.requestedPolicyVersion"?: number;
}

/** Parameters for `apphub.projects.locations.applications.setIamPolicy`. */
export interface SetIamPolicyParams extends CommonQuery {
  /** REQUIRED: The resource for which the policy is being specified. */
  resource: string;
}

/** Parameters for `apphub.projects.locations.applications.testIamPermissions`. */
export interface TestIamPermissionsParams extends CommonQuery {
  /** REQUIRED: The resource for which the policy detail is being requested. */
  resource: string;
}

const EP_SERVICE_PROJECT_ATTACHMENTS_DELETE: EndpointSpec = {
  method: "DELETE",
  path: "/v1/{name}",
  operationId: "apphub.projects.locations.serviceProjectAttachments.delete",
};

const EP_SERVICE_PROJECT_ATTACHMENTS_GET: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}",
  operationId: "apphub.projects.locations.serviceProjectAttachments.get",
};

const EP_WORKLOADS_PATCH: EndpointSpec = {
  method: "PATCH",
  path: "/v1/{name}",
  operationId: "apphub.projects.locations.applications.workloads.patch",
};

const EP_LOCATIONS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}/locations",
  operationId: "apphub.projects.locations.list",
};

const EP_OPERATIONS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}/operations",
  operationId: "apphub.projects.locations.operations.list",
};

const EP_OPERATIONS_CANCEL: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:cancel",
  operationId: "apphub.projects.locations.operations.cancel",
};

const EP_DETACH_SERVICE_PROJECT_ATTACHMENT: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:detachServiceProjectAttachment",
  operationId: "apphub.projects.locations.detachServiceProjectAttachment",
};

const EP_LOOKUP_SERVICE_PROJECT_ATTACHMENT: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}:lookupServiceProjectAttachment",
  operationId: "apphub.projects.locations.lookupServiceProjectAttachment",
};

const EP_APPLICATIONS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/applications",
  operationId: "apphub.projects.locations.applications.list",
};

const EP_APPLICATIONS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/applications",
  operationId: "apphub.projects.locations.applications.create",
};

const EP_DISCOVERED_SERVICES_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/discoveredServices",
  operationId: "apphub.projects.locations.discoveredServices.list",
};

const EP_DISCOVERED_WORKLOADS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/discoveredWorkloads",
  operationId: "apphub.projects.locations.discoveredWorkloads.list",
};

const EP_SERVICE_PROJECT_ATTACHMENTS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/serviceProjectAttachments",
  operationId: "apphub.projects.locations.serviceProjectAttachments.list",
};

const EP_SERVICE_PROJECT_ATTACHMENTS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/serviceProjectAttachments",
  operationId: "apphub.projects.locations.serviceProjectAttachments.create",
};

const EP_SERVICES_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/services",
  operationId: "apphub.projects.locations.applications.services.list",
};

const EP_SERVICES_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/services",
  operationId: "apphub.projects.locations.applications.services.create",
};

const EP_WORKLOADS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/workloads",
  operationId: "apphub.projects.locations.applications.workloads.list",
};

const EP_WORKLOADS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/workloads",
  operationId: "apphub.projects.locations.applications.workloads.create",
};

const EP_GET_IAM_POLICY: EndpointSpec = {
  method: "GET",
  path: "/v1/{resource}:getIamPolicy",
  operationId: "apphub.projects.locations.applications.getIamPolicy",
};

const EP_SET_IAM_POLICY: EndpointSpec = {
  method: "POST",
  path: "/v1/{resource}:setIamPolicy",
  operationId: "apphub.projects.locations.applications.setIamPolicy",
};

const EP_TEST_IAM_PERMISSIONS: EndpointSpec = {
  method: "POST",
  path: "/v1/{resource}:testIamPermissions",
  operationId: "apphub.projects.locations.applications.testIamPermissions",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_SERVICE_PROJECT_ATTACHMENTS_DELETE,
  EP_SERVICE_PROJECT_ATTACHMENTS_GET,
  EP_WORKLOADS_PATCH,
  EP_LOCATIONS_LIST,
  EP_OPERATIONS_LIST,
  EP_OPERATIONS_CANCEL,
  EP_DETACH_SERVICE_PROJECT_ATTACHMENT,
  EP_LOOKUP_SERVICE_PROJECT_ATTACHMENT,
  EP_APPLICATIONS_LIST,
  EP_APPLICATIONS_CREATE,
  EP_DISCOVERED_SERVICES_LIST,
  EP_DISCOVERED_WORKLOADS_LIST,
  EP_SERVICE_PROJECT_ATTACHMENTS_LIST,
  EP_SERVICE_PROJECT_ATTACHMENTS_CREATE,
  EP_SERVICES_LIST,
  EP_SERVICES_CREATE,
  EP_WORKLOADS_LIST,
  EP_WORKLOADS_CREATE,
  EP_GET_IAM_POLICY,
  EP_SET_IAM_POLICY,
  EP_TEST_IAM_PERMISSIONS,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);
const MAX_RETRY_AFTER_MS = 2_000;

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

function appendQuery(url: URL, query: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Parse a `Retry-After` header, which is either a number of seconds or an
 * HTTP date. Returns milliseconds clamped to {@link MAX_RETRY_AFTER_MS}.
 */
function retryAfterMs(header: string | null): number {
  if (!header) return 0;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_AFTER_MS) : 0;
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) return 0;
  return Math.max(0, Math.min(date - Date.now(), MAX_RETRY_AFTER_MS));
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Validate an API origin at construction time: no credentials, no path
 * prefix, no query and no fragment. This blocks origin-override tricks such
 * as `https://apphub.googleapis.com@evil.example`.
 */
function assertSafeOrigin(url: URL): void {
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  if (url.pathname.length > 0 && url.pathname !== "/") {
    throw new Error("Base URL must not contain a path");
  }
}

function parseOrigin(baseUrl: string): URL {
  try {
    return new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
}

/** Client for the Google Cloud App Hub API. */
export class AppHubClient {
  readonly baseUrl: string;
  private readonly config: AppHubClientConfig;
  private readonly origin: string;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(config: AppHubClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const url = parseOrigin(this.baseUrl);
    assertSafeOrigin(url);
    this.origin = url.origin;
  }

  private secrets(): string[] {
    const token = this.config.token;
    const values: (string | undefined)[] = [this.config.apiKey];
    if (typeof token === "string") values.push(token);
    return values.filter((value): value is string => typeof value === "string" && value.length > 0);
  }

  /**
   * Resolve the bearer token once per refresh: concurrent requests share the
   * same in-flight promise (single-flight) so a token endpoint is never hit
   * by a thundering herd, and the promise is cleared once settled so the next
   * request refreshes again.
   */
  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    if (typeof token === "string") return this.formatToken(token);
    if (!this.inflightToken) {
      this.inflightToken = (async () => {
        try {
          return this.formatToken(await token());
        } finally {
          this.inflightToken = null;
        }
      })();
    }
    return this.inflightToken;
  }

  private formatToken(value: string): string | undefined {
    if (/\r|\n/.test(value)) {
      throw new Error("Invalid CRLF sequence in auth token");
    }
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, unknown>,
  ): string {
    const origin = parseOrigin(this.baseUrl);
    assertSafeOrigin(origin);
    if (!ALLOWED_PROTOCOLS.has(origin.protocol)) {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== this.origin || url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertSafeQuery(query);
    appendQuery(url, query);
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, unknown>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const pathParams = options.pathParams ?? {};
    const query: Record<string, unknown> = { ...(options.query ?? {}) };
    if (this.config.apiKey && query.key === undefined) {
      query.key = this.config.apiKey;
    }
    const url = this.buildUrl(endpoint, pathParams, query);
    if (options.body !== undefined) {
      assertSafeJson(options.body, DEFAULT_JSON_LIMITS);
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const secrets = this.secrets();
    const hasBody = payload !== undefined && endpoint.method !== "GET" && endpoint.method !== "HEAD";

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", assertSafeHeaderValue(auth));
      if (hasBody) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      if (options.signal?.aborted) controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: hasBody ? payload : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                redactSecrets(text, secrets),
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          if (text.length === 0) return {} as T;
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const delay = retryAfterMs(response.headers.get("Retry-After")) || baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = redactSecrets(extractErrorMessage(parsed) ?? `HTTP ${response.status}`, secrets);
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        const redacted = redactError(error, secrets);
        const retryable =
          !isAbort(redacted) &&
          !options.signal?.aborted &&
          (!(redacted instanceof ApiError) || RETRYABLE_STATUS.has(redacted.status));
        if (!retryable || attempt >= maxRetries) {
          throw redacted;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Deletes a service project attached to the host project. */
  deleteServiceProjectAttachment(
    params: DeleteServiceProjectAttachmentParams,
    options?: RequestOptions,
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>(EP_SERVICE_PROJECT_ATTACHMENTS_DELETE, {
      ...options,
      pathParams: { name },
      query,
    });
  }

  /** Gets a service project attached to the host project. */
  getServiceProjectAttachment(
    params: GetServiceProjectAttachmentParams,
    options?: RequestOptions,
  ): Promise<ServiceProjectAttachment> {
    const { name, ...query } = params;
    return this.request<ServiceProjectAttachment>(EP_SERVICE_PROJECT_ATTACHMENTS_GET, {
      ...options,
      pathParams: { name },
      query,
    });
  }

  /** Updates a Workload in an Application. */
  patchWorkload(params: PatchWorkloadParams, body: Workload, options?: RequestOptions): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>(EP_WORKLOADS_PATCH, {
      ...options,
      pathParams: { name },
      query,
      body,
    });
  }

  /** Lists information about the supported locations for this service. */
  listLocations(params: ListLocationsParams, options?: RequestOptions): Promise<ListLocationsResponse> {
    const { name, ...query } = params;
    return this.request<ListLocationsResponse>(EP_LOCATIONS_LIST, {
      ...options,
      pathParams: { name },
      query,
    });
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(params: ListOperationsParams, options?: RequestOptions): Promise<ListOperationsResponse> {
    const { name, ...query } = params;
    return this.request<ListOperationsResponse>(EP_OPERATIONS_LIST, {
      ...options,
      pathParams: { name },
      query,
    });
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(
    params: CancelOperationParams,
    body: CancelOperationRequest = {},
    options?: RequestOptions,
  ): Promise<Empty> {
    const { name, ...query } = params;
    return this.request<Empty>(EP_OPERATIONS_CANCEL, {
      ...options,
      pathParams: { name },
      query,
      body,
    });
  }

  /** Detaches a service project from a host project. */
  detachServiceProjectAttachment(
    params: DetachServiceProjectAttachmentParams,
    body: DetachServiceProjectAttachmentRequest = {},
    options?: RequestOptions,
  ): Promise<DetachServiceProjectAttachmentResponse> {
    const { name, ...query } = params;
    return this.request<DetachServiceProjectAttachmentResponse>(EP_DETACH_SERVICE_PROJECT_ATTACHMENT, {
      ...options,
      pathParams: { name },
      query,
      body,
    });
  }

  /** Looks up a service project attachment. */
  lookupServiceProjectAttachment(
    params: LookupServiceProjectAttachmentParams,
    options?: RequestOptions,
  ): Promise<LookupServiceProjectAttachmentResponse> {
    const { name, ...query } = params;
    return this.request<LookupServiceProjectAttachmentResponse>(EP_LOOKUP_SERVICE_PROJECT_ATTACHMENT, {
      ...options,
      pathParams: { name },
      query,
    });
  }

  /** Lists Applications in a host project and location. */
  listApplications(
    params: ListApplicationsParams,
    options?: RequestOptions,
  ): Promise<ListApplicationsResponse> {
    const { parent, ...query } = params;
    return this.request<ListApplicationsResponse>(EP_APPLICATIONS_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Creates an Application in a host project and location. */
  createApplication(
    params: CreateApplicationParams,
    body: Application,
    options?: RequestOptions,
  ): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>(EP_APPLICATIONS_CREATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Lists discovered services in a host project and location. */
  listDiscoveredServices(
    params: ListDiscoveredServicesParams,
    options?: RequestOptions,
  ): Promise<ListDiscoveredServicesResponse> {
    const { parent, ...query } = params;
    return this.request<ListDiscoveredServicesResponse>(EP_DISCOVERED_SERVICES_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Lists discovered workloads in a host project and location. */
  listDiscoveredWorkloads(
    params: ListDiscoveredWorkloadsParams,
    options?: RequestOptions,
  ): Promise<ListDiscoveredWorkloadsResponse> {
    const { parent, ...query } = params;
    return this.request<ListDiscoveredWorkloadsResponse>(EP_DISCOVERED_WORKLOADS_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Lists service projects attached to the host project. */
  listServiceProjectAttachments(
    params: ListServiceProjectAttachmentsParams,
    options?: RequestOptions,
  ): Promise<ListServiceProjectAttachmentsResponse> {
    const { parent, ...query } = params;
    return this.request<ListServiceProjectAttachmentsResponse>(EP_SERVICE_PROJECT_ATTACHMENTS_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Attaches a service project to the host project. */
  createServiceProjectAttachment(
    params: CreateServiceProjectAttachmentParams,
    body: ServiceProjectAttachment,
    options?: RequestOptions,
  ): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>(EP_SERVICE_PROJECT_ATTACHMENTS_CREATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Lists Services in an Application. */
  listServices(params: ListServicesParams, options?: RequestOptions): Promise<ListServicesResponse> {
    const { parent, ...query } = params;
    return this.request<ListServicesResponse>(EP_SERVICES_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Creates a Service in an Application. */
  createService(params: CreateServiceParams, body: Service, options?: RequestOptions): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>(EP_SERVICES_CREATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Lists Workloads in an Application. */
  listWorkloads(params: ListWorkloadsParams, options?: RequestOptions): Promise<ListWorkloadsResponse> {
    const { parent, ...query } = params;
    return this.request<ListWorkloadsResponse>(EP_WORKLOADS_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Creates a Workload in an Application. */
  createWorkload(
    params: CreateWorkloadParams,
    body: Workload,
    options?: RequestOptions,
  ): Promise<Operation> {
    const { parent, ...query } = params;
    return this.request<Operation>(EP_WORKLOADS_CREATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(params: GetIamPolicyParams, options?: RequestOptions): Promise<Policy> {
    const { resource, ...query } = params;
    return this.request<Policy>(EP_GET_IAM_POLICY, {
      ...options,
      pathParams: { resource },
      query,
    });
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(
    params: SetIamPolicyParams,
    body: SetIamPolicyRequest,
    options?: RequestOptions,
  ): Promise<Policy> {
    const { resource, ...query } = params;
    return this.request<Policy>(EP_SET_IAM_POLICY, {
      ...options,
      pathParams: { resource },
      query,
      body,
    });
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    params: TestIamPermissionsParams,
    body: TestIamPermissionsRequest,
    options?: RequestOptions,
  ): Promise<TestIamPermissionsResponse> {
    const { resource, ...query } = params;
    return this.request<TestIamPermissionsResponse>(EP_TEST_IAM_PERMISSIONS, {
      ...options,
      pathParams: { resource },
      query,
      body,
    });
  }
}

/** Create an {@link AppHubClient}. */
export function createClient(config: AppHubClientConfig = {}): AppHubClient {
  return new AppHubClient(config);
}
