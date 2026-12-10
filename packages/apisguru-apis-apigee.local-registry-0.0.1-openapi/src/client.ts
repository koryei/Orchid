/**
 * Zero-dependency TypeScript SDK for the Apigee Registry API v1
 * (`apisguru-apis-apigee.local-registry-0.0.1-openapi`).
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
  { method: "GET", path: "/v1/projects/{project}/locations/{location}/apis", operationId: "Registry_ListApis" },
  { method: "POST", path: "/v1/projects/{project}/locations/{location}/apis", operationId: "Registry_CreateApi" },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}",
    operationId: "Registry_DeleteApi",
  },
  { method: "GET", path: "/v1/projects/{project}/locations/{location}/apis/{api}", operationId: "Registry_GetApi" },
  {
    method: "PATCH",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}",
    operationId: "Registry_UpdateApi",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments",
    operationId: "Registry_ListApiDeployments",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments",
    operationId: "Registry_CreateApiDeployment",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}",
    operationId: "Registry_DeleteApiDeployment",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}",
    operationId: "Registry_GetApiDeployment",
  },
  {
    method: "PATCH",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}",
    operationId: "Registry_UpdateApiDeployment",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:deleteRevision",
    operationId: "Registry_DeleteApiDeploymentRevision",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:listRevisions",
    operationId: "Registry_ListApiDeploymentRevisions",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:rollback",
    operationId: "Registry_RollbackApiDeployment",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:tagRevision",
    operationId: "Registry_TagApiDeploymentRevision",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions",
    operationId: "Registry_ListApiVersions",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions",
    operationId: "Registry_CreateApiVersion",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}",
    operationId: "Registry_DeleteApiVersion",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}",
    operationId: "Registry_GetApiVersion",
  },
  {
    method: "PATCH",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}",
    operationId: "Registry_UpdateApiVersion",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs",
    operationId: "Registry_ListApiSpecs",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs",
    operationId: "Registry_CreateApiSpec",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}",
    operationId: "Registry_DeleteApiSpec",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}",
    operationId: "Registry_GetApiSpec",
  },
  {
    method: "PATCH",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}",
    operationId: "Registry_UpdateApiSpec",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:deleteRevision",
    operationId: "Registry_DeleteApiSpecRevision",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:getContents",
    operationId: "Registry_GetApiSpecContents",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:listRevisions",
    operationId: "Registry_ListApiSpecRevisions",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:rollback",
    operationId: "Registry_RollbackApiSpec",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:tagRevision",
    operationId: "Registry_TagApiSpecRevision",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/artifacts",
    operationId: "Registry_ListArtifacts",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/locations/{location}/artifacts",
    operationId: "Registry_CreateArtifact",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}",
    operationId: "Registry_DeleteArtifact",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}",
    operationId: "Registry_GetArtifact",
  },
  {
    method: "PUT",
    path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}",
    operationId: "Registry_ReplaceArtifact",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}:getContents",
    operationId: "Registry_GetArtifactContents",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** String map used by labels and annotations. */
export type StringMap = Record<string, string>;

/** An Api is a top-level description of an API. */
export interface Api {
  name?: string;
  displayName?: string;
  description?: string;
  availability?: string;
  recommendedVersion?: string;
  recommendedDeployment?: string;
  labels?: StringMap;
  annotations?: StringMap;
  createTime?: string;
  updateTime?: string;
}

/** An ApiVersion describes a particular version of an API. */
export interface ApiVersion {
  name?: string;
  displayName?: string;
  description?: string;
  state?: string;
  labels?: StringMap;
  annotations?: StringMap;
  createTime?: string;
  updateTime?: string;
}

/** An ApiSpec describes a version of an API in a structured way. */
export interface ApiSpec {
  name?: string;
  filename?: string;
  description?: string;
  revisionId?: string;
  createTime?: string;
  revisionCreateTime?: string;
  revisionUpdateTime?: string;
  mimeType?: string;
  sizeBytes?: number;
  hash?: string;
  sourceUri?: string;
  contents?: string;
  labels?: StringMap;
  annotations?: StringMap;
}

