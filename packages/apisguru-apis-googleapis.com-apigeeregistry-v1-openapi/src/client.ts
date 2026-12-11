/**
 * Zero-dependency TypeScript SDK for the Apigee Registry API v1
 * (`apisguru-apis-googleapis.com-apigeeregistry-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every path parameter, header and body is validated by `./security` before
 * it can reach the network, and every transient failure is retried by the
 * policy helpers in `./resilience`.
 */
import { assertSafeHeaders, createTokenSource, encodeResourceName, redactSecrets, sanitizeJson } from "./security";
import type { TokenSource } from "./security";
import { AbortedError, backoffDelay, isRetryableStatus, parseRetryAfter, sleepAbortable } from "./resilience";

export { encodeResourceName } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "apigeeregistry.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "apigeeregistry.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "apigeeregistry.projects.locations.apis.versions.specs.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "apigeeregistry.projects.locations.artifacts.replaceArtifact" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "apigeeregistry.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "apigeeregistry.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "apigeeregistry.projects.locations.operations.cancel" },
  { method: "DELETE", path: "/v1/{name}:deleteRevision", operationId: "apigeeregistry.projects.locations.apis.versions.specs.deleteRevision" },
  { method: "GET", path: "/v1/{name}:getContents", operationId: "apigeeregistry.projects.locations.artifacts.getContents" },
  { method: "GET", path: "/v1/{name}:listRevisions", operationId: "apigeeregistry.projects.locations.apis.versions.specs.listRevisions" },
  { method: "POST", path: "/v1/{name}:rollback", operationId: "apigeeregistry.projects.locations.apis.versions.specs.rollback" },
  { method: "POST", path: "/v1/{name}:tagRevision", operationId: "apigeeregistry.projects.locations.apis.versions.specs.tagRevision" },
  { method: "GET", path: "/v1/{parent}/apis", operationId: "apigeeregistry.projects.locations.apis.list" },
  { method: "POST", path: "/v1/{parent}/apis", operationId: "apigeeregistry.projects.locations.apis.create" },
  { method: "GET", path: "/v1/{parent}/artifacts", operationId: "apigeeregistry.projects.locations.artifacts.list" },
  { method: "POST", path: "/v1/{parent}/artifacts", operationId: "apigeeregistry.projects.locations.artifacts.create" },
  { method: "GET", path: "/v1/{parent}/deployments", operationId: "apigeeregistry.projects.locations.apis.deployments.list" },
  { method: "POST", path: "/v1/{parent}/deployments", operationId: "apigeeregistry.projects.locations.apis.deployments.create" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "apigeeregistry.projects.locations.instances.create" },
  { method: "GET", path: "/v1/{parent}/specs", operationId: "apigeeregistry.projects.locations.apis.versions.specs.list" },
  { method: "POST", path: "/v1/{parent}/specs", operationId: "apigeeregistry.projects.locations.apis.versions.specs.create" },
  { method: "GET", path: "/v1/{parent}/versions", operationId: "apigeeregistry.projects.locations.apis.versions.list" },
  { method: "POST", path: "/v1/{parent}/versions", operationId: "apigeeregistry.projects.locations.apis.versions.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "apigeeregistry.projects.locations.runtime.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "apigeeregistry.projects.locations.runtime.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "apigeeregistry.projects.locations.runtime.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** String map used by labels and annotations. */
export type StringMap = Record<string, string>;

/** Arbitrary JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Arbitrary JSON object returned by the API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Properties of an object, including its `@type` discriminator. */
export interface GoogleProtobufAny {
  "@type"?: string;
  [key: string]: JsonValue | undefined;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: JsonValue;
}

/** A top-level description of an API. */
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

/** Describes a particular version of an API. */
export interface ApiVersion {
  name?: string;
  displayName?: string;
  description?: string;
  state?: string;
  primarySpec?: string;
  labels?: StringMap;
  annotations?: StringMap;
  createTime?: string;
  updateTime?: string;
}

/** Describes a version of an API in a structured way. */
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

/** Describes a service running at a particular address. */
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
  labels?: StringMap;
  annotations?: StringMap;
}

