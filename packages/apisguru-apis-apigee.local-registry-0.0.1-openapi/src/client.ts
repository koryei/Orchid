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

const ROOT = "/v1/projects/{project}/locations/{location}";
const APIS = `${ROOT}/apis`;
const API = `${APIS}/{api}`;
const DEPLOYMENTS = `${API}/deployments`;
const DEPLOYMENT = `${DEPLOYMENTS}/{deployment}`;
const VERSIONS = `${API}/versions`;
const VERSION = `${VERSIONS}/{version}`;
const SPECS = `${VERSION}/specs`;
const SPEC = `${SPECS}/{spec}`;
const ARTIFACTS = `${ROOT}/artifacts`;
const ARTIFACT = `${ARTIFACTS}/{artifact}`;

const NONE: readonly string[] = [];
const FORCE: readonly string[] = ["force"];
const PAGE: readonly string[] = ["pageSize", "pageToken", "filter"];
const PAGES: readonly string[] = ["pageSize", "pageToken"];
const UPDATE: readonly string[] = ["updateMask", "allowMissing"];

/**
 * Compact route table shared by {@link SDK_ENDPOINTS} and the client methods.
 *
 * Tuple shape: `[operationId suffix, HTTP method, path template, query keys,
 * index of the query-params argument, index of the body argument]`.
 */
const ROUTES: readonly (readonly [string, string, string, readonly string[], number, number])[] = [
  ["ListApis", "GET", APIS, PAGE, 1, -1],
  ["CreateApi", "POST", APIS, ["apiId"], 2, 1],
  ["DeleteApi", "DELETE", API, FORCE, 1, -1],
  ["GetApi", "GET", API, NONE, -1, -1],
  ["UpdateApi", "PATCH", API, UPDATE, 2, 1],
  ["ListApiDeployments", "GET", DEPLOYMENTS, PAGE, 1, -1],
  ["CreateApiDeployment", "POST", DEPLOYMENTS, ["apiDeploymentId"], 2, 1],
  ["DeleteApiDeployment", "DELETE", DEPLOYMENT, FORCE, 1, -1],
  ["GetApiDeployment", "GET", DEPLOYMENT, NONE, -1, -1],
  ["UpdateApiDeployment", "PATCH", DEPLOYMENT, UPDATE, 2, 1],
  ["DeleteApiDeploymentRevision", "DELETE", `${DEPLOYMENT}:deleteRevision`, NONE, -1, -1],
  ["ListApiDeploymentRevisions", "GET", `${DEPLOYMENT}:listRevisions`, PAGES, 1, -1],
  ["RollbackApiDeployment", "POST", `${DEPLOYMENT}:rollback`, NONE, -1, 1],
  ["TagApiDeploymentRevision", "POST", `${DEPLOYMENT}:tagRevision`, NONE, -1, 1],
  ["ListApiVersions", "GET", VERSIONS, PAGE, 1, -1],
  ["CreateApiVersion", "POST", VERSIONS, ["apiVersionId"], 2, 1],
  ["DeleteApiVersion", "DELETE", VERSION, FORCE, 1, -1],
  ["GetApiVersion", "GET", VERSION, NONE, -1, -1],
  ["UpdateApiVersion", "PATCH", VERSION, UPDATE, 2, 1],
  ["ListApiSpecs", "GET", SPECS, PAGE, 1, -1],
  ["CreateApiSpec", "POST", SPECS, ["apiSpecId"], 2, 1],
  ["DeleteApiSpec", "DELETE", SPEC, FORCE, 1, -1],
  ["GetApiSpec", "GET", SPEC, NONE, -1, -1],
  ["UpdateApiSpec", "PATCH", SPEC, UPDATE, 2, 1],
  ["DeleteApiSpecRevision", "DELETE", `${SPEC}:deleteRevision`, NONE, -1, -1],
  ["GetApiSpecContents", "GET", `${SPEC}:getContents`, NONE, -1, -1],
  ["ListApiSpecRevisions", "GET", `${SPEC}:listRevisions`, PAGES, 1, -1],
  ["RollbackApiSpec", "POST", `${SPEC}:rollback`, NONE, -1, 1],
  ["TagApiSpecRevision", "POST", `${SPEC}:tagRevision`, NONE, -1, 1],
  ["ListArtifacts", "GET", ARTIFACTS, PAGE, 1, -1],
  ["CreateArtifact", "POST", ARTIFACTS, ["artifactId"], 2, 1],
  ["DeleteArtifact", "DELETE", ARTIFACT, NONE, -1, -1],
  ["GetArtifact", "GET", ARTIFACT, NONE, -1, -1],
  ["ReplaceArtifact", "PUT", ARTIFACT, NONE, -1, 1],
  ["GetArtifactContents", "GET", `${ARTIFACT}:getContents`, NONE, -1, -1],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operation, method, path]) => ({
  method,
  path,
  operationId: `Registry_${operation}`,
}));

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