/** An ApiDeployment describes a service running at a particular address. */
export interface ApiDeployment {
  name?: string;
  displayName?: string;
  description?: string;
  revisionId?: string;
  createTime?: string;
  revisionCreateTime?: string;
  revisionUpdateTime?: string;
  apiSpecRevision?: string;
  endpointUri?: string;
  externalChannelUri?: string;
  intendedAudience?: string;
  accessGuidance?: string;
  labels?: StringMap;
  annotations?: StringMap;
}

/** Artifacts of resources, stored separately from their parent. */
export interface Artifact {
  name?: string;
  mimeType?: string;
  sizeBytes?: number;
  hash?: string;
  createTime?: string;
  updateTime?: string;
  contents?: string;
}

/** Contains an arbitrary serialized message along with a `@type`. */
export interface GoogleProtobufAny {
  "@type"?: string;
  readonly [key: string]: unknown;
}

/** Error model returned on non-2xx responses. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly GoogleProtobufAny[];
}

/** Response message for ListApis. */
export interface ListApisResponse {
  apis?: readonly Api[];
  nextPageToken?: string;
}

/** Response message for ListApiVersions. */
export interface ListApiVersionsResponse {
  apiVersions?: readonly ApiVersion[];
  nextPageToken?: string;
}

/** Response message for ListApiSpecs. */
export interface ListApiSpecsResponse {
  apiSpecs?: readonly ApiSpec[];
  nextPageToken?: string;
}

/** Response message for ListApiDeployments. */
export interface ListApiDeploymentsResponse {
  apiDeployments?: readonly ApiDeployment[];
  nextPageToken?: string;
}

/** Response message for ListArtifacts. */
export interface ListArtifactsResponse {
  artifacts?: readonly Artifact[];
  nextPageToken?: string;
}

/** Response message for ListApiDeploymentRevisions. */
export interface ListApiDeploymentRevisionsResponse {
  apiDeployments?: readonly ApiDeployment[];
  nextPageToken?: string;
}

/** Response message for ListApiSpecRevisions. */
export interface ListApiSpecRevisionsResponse {
  apiSpecs?: readonly ApiSpec[];
  nextPageToken?: string;
}

/** Request message for RollbackApiDeployment. */
export interface RollbackApiDeploymentRequest {
  name: string;
  revisionId: string;
}

/** Request message for RollbackApiSpec. */
export interface RollbackApiSpecRequest {
  name: string;
  revisionId: string;
}

/** Request message for TagApiDeploymentRevision. */
export interface TagApiDeploymentRevisionRequest {
  name: string;
  tag: string;
}

/** Request message for TagApiSpecRevision. */
export interface TagApiSpecRevisionRequest {
  name: string;
  tag: string;
}

/** Paging and filtering parameters shared by list operations. */
export interface ListParams {
  pageSize?: number;
  pageToken?: string;
  filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the public Apigee Registry root. */
  baseUrl?: string;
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
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as the `X-Goog-Api-Key` header. */
  apiKey?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters naming a parent resource. */
export interface LocationRef {
  project: string;
  location: string;
}

/** Path parameters naming an API. */
export interface ApiRef extends LocationRef {
  api: string;
}

/** Path parameters naming an API version. */
export interface ApiVersionRef extends ApiRef {
  version: string;
}

/** Path parameters naming an API spec. */
export interface ApiSpecRef extends ApiVersionRef {
  spec: string;
}

/** Path parameters naming an API deployment. */
export interface ApiDeploymentRef extends ApiRef {
  deployment: string;
}

/** Path parameters naming an artifact. */
export interface ArtifactRef extends LocationRef {
  artifact: string;
}

/** Internal request description shared by every SDK method. */
interface RequestConfig {
  method: string;
  path: string;
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  options?: RequestOptions;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://apigeeregistry.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function assertSafeHeaderValue(value: string): string {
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

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      return match;
    }
    return encodeURIComponent(String(value));
  });
}

function parseText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function serializeBody(body: unknown): string {
  return typeof body === "string" ? body : JSON.stringify(body);
}