/** Available configurations to provision an Instance. */
export interface Config {
  location?: string;
  cmekKeyName?: string;
}

/** Build information of an Instance in the `ACTIVE` state. */
export interface Build {
  repo?: string;
  commitId?: string;
  commitTime?: string;
}

/** An Instance represents the instance resources of the Registry. */
export interface Instance {
  name?: string;
  state?: string;
  stateMessage?: string;
  config?: Config;
  build?: Build;
  createTime?: string;
  updateTime?: string;
}

/** The logical error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly GoogleProtobufAny[];
}

/** A long-running operation. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Metadata of a long-running operation. */
export interface OperationMetadata {
  createTime?: string;
  endTime?: string;
  target?: string;
  verb?: string;
  statusMessage?: string;
  cancellationRequested?: boolean;
  apiVersion?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: StringMap;
  metadata?: JsonObject;
}

/** A textual expression in Common Expression Language. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members with a role. */
export interface Binding {
  role?: string;
  members?: readonly string[];
  condition?: Expr;
}

/** An Identity and Access Management policy. */
export interface Policy {
  version?: number;
  bindings?: readonly Binding[];
  etag?: string;
}

/** An arbitrary HTTP body. */
export interface HttpBody {
  contentType?: string;
  data?: string;
  extensions?: readonly JsonObject[];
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

/** Response message for ListApiSpecRevisions. */
export interface ListApiSpecRevisionsResponse {
  apiSpecs?: readonly ApiSpec[];
  nextPageToken?: string;
}

/** Response message for ListArtifacts. */
export interface ListArtifactsResponse {
  artifacts?: readonly Artifact[];
  nextPageToken?: string;
}

/** Response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  locations?: readonly Location[];
  nextPageToken?: string;
}

/** Response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest {
  [key: string]: JsonValue;
}

/** Request message for RollbackApiSpec. */
export interface RollbackApiSpecRequest {
  revisionId?: string;
}

/** Request message for TagApiSpecRevision. */
export interface TagApiSpecRevisionRequest {
  tag?: string;
}

/** Request message for SetIamPolicy. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request message for TestIamPermissions. */
export interface TestIamPermissionsRequest {
  permissions?: readonly string[];
}

/** Response message for TestIamPermissions. */
export interface TestIamPermissionsResponse {
  permissions?: readonly string[];
}

/** Google standard query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media` or `proto`). */
  alt?: string;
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
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Paging and filtering parameters shared by list operations. */
export interface ListParams extends CommonParams {
  pageSize?: number;
  pageToken?: string;
  filter?: string;
  orderBy?: string;
}

/** Parameters shared by update operations. */
export interface UpdateParams extends CommonParams {
  updateMask?: string;
  allowMissing?: boolean;
}

/** Parameters shared by delete operations. */
export interface ForceParams extends CommonParams {
  force?: boolean;
}

/** Path parameters naming a resource. */
export interface NameRef {
  name: string;
}

/** Path parameters naming a parent collection. */
export interface ParentRef {
  parent: string;
}

/** Path parameters naming an IAM-controlled resource. */
export interface ResourceRef {
  resource: string;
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
  /** Upper bound for any single backoff or Retry-After wait (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as the `X-Goog-Api-Key` header. */
  apiKey?: string;
  /** Single-flight token provider consulted before every attempt. */
  tokenSource?: TokenSource;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Set when the failure happened after one or more retries. */
  readonly attempts: number;

  constructor(message: string, status: number, body: unknown, attempts = 1) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.attempts = attempts;
  }
}

