/**
 * Zero-dependency TypeScript SDK for the Firebase App Distribution API (v1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  BatchAddTestersRequest,
  BatchAddTestersResponse,
  BatchDeleteReleasesRequest,
  BatchJoinGroupRequest,
  BatchLeaveGroupRequest,
  BatchRemoveTestersRequest,
  BatchRemoveTestersResponse,
  CancelOperationRequest,
  DistributeReleaseRequest,
  DistributeReleaseResponse,
  GoogleErrorBody,
  GoogleProtobufEmpty,
  Group,
  ListFeedbackReportsResponse,
  ListGroupsResponse,
  ListOperationsResponse,
  ListReleasesResponse,
  ListTestersResponse,
  Operation,
  Tester,
  WaitOperationRequest,
} from "./types";

/** Default API origin for the Firebase App Distribution service. */
export const DEFAULT_BASE_URL = "https://firebaseappdistribution.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link FirebaseAppDistributionClient}. */
export interface FirebaseAppDistributionClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth 2.0 access token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** A query parameter value accepted by {@link QueryParams}. */
export type QueryValue = string | number | boolean;

/** Google standard query parameters plus operation specific ones. */
export type QueryParams = Record<string, QueryValue | undefined>;

/** Per-call overrides. */
export interface RequestOptions {
  /** Query string parameters; `undefined` values are omitted. */
  query?: QueryParams;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller owned abort signal. */
  signal?: AbortSignal;
  /** Timeout override in milliseconds. */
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

const EP_UPLOAD_RELEASE: EndpointSpec = {
  method: "POST",
  path: "/v1/{app}/releases:upload",
  operationId: "firebaseappdistribution.media.upload",
};

const EP_BATCH_JOIN_GROUP: EndpointSpec = {
  method: "POST",
  path: "/v1/{group}:batchJoin",
  operationId: "firebaseappdistribution.projects.groups.batchJoin",
};

const EP_BATCH_LEAVE_GROUP: EndpointSpec = {
  method: "POST",
  path: "/v1/{group}:batchLeave",
  operationId: "firebaseappdistribution.projects.groups.batchLeave",
};

const EP_DELETE_GROUP: EndpointSpec = {
  method: "DELETE",
  path: "/v1/{name}",
  operationId: "firebaseappdistribution.projects.groups.delete",
};

const EP_GET_GROUP: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}",
  operationId: "firebaseappdistribution.projects.groups.get",
};

const EP_PATCH_TESTER: EndpointSpec = {
  method: "PATCH",
  path: "/v1/{name}",
  operationId: "firebaseappdistribution.projects.testers.patch",
};

const EP_LIST_OPERATIONS: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}/operations",
  operationId: "firebaseappdistribution.projects.apps.releases.operations.list",
};

const EP_CANCEL_OPERATION: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:cancel",
  operationId: "firebaseappdistribution.projects.apps.releases.operations.cancel",
};

const EP_DISTRIBUTE_RELEASE: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:distribute",
  operationId: "firebaseappdistribution.projects.apps.releases.distribute",
};

const EP_WAIT_OPERATION: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:wait",
  operationId: "firebaseappdistribution.projects.apps.releases.operations.wait",
};

const EP_LIST_FEEDBACK_REPORTS: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/feedbackReports",
  operationId: "firebaseappdistribution.projects.apps.releases.feedbackReports.list",
};

const EP_LIST_GROUPS: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/groups",
  operationId: "firebaseappdistribution.projects.groups.list",
};

const EP_CREATE_GROUP: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/groups",
  operationId: "firebaseappdistribution.projects.groups.create",
};

const EP_LIST_RELEASES: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/releases",
  operationId: "firebaseappdistribution.projects.apps.releases.list",
};

const EP_BATCH_DELETE_RELEASES: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/releases:batchDelete",
  operationId: "firebaseappdistribution.projects.apps.releases.batchDelete",
};

const EP_LIST_TESTERS: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/testers",
  operationId: "firebaseappdistribution.projects.testers.list",
};

