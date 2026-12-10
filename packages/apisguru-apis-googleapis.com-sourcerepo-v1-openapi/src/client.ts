/**
 * Zero-dependency TypeScript SDK for the Cloud Source Repositories API
 * (`apisguru-apis-googleapis.com-sourcerepo-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "sourcerepo.projects.repos.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "sourcerepo.projects.repos.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "sourcerepo.projects.repos.patch" },
  { method: "GET", path: "/v1/{name}/config", operationId: "sourcerepo.projects.getConfig" },
  { method: "PATCH", path: "/v1/{name}/config", operationId: "sourcerepo.projects.updateConfig" },
  { method: "GET", path: "/v1/{name}/repos", operationId: "sourcerepo.projects.repos.list" },
  { method: "POST", path: "/v1/{name}:sync", operationId: "sourcerepo.projects.repos.sync" },
  { method: "POST", path: "/v1/{parent}/repos", operationId: "sourcerepo.projects.repos.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "sourcerepo.projects.repos.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "sourcerepo.projects.repos.setIamPolicy" },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "sourcerepo.projects.repos.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google API "system parameters" shared by every operation. */
export interface GlobalParams {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
  /** Google API system parameters appended to the query string. */
  globals?: GlobalParams;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as a `Bearer` authorization header. */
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

/** Configuration to mirror a repository from another hosting service. */
export interface MirrorConfig {
  deployKeyId?: string;
  url?: string;
  webhookId?: string;
}

/** Configuration to publish a Cloud Pub/Sub message. */
export interface PubsubConfig {
  messageFormat?: "MESSAGE_FORMAT_UNSPECIFIED" | "PROTOBUF" | "JSON";
  serviceAccountEmail?: string;
  topic?: string;
}

/** A Git repository storing versioned source content. */
export interface Repo {
  mirrorConfig?: MirrorConfig;
  name?: string;
  pubsubConfigs?: Record<string, PubsubConfig>;
  size?: string;
  url?: string;
}

/** Response for ListRepos. */
export interface ListReposResponse {
  nextPageToken?: string;
  repos?: Repo[];
}

/** Cloud Source Repositories configuration of a project. */
export interface ProjectConfig {
  enablePrivateKeyCheck?: boolean;
  name?: string;
  pubsubConfigs?: Record<string, PubsubConfig>;
}

/** Represents a textual expression in the Common Expression Language syntax. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  exemptedMembers?: string[];
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  auditLogConfigs?: AuditLogConfig[];
  service?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  auditConfigs?: AuditConfig[];
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** The logical error model used by Google APIs. */
export interface Status {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** A long-running operation returned by a network API call. */
export interface Operation {
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** A generic empty message. */
export interface EmptyResponse {
  readonly [key: string]: never;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request for UpdateProjectConfig. */
export interface UpdateProjectConfigRequest {
  projectConfig?: ProjectConfig;
  updateMask?: string;
}

/** Request for UpdateRepo. */
export interface UpdateRepoRequest {
  repo?: Repo;
  updateMask?: string;
}

/** Request for SyncRepo. */
export interface SyncRepoRequest {
  readonly [key: string]: never;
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

const DEFAULT_BASE_URL = "https://sourcerepo.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encodes a Google resource name while keeping its `/` separators intact. */
function encodePathValue(value: string): string {
  if (value.includes("\\") || /%2e|%2f/i.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

function toQuery(globals: GlobalParams = {}, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(globals)) {
    query[key] = value;
  }
  for (const [key, value] of Object.entries(extra)) {
    query[key] = value;
  }
  return query;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Cloud Source Repositories API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const repo = await client.getRepo("projects/my-project/repos/my-repo");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = fillPath(pathTemplate, pathParams);
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` - deletes a repo. */
  deleteRepo(name: string, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/v1/{name}", { name }, toQuery(options.globals), undefined, options);
  }

  /** `GET /v1/{name}` - returns information about a repo. */
  getRepo(name: string, options: RequestOptions = {}): Promise<Repo> {
    return this.request<Repo>("GET", "/v1/{name}", { name }, toQuery(options.globals), undefined, options);
  }

  /** `PATCH /v1/{name}` - updates information about a repo. */
  patchRepo(name: string, body: UpdateRepoRequest = {}, options: RequestOptions = {}): Promise<Repo> {
    return this.request<Repo>("PATCH", "/v1/{name}", { name }, toQuery(options.globals), body, options);
  }

  /** `GET /v1/{name}/config` - returns the project's repository configuration. */
  getProjectConfig(name: string, options: RequestOptions = {}): Promise<ProjectConfig> {
    return this.request<ProjectConfig>("GET", "/v1/{name}/config", { name }, toQuery(options.globals), undefined, options);
  }

  /** `PATCH /v1/{name}/config` - updates the project's repository configuration. */
  updateProjectConfig(
    name: string,
    body: UpdateProjectConfigRequest = {},
    options: RequestOptions = {}
  ): Promise<ProjectConfig> {
    return this.request<ProjectConfig>(
      "PATCH",
      "/v1/{name}/config",
      { name },
      toQuery(options.globals),
      body,
      options
    );
  }

  /** `GET /v1/{name}/repos` - lists all repos belonging to a project. */
  listRepos(
    name: string,
    query: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListReposResponse> {
    return this.request<ListReposResponse>(
      "GET",
      "/v1/{name}/repos",
      { name },
      toQuery(options.globals, { pageSize: query.pageSize, pageToken: query.pageToken }),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:sync` - synchronizes a connected repo. */
  syncRepo(name: string, body: SyncRepoRequest = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:sync", { name }, toQuery(options.globals), body, options);
  }

  /** `POST /v1/{parent}/repos` - creates a repo in the given project. */
  createRepo(parent: string, body: Repo = {}, options: RequestOptions = {}): Promise<Repo> {
    return this.request<Repo>("POST", "/v1/{parent}/repos", { parent }, toQuery(options.globals), body, options);
  }

  /** `GET /v1/{resource}:getIamPolicy` - gets the IAM policy for a resource. */
  getIamPolicy(
    resource: string,
    query: { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      "/v1/{resource}:getIamPolicy",
      { resource },
      toQuery(options.globals, { "options.requestedPolicyVersion": query.requestedPolicyVersion }),
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` - sets the IAM policy on a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      toQuery(options.globals),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` - returns the caller's permissions. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      toQuery(options.globals),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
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

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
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