/**
 * Typed client for the Apigee Registry API v1.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.listApis({ project: "demo", location: "global" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.token !== undefined) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    if (options.apiKey !== undefined) {
      headers["X-Goog-Api-Key"] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string | number>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const resolved = fillPath(path, pathParams);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
      throw new Error("URL origin or base path mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // ------------------------------------------------------------------ APIs

  /** `GET /v1/projects/{project}/locations/{location}/apis` */
  async listApis(ref: LocationRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListApisResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, filter: params.filter },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis` */
  async createApi(
    ref: LocationRef,
    body: Api,
    params: { apiId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Api> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis",
      pathParams: { ...ref },
      query: { apiId: params.apiId },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/apis/{api}` */
  async deleteApi(ref: ApiRef, params: { force?: boolean } = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}",
      pathParams: { ...ref },
      query: { force: params.force },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}` */
  async getApi(ref: ApiRef, options: RequestOptions = {}): Promise<Api> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}",
      pathParams: { ...ref },
      options,
    });
  }

  /** `PATCH /v1/projects/{project}/locations/{location}/apis/{api}` */
  async updateApi(
    ref: ApiRef,
    body: Api,
    params: { updateMask?: string; allowMissing?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Api> {
    return this.send({
      method: "PATCH",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}",
      pathParams: { ...ref },
      query: { updateMask: params.updateMask, allowMissing: params.allowMissing },
      body,
      options,
    });
  }

  // ------------------------------------------------------------ deployments

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments` */
  async listApiDeployments(
    ref: ApiRef,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListApiDeploymentsResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, filter: params.filter },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments` */
  async createApiDeployment(
    ref: ApiRef,
    body: ApiDeployment,
    params: { apiDeploymentId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiDeployment> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments",
      pathParams: { ...ref },
      query: { apiDeploymentId: params.apiDeploymentId },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}` */
  async deleteApiDeployment(
    ref: ApiDeploymentRef,
    params: { force?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}",
      pathParams: { ...ref },
      query: { force: params.force },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}` */
  async getApiDeployment(ref: ApiDeploymentRef, options: RequestOptions = {}): Promise<ApiDeployment> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}",
      pathParams: { ...ref },
      options,
    });
  }

  /** `PATCH /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}` */
  async updateApiDeployment(
    ref: ApiDeploymentRef,
    body: ApiDeployment,
    params: { updateMask?: string; allowMissing?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ApiDeployment> {
    return this.send({
      method: "PATCH",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}",
      pathParams: { ...ref },
      query: { updateMask: params.updateMask, allowMissing: params.allowMissing },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:deleteRevision` */
  async deleteApiDeploymentRevision(ref: ApiDeploymentRef, options: RequestOptions = {}): Promise<ApiDeployment> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:deleteRevision",
      pathParams: { ...ref },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:listRevisions` */
  async listApiDeploymentRevisions(
    ref: ApiDeploymentRef,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListApiDeploymentRevisionsResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:listRevisions",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:rollback` */
  async rollbackApiDeployment(
    ref: ApiDeploymentRef,
    body: RollbackApiDeploymentRequest,
    options: RequestOptions = {}
  ): Promise<ApiDeployment> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:rollback",
      pathParams: { ...ref },
      body,
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:tagRevision` */
  async tagApiDeploymentRevision(
    ref: ApiDeploymentRef,
    body: TagApiDeploymentRevisionRequest,
    options: RequestOptions = {}
  ): Promise<ApiDeployment> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/deployments/{deployment}:tagRevision",
      pathParams: { ...ref },
      body,
      options,
    });
  }

  // --------------------------------------------------------------- versions

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions` */
  async listApiVersions(
    ref: ApiRef,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListApiVersionsResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, filter: params.filter },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/versions` */
  async createApiVersion(
    ref: ApiRef,
    body: ApiVersion,
    params: { apiVersionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiVersion> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions",
      pathParams: { ...ref },
      query: { apiVersionId: params.apiVersionId },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}` */
  async deleteApiVersion(
    ref: ApiVersionRef,
    params: { force?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}",
      pathParams: { ...ref },
      query: { force: params.force },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}` */
  async getApiVersion(ref: ApiVersionRef, options: RequestOptions = {}): Promise<ApiVersion> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}",
      pathParams: { ...ref },
      options,
    });
  }

  /** `PATCH /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}` */
  async updateApiVersion(
    ref: ApiVersionRef,
    body: ApiVersion,
    params: { updateMask?: string; allowMissing?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ApiVersion> {
    return this.send({
      method: "PATCH",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}",
      pathParams: { ...ref },
      query: { updateMask: params.updateMask, allowMissing: params.allowMissing },
      body,
      options,
    });
  }

  // ------------------------------------------------------------------ specs

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs` */
  async listApiSpecs(
    ref: ApiVersionRef,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListApiSpecsResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, filter: params.filter },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs` */
  async createApiSpec(
    ref: ApiVersionRef,
    body: ApiSpec,
    params: { apiSpecId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiSpec> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs",
      pathParams: { ...ref },
      query: { apiSpecId: params.apiSpecId },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}` */
  async deleteApiSpec(
    ref: ApiSpecRef,
    params: { force?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}",
      pathParams: { ...ref },
      query: { force: params.force },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}` */
  async getApiSpec(ref: ApiSpecRef, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}",
      pathParams: { ...ref },
      options,
    });
  }

  /** `PATCH /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}` */
  async updateApiSpec(
    ref: ApiSpecRef,
    body: ApiSpec,
    params: { updateMask?: string; allowMissing?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ApiSpec> {
    return this.send({
      method: "PATCH",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}",
      pathParams: { ...ref },
      query: { updateMask: params.updateMask, allowMissing: params.allowMissing },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:deleteRevision` */
  async deleteApiSpecRevision(ref: ApiSpecRef, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:deleteRevision",
      pathParams: { ...ref },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:getContents` */
  async getApiSpecContents(ref: ApiSpecRef, options: RequestOptions = {}): Promise<unknown> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:getContents",
      pathParams: { ...ref },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:listRevisions` */
  async listApiSpecRevisions(
    ref: ApiSpecRef,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListApiSpecRevisionsResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:listRevisions",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:rollback` */
  async rollbackApiSpec(
    ref: ApiSpecRef,
    body: RollbackApiSpecRequest,
    options: RequestOptions = {}
  ): Promise<ApiSpec> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:rollback",
      pathParams: { ...ref },
      body,
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:tagRevision` */
  async tagApiSpecRevision(
    ref: ApiSpecRef,
    body: TagApiSpecRevisionRequest,
    options: RequestOptions = {}
  ): Promise<ApiSpec> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/apis/{api}/versions/{version}/specs/{spec}:tagRevision",
      pathParams: { ...ref },
      body,
      options,
    });
  }

  // -------------------------------------------------------------- artifacts

  /** `GET /v1/projects/{project}/locations/{location}/artifacts` */
  async listArtifacts(
    ref: LocationRef,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListArtifactsResponse> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/artifacts",
      pathParams: { ...ref },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, filter: params.filter },
      options,
    });
  }

  /** `POST /v1/projects/{project}/locations/{location}/artifacts` */
  async createArtifact(
    ref: LocationRef,
    body: Artifact,
    params: { artifactId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.send({
      method: "POST",
      path: "/v1/projects/{project}/locations/{location}/artifacts",
      pathParams: { ...ref },
      query: { artifactId: params.artifactId },
      body,
      options,
    });
  }

  /** `DELETE /v1/projects/{project}/locations/{location}/artifacts/{artifact}` */
  async deleteArtifact(ref: ArtifactRef, options: RequestOptions = {}): Promise<unknown> {
    return this.send({
      method: "DELETE",
      path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}",
      pathParams: { ...ref },
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/artifacts/{artifact}` */
  async getArtifact(ref: ArtifactRef, options: RequestOptions = {}): Promise<Artifact> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}",
      pathParams: { ...ref },
      options,
    });
  }

  /** `PUT /v1/projects/{project}/locations/{location}/artifacts/{artifact}` */
  async replaceArtifact(ref: ArtifactRef, body: Artifact, options: RequestOptions = {}): Promise<Artifact> {
    return this.send({
      method: "PUT",
      path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}",
      pathParams: { ...ref },
      body,
      options,
    });
  }

  /** `GET /v1/projects/{project}/locations/{location}/artifacts/{artifact}:getContents` */
  async getArtifactContents(ref: ArtifactRef, options: RequestOptions = {}): Promise<unknown> {
    return this.send({
      method: "GET",
      path: "/v1/projects/{project}/locations/{location}/artifacts/{artifact}:getContents",
      pathParams: { ...ref },
      options,
    });
  }

  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      cfg.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertSafeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(cfg.headers ?? {})) {
          if (value !== "") {
            headers.set(key, assertSafeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (cfg.body !== undefined) {
          payload = serializeBody(cfg.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: cfg.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseText(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        cfg.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${cfg.method} ${cfg.path}`);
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