interface RequestConfig {
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

const DEFAULT_BASE_URL = "https://apigeeregistry.googleapis.com";

function commonQuery(params: CommonParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.xgafv,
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

function listQuery(params: ListParams | undefined): Record<string, QueryValue> {
  return {
    ...commonQuery(params),
    filter: params?.filter,
    orderBy: params?.orderBy,
    pageSize: params?.pageSize,
    pageToken: params?.pageToken,
  };
}

function updateQuery(params: UpdateParams | undefined): Record<string, QueryValue> {
  return {
    ...commonQuery(params),
    allowMissing: params?.allowMissing,
    updateMask: params?.updateMask,
  };
}

function fillPath(template: string, params: Record<string, string> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : encodeResourceName(value);
  });
}

/**
 * Parse a response body.
 *
 * An empty body (the usual `204 No Content`) parses to `undefined`, and an
 * invalid JSON payload is reported as an error instead of being silently
 * returned as a raw string that breaks every typed caller.
 */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new SyntaxError("Malformed JSON response body");
  }
}

/**
 * Typed client for the Apigee Registry API v1.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ACCESS_TOKEN });
 * const page = await client.listApis({ parent: "projects/demo/locations/global" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly secrets: readonly string[];
  private readonly tokenSource: TokenSource | undefined;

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
    this.secrets = [options.token, options.apiKey].filter((value): value is string => typeof value === "string");
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenSource = options.tokenSource;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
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

  private safeMessage(message: string): string {
    return redactSecrets(message, this.secrets);
  }

  /**
   * Retry-After honoured for a response, clamped by `maxDelayMs`.
   * Exposed for chaos tests that assert the backoff decision.
   */
  retryDelayMs(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    return backoffDelay(attempt, this.baseDelayMs, parseRetryAfter(header), this.maxDelayMs);
  }

  private async authHeaders(): Promise<Headers> {
    const entries = assertSafeHeaders({ ...this.headers });
    const headers = new Headers();
    for (const [key, value] of Object.entries(entries)) {
      headers.set(key, value);
    }
    if (this.tokenSource !== undefined) {
      const token = await this.tokenSource.getToken();
      headers.set("Authorization", `Bearer ${token}`);
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);
    const sanitizedBody = cfg.body === undefined ? undefined : sanitizeJson(cfg.body);
    const outerSignal = cfg.options?.signal;
    let lastStatus = 0;
    let lastBody: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (outerSignal?.aborted) {
        throw new AbortedError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      outerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let timedOut = false;
      try {
        const headers = await this.authHeaders();
        let payload: string | undefined;
        if (sanitizedBody !== undefined) {
          payload = JSON.stringify(sanitizedBody);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: cfg.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        lastStatus = response.status;
        const text = await response.text();

        if (response.ok) {
          try {
            return parseBody(text) as T;
          } catch (parseError) {
            const retry = attempt < this.maxRetries;
            if (retry) {
              await sleepAbortable(this.retryDelayFor(response, attempt), outerSignal);
              continue;
            }
            lastBody = text;
            if (parseError instanceof Error) {
              throw new ApiError(
                this.safeMessage(`Invalid JSON body for ${cfg.method} ${cfg.path}`),
                response.status,
                text,
                attempt + 1
              );
            }
            throw parseError;
          }
        }

        let parsed: unknown = text;
        try {
          parsed = parseBody(text);
        } catch {
          parsed = text;
        }
        lastBody = parsed;

        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleepAbortable(this.retryDelayFor(response, attempt), outerSignal);
          continue;
        }
        throw new ApiError(
          this.safeMessage(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`),
          response.status,
          parsed,
          attempt + 1
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (outerSignal?.aborted) {
          throw new AbortedError();
        }
        if (controller.signal.aborted) {
          timedOut = true;
        }
        if (attempt < this.maxRetries) {
          await sleepAbortable(backoffDelay(attempt, this.baseDelayMs, undefined, this.maxDelayMs), outerSignal);
          continue;
        }
        const reason = timedOut
          ? `Request timed out after ${this.timeoutMs}ms for ${cfg.method} ${cfg.path}`
          : error instanceof Error
            ? error.message
            : `Request failed for ${cfg.method} ${cfg.path}`;
        throw new Error(this.safeMessage(reason));
      } finally {
        clearTimeout(timer);
        outerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new ApiError(
      this.safeMessage(`HTTP ${lastStatus} for ${cfg.method} ${cfg.path}`),
      lastStatus,
      lastBody,
      this.maxRetries + 1
    );
  }

  private retryDelayFor(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    return backoffDelay(attempt, this.baseDelayMs, parseRetryAfter(header), this.maxDelayMs);
  }

  // ------------------------------------------------- long-running operations

  /** `DELETE /v1/{name}` */
  async deleteOperation(ref: NameRef, params: ForceParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send({ method: "DELETE", path: "/v1/{name}", pathParams: { ...ref }, query: { ...commonQuery(params), force: params.force }, options });
  }

  /** `GET /v1/{name}` */
  async getOperation(ref: NameRef, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.send({ method: "GET", path: "/v1/{name}", pathParams: { ...ref }, query: commonQuery(params), options });
  }

  /** `POST /v1/{name}:cancel` */
  async cancelOperation(ref: NameRef, body: CancelOperationRequest = {}, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send({ method: "POST", path: "/v1/{name}:cancel", pathParams: { ...ref }, query: commonQuery(params), body, options });
  }

  // ---------------------------------------------------------------- api specs

  /** `PATCH /v1/{name}` */
  async patchApiSpec(ref: NameRef, body: ApiSpec, params: UpdateParams = {}, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({ method: "PATCH", path: "/v1/{name}", pathParams: { ...ref }, query: updateQuery(params), body, options });
  }

  /** `DELETE /v1/{name}:deleteRevision` */
  async deleteApiSpecRevision(ref: NameRef, params: CommonParams = {}, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({ method: "DELETE", path: "/v1/{name}:deleteRevision", pathParams: { ...ref }, query: commonQuery(params), options });
  }

  /** `GET /v1/{name}:listRevisions` */
  async listApiSpecRevisions(ref: NameRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListApiSpecRevisionsResponse> {
    return this.send({ method: "GET", path: "/v1/{name}:listRevisions", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{name}:rollback` */
  async rollbackApiSpec(ref: NameRef, body: RollbackApiSpecRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({ method: "POST", path: "/v1/{name}:rollback", pathParams: { ...ref }, query: commonQuery(params), body, options });
  }

  /** `POST /v1/{name}:tagRevision` */
  async tagApiSpecRevision(ref: NameRef, body: TagApiSpecRevisionRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({ method: "POST", path: "/v1/{name}:tagRevision", pathParams: { ...ref }, query: commonQuery(params), body, options });
  }

  // --------------------------------------------------------------- artifacts

  /** `PUT /v1/{name}` */
  async replaceArtifact(ref: NameRef, body: Artifact, params: CommonParams = {}, options: RequestOptions = {}): Promise<Artifact> {
    return this.send({ method: "PUT", path: "/v1/{name}", pathParams: { ...ref }, query: commonQuery(params), body, options });
  }

  /** `GET /v1/{name}:getContents` */
  async getArtifactContents(ref: NameRef, params: CommonParams = {}, options: RequestOptions = {}): Promise<HttpBody> {
    return this.send({ method: "GET", path: "/v1/{name}:getContents", pathParams: { ...ref }, query: commonQuery(params), options });
  }

  /** `GET /v1/{parent}/artifacts` */
  async listArtifacts(ref: ParentRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListArtifactsResponse> {
    return this.send({ method: "GET", path: "/v1/{parent}/artifacts", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{parent}/artifacts` */
  async createArtifact(ref: ParentRef, body: Artifact, params: { artifactId?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<Artifact> {
    return this.send({ method: "POST", path: "/v1/{parent}/artifacts", pathParams: { ...ref }, query: { ...commonQuery(params), artifactId: params.artifactId }, body, options });
  }

  // ---------------------------------------------------------------- locations

  /** `GET /v1/{name}/locations` */
  async listLocations(ref: NameRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.send({ method: "GET", path: "/v1/{name}/locations", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `GET /v1/{name}/operations` */
  async listOperations(ref: NameRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.send({ method: "GET", path: "/v1/{name}/operations", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{parent}/instances` */
  async createInstance(ref: ParentRef, body: Instance, params: { instanceId?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.send({ method: "POST", path: "/v1/{parent}/instances", pathParams: { ...ref }, query: { ...commonQuery(params), instanceId: params.instanceId }, body, options });
  }

  // --------------------------------------------------------------------- apis

  /** `GET /v1/{parent}/apis` */
  async listApis(ref: ParentRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListApisResponse> {
    return this.send({ method: "GET", path: "/v1/{parent}/apis", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{parent}/apis` */
  async createApi(ref: ParentRef, body: Api, params: { apiId?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<Api> {
    return this.send({ method: "POST", path: "/v1/{parent}/apis", pathParams: { ...ref }, query: { ...commonQuery(params), apiId: params.apiId }, body, options });
  }

  /** `GET /v1/{parent}/deployments` */
  async listApiDeployments(ref: ParentRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListApiDeploymentsResponse> {
    return this.send({ method: "GET", path: "/v1/{parent}/deployments", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{parent}/deployments` */
  async createApiDeployment(ref: ParentRef, body: ApiDeployment, params: { apiDeploymentId?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<ApiDeployment> {
    return this.send({ method: "POST", path: "/v1/{parent}/deployments", pathParams: { ...ref }, query: { ...commonQuery(params), apiDeploymentId: params.apiDeploymentId }, body, options });
  }

  /** `GET /v1/{parent}/versions` */
  async listApiVersions(ref: ParentRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListApiVersionsResponse> {
    return this.send({ method: "GET", path: "/v1/{parent}/versions", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{parent}/versions` */
  async createApiVersion(ref: ParentRef, body: ApiVersion, params: { apiVersionId?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<ApiVersion> {
    return this.send({ method: "POST", path: "/v1/{parent}/versions", pathParams: { ...ref }, query: { ...commonQuery(params), apiVersionId: params.apiVersionId }, body, options });
  }

  /** `GET /v1/{parent}/specs` */
  async listApiSpecs(ref: ParentRef, params: ListParams = {}, options: RequestOptions = {}): Promise<ListApiSpecsResponse> {
    return this.send({ method: "GET", path: "/v1/{parent}/specs", pathParams: { ...ref }, query: listQuery(params), options });
  }

  /** `POST /v1/{parent}/specs` */
  async createApiSpec(ref: ParentRef, body: ApiSpec, params: { apiSpecId?: string } & CommonParams = {}, options: RequestOptions = {}): Promise<ApiSpec> {
    return this.send({ method: "POST", path: "/v1/{parent}/specs", pathParams: { ...ref }, query: { ...commonQuery(params), apiSpecId: params.apiSpecId }, body, options });
  }

  // ---------------------------------------------------------------------- IAM

  /** `GET /v1/{resource}:getIamPolicy` */
  async getIamPolicy(ref: ResourceRef, params: { requestedPolicyVersion?: number } & CommonParams = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.send({ method: "GET", path: "/v1/{resource}:getIamPolicy", pathParams: { ...ref }, query: { ...commonQuery(params), "options.requestedPolicyVersion": params.requestedPolicyVersion }, options });
  }

  /** `POST /v1/{resource}:setIamPolicy` */
  async setIamPolicy(ref: ResourceRef, body: SetIamPolicyRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.send({ method: "POST", path: "/v1/{resource}:setIamPolicy", pathParams: { ...ref }, query: commonQuery(params), body, options });
  }

  /** `POST /v1/{resource}:testIamPermissions` */
  async testIamPermissions(ref: ResourceRef, body: TestIamPermissionsRequest, params: CommonParams = {}, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.send({ method: "POST", path: "/v1/{resource}:testIamPermissions", pathParams: { ...ref }, query: commonQuery(params), body, options });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { createTokenSource };