/**
 * Typed surface of {@link OrchidClient}: one method per OpenAPI operation.
 * The methods are installed from the route table at class definition time.
 */
export interface OrchidClient {
  listApis(ref: LocationRef, params?: ListParams, options?: RequestOptions): Promise<ListApisResponse>;
  createApi(
    ref: LocationRef,
    body: Api,
    params?: { apiId?: string },
    options?: RequestOptions
  ): Promise<Api>;
  deleteApi(ref: ApiRef, params?: { force?: boolean }, options?: RequestOptions): Promise<unknown>;
  getApi(ref: ApiRef, options?: RequestOptions): Promise<Api>;
  updateApi(
    ref: ApiRef,
    body: Api,
    params?: { updateMask?: string; allowMissing?: boolean },
    options?: RequestOptions
  ): Promise<Api>;
  listApiDeployments(
    ref: ApiRef,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListApiDeploymentsResponse>;
  createApiDeployment(
    ref: ApiRef,
    body: ApiDeployment,
    params?: { apiDeploymentId?: string },
    options?: RequestOptions
  ): Promise<ApiDeployment>;
  deleteApiDeployment(
    ref: ApiDeploymentRef,
    params?: { force?: boolean },
    options?: RequestOptions
  ): Promise<unknown>;
  getApiDeployment(ref: ApiDeploymentRef, options?: RequestOptions): Promise<ApiDeployment>;
  updateApiDeployment(
    ref: ApiDeploymentRef,
    body: ApiDeployment,
    params?: { updateMask?: string; allowMissing?: boolean },
    options?: RequestOptions
  ): Promise<ApiDeployment>;
  deleteApiDeploymentRevision(ref: ApiDeploymentRef, options?: RequestOptions): Promise<ApiDeployment>;
  listApiDeploymentRevisions(
    ref: ApiDeploymentRef,
    params?: { pageSize?: number; pageToken?: string },
    options?: RequestOptions
  ): Promise<ListApiDeploymentRevisionsResponse>;
  rollbackApiDeployment(
    ref: ApiDeploymentRef,
    body: RollbackApiDeploymentRequest,
    options?: RequestOptions
  ): Promise<ApiDeployment>;
  tagApiDeploymentRevision(
    ref: ApiDeploymentRef,
    body: TagApiDeploymentRevisionRequest,
    options?: RequestOptions
  ): Promise<ApiDeployment>;
  listApiVersions(ref: ApiRef, params?: ListParams, options?: RequestOptions): Promise<ListApiVersionsResponse>;
  createApiVersion(
    ref: ApiRef,
    body: ApiVersion,
    params?: { apiVersionId?: string },
    options?: RequestOptions
  ): Promise<ApiVersion>;
  deleteApiVersion(
    ref: ApiVersionRef,
    params?: { force?: boolean },
    options?: RequestOptions
  ): Promise<unknown>;
  getApiVersion(ref: ApiVersionRef, options?: RequestOptions): Promise<ApiVersion>;
  updateApiVersion(
    ref: ApiVersionRef,
    body: ApiVersion,
    params?: { updateMask?: string; allowMissing?: boolean },
    options?: RequestOptions
  ): Promise<ApiVersion>;
  listApiSpecs(ref: ApiVersionRef, params?: ListParams, options?: RequestOptions): Promise<ListApiSpecsResponse>;
  createApiSpec(
    ref: ApiVersionRef,
    body: ApiSpec,
    params?: { apiSpecId?: string },
    options?: RequestOptions
  ): Promise<ApiSpec>;
  deleteApiSpec(ref: ApiSpecRef, params?: { force?: boolean }, options?: RequestOptions): Promise<unknown>;
  getApiSpec(ref: ApiSpecRef, options?: RequestOptions): Promise<ApiSpec>;
  updateApiSpec(
    ref: ApiSpecRef,
    body: ApiSpec,
    params?: { updateMask?: string; allowMissing?: boolean },
    options?: RequestOptions
  ): Promise<ApiSpec>;
  deleteApiSpecRevision(ref: ApiSpecRef, options?: RequestOptions): Promise<ApiSpec>;
  getApiSpecContents(ref: ApiSpecRef, options?: RequestOptions): Promise<unknown>;
  listApiSpecRevisions(
    ref: ApiSpecRef,
    params?: { pageSize?: number; pageToken?: string },
    options?: RequestOptions
  ): Promise<ListApiSpecRevisionsResponse>;
  rollbackApiSpec(ref: ApiSpecRef, body: RollbackApiSpecRequest, options?: RequestOptions): Promise<ApiSpec>;
  tagApiSpecRevision(ref: ApiSpecRef, body: TagApiSpecRevisionRequest, options?: RequestOptions): Promise<ApiSpec>;
  listArtifacts(ref: LocationRef, params?: ListParams, options?: RequestOptions): Promise<ListArtifactsResponse>;
  createArtifact(
    ref: LocationRef,
    body: Artifact,
    params?: { artifactId?: string },
    options?: RequestOptions
  ): Promise<Artifact>;
  deleteArtifact(ref: ArtifactRef, options?: RequestOptions): Promise<unknown>;
  getArtifact(ref: ArtifactRef, options?: RequestOptions): Promise<Artifact>;
  replaceArtifact(ref: ArtifactRef, body: Artifact, options?: RequestOptions): Promise<Artifact>;
  getArtifactContents(ref: ArtifactRef, options?: RequestOptions): Promise<unknown>;
}

const DEFAULT_BASE_URL = "https://apigeeregistry.googleapis.com";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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
    return value === undefined ? match : encodeURIComponent(String(value));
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

/**
 * Typed client for the Apigee Registry API v1.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.listApis({ project: "demo", location: "global" });
 */
export class OrchidClient {
  static {
    for (const [operation, method, path, query, paramIdx, bodyIdx] of ROUTES) {
      Object.defineProperty(OrchidClient.prototype, operation.charAt(0).toLowerCase() + operation.slice(1), {
        value(this: OrchidClient, ...args: unknown[]): Promise<unknown> {
          const params = (paramIdx < 0 ? undefined : args[paramIdx]) as Record<string, QueryValue> | undefined;
          const search: Record<string, QueryValue> = {};
          if (params) {
            for (const key of query) {
              search[key] = params[key];
            }
          }
          return this.send({
            method,
            path,
            pathParams: args[0] as Record<string, string>,
            query: search,
            body: bodyIdx < 0 ? undefined : args[bodyIdx],
            options: args[Math.max(1, Math.max(paramIdx, bodyIdx) + 1)] as RequestOptions | undefined,
          });
        },
      });
    }
  }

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
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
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

  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);
    const retries = this.maxRetries;
    const signal = cfg.options?.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertSafeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (cfg.body !== undefined) {
          payload = typeof cfg.body === "string" ? cfg.body : JSON.stringify(cfg.body);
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
        if (RETRYABLE_STATUS.includes(response.status) && attempt < retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= retries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