const EP_BATCH_ADD_TESTERS: EndpointSpec = {
  method: "POST",
  path: "/v1/{project}/testers:batchAdd",
  operationId: "firebaseappdistribution.projects.testers.batchAdd",
};

const EP_BATCH_REMOVE_TESTERS: EndpointSpec = {
  method: "POST",
  path: "/v1/{project}/testers:batchRemove",
  operationId: "firebaseappdistribution.projects.testers.batchRemove",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_UPLOAD_RELEASE,
  EP_BATCH_JOIN_GROUP,
  EP_BATCH_LEAVE_GROUP,
  EP_DELETE_GROUP,
  EP_GET_GROUP,
  EP_PATCH_TESTER,
  EP_LIST_OPERATIONS,
  EP_CANCEL_OPERATION,
  EP_DISTRIBUTE_RELEASE,
  EP_WAIT_OPERATION,
  EP_LIST_FEEDBACK_REPORTS,
  EP_LIST_GROUPS,
  EP_CREATE_GROUP,
  EP_LIST_RELEASES,
  EP_BATCH_DELETE_RELEASES,
  EP_LIST_TESTERS,
  EP_BATCH_ADD_TESTERS,
  EP_BATCH_REMOVE_TESTERS,
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Encodes a Google resource name used as a path parameter.
 *
 * Resource names legitimately contain `/` separators (`projects/1/apps/a`), so
 * each segment is encoded individually while traversal segments are rejected.
 */
function encodeResourcePath(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as GoogleErrorBody).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

function parseResponseBody(ok: boolean, text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/** Client for the Firebase App Distribution API (v1). */
export class FirebaseAppDistributionClient {
  readonly baseUrl: string;
  private readonly config: FirebaseAppDistributionClientConfig;

  constructor(config: FirebaseAppDistributionClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams?: Record<string, string | number | boolean>,
    query?: QueryParams,
  ): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourcePath(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  /** Executes a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      rawBody?: BodyInit;
      pathParams?: Record<string, string | number | boolean>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);
    const hasJsonBody = options.body !== undefined;
    const payload: BodyInit | undefined = hasJsonBody ? JSON.stringify(options.body) : options.rawBody;

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) {
        headers.set("Authorization", sanitizeHeaderValue(auth));
      }
      if (hasJsonBody) {
        headers.set("Content-Type", "application/json");
      } else if (payload !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/octet-stream");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      let retryDelayMs = 0;

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseResponseBody(response.ok, text, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          retryDelayMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
        } else {
          const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
          throw new ApiError(message, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        retryDelayMs = baseDelayMs * (attempt + 1);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }

      if (retryDelayMs > 0) {
        await sleep(retryDelayMs);
      }
    }
  }

  /**
   * Uploads a binary.
   *
   * Uploading a binary can result in a new release being created, an update to
   * an existing release, or a no-op if a release with the same binary exists.
   */
  uploadRelease(app: string, body: BodyInit, options?: RequestOptions): Promise<Operation> {
    return this.request<Operation>(EP_UPLOAD_RELEASE, {
      ...options,
      rawBody: body,
      pathParams: { app },
    });
  }

  /** Batch adds members to a group, granting them access to the group's releases. */
  batchJoinGroup(
    group: string,
    body: BatchJoinGroupRequest,
    options?: RequestOptions,
  ): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>(EP_BATCH_JOIN_GROUP, {
      ...options,
      body,
      pathParams: { group },
    });
  }

  /** Batch removes members from a group, revoking their access to its releases. */
  batchLeaveGroup(
    group: string,
    body: BatchLeaveGroupRequest,
    options?: RequestOptions,
  ): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>(EP_BATCH_LEAVE_GROUP, {
      ...options,
      body,
      pathParams: { group },
    });
  }

  /** Deletes a group. */
  deleteGroup(name: string, options?: RequestOptions): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>(EP_DELETE_GROUP, { ...options, pathParams: { name } });
  }

  /** Gets a group. */
  getGroup(name: string, options?: RequestOptions): Promise<Group> {
    return this.request<Group>(EP_GET_GROUP, { ...options, pathParams: { name } });
  }

  /** Updates a tester, including group membership. */
  patchTester(name: string, body: Tester, options?: RequestOptions): Promise<Tester> {
    return this.request<Tester>(EP_PATCH_TESTER, { ...options, body, pathParams: { name } });
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(name: string, options?: RequestOptions): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(EP_LIST_OPERATIONS, { ...options, pathParams: { name } });
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options?: RequestOptions,
  ): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>(EP_CANCEL_OPERATION, { ...options, body, pathParams: { name } });
  }

  /** Distributes a release to testers and groups. */
  distributeRelease(
    name: string,
    body: DistributeReleaseRequest,
    options?: RequestOptions,
  ): Promise<DistributeReleaseResponse> {
    return this.request<DistributeReleaseResponse>(EP_DISTRIBUTE_RELEASE, {
      ...options,
      body,
      pathParams: { name },
    });
  }

  /** Waits until the specified long-running operation is done or times out. */
  waitOperation(name: string, body: WaitOperationRequest, options?: RequestOptions): Promise<Operation> {
    return this.request<Operation>(EP_WAIT_OPERATION, { ...options, body, pathParams: { name } });
  }

  /** Lists feedback reports for a release. */
  listFeedbackReports(parent: string, options?: RequestOptions): Promise<ListFeedbackReportsResponse> {
    return this.request<ListFeedbackReportsResponse>(EP_LIST_FEEDBACK_REPORTS, {
      ...options,
      pathParams: { parent },
    });
  }

  /** Lists groups of a project. */
  listGroups(parent: string, options?: RequestOptions): Promise<ListGroupsResponse> {
    return this.request<ListGroupsResponse>(EP_LIST_GROUPS, { ...options, pathParams: { parent } });
  }

  /** Creates a group. */
  createGroup(parent: string, body: Group, options?: RequestOptions): Promise<Group> {
    return this.request<Group>(EP_CREATE_GROUP, { ...options, body, pathParams: { parent } });
  }

  /** Lists releases of an app. */
  listReleases(parent: string, options?: RequestOptions): Promise<ListReleasesResponse> {
    return this.request<ListReleasesResponse>(EP_LIST_RELEASES, { ...options, pathParams: { parent } });
  }

  /** Deletes up to 100 releases in a single request. */
  batchDeleteReleases(
    parent: string,
    body: BatchDeleteReleasesRequest,
    options?: RequestOptions,
  ): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>(EP_BATCH_DELETE_RELEASES, {
      ...options,
      body,
      pathParams: { parent },
    });
  }

  /** Lists testers and their resource ids. */
  listTesters(parent: string, options?: RequestOptions): Promise<ListTestersResponse> {
    return this.request<ListTestersResponse>(EP_LIST_TESTERS, { ...options, pathParams: { parent } });
  }

  /** Batch adds testers, creating them when they do not exist yet. */
  batchAddTesters(
    project: string,
    body: BatchAddTestersRequest,
    options?: RequestOptions,
  ): Promise<BatchAddTestersResponse> {
    return this.request<BatchAddTestersResponse>(EP_BATCH_ADD_TESTERS, {
      ...options,
      body,
      pathParams: { project },
    });
  }

  /** Batch removes testers for the specified emails. */
  batchRemoveTesters(
    project: string,
    body: BatchRemoveTestersRequest,
    options?: RequestOptions,
  ): Promise<BatchRemoveTestersResponse> {
    return this.request<BatchRemoveTestersResponse>(EP_BATCH_REMOVE_TESTERS, {
      ...options,
      body,
      pathParams: { project },
    });
  }
}

/** Creates a {@link FirebaseAppDistributionClient}. */
export function createClient(config: FirebaseAppDistributionClientConfig = {}): FirebaseAppDistributionClient {
  return new FirebaseAppDistributionClient(config);
}
