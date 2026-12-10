/**
 * Zero-dependency TypeScript SDK for the Amazon CodeArtifact API (2018-09-22).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Operations are addressed by the REST path declared in the
 * OpenAPI document; the `#name&name` suffix lists the query parameters.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodeArtifactClient}. */
export interface CodeArtifactClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeArtifactApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeArtifactApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://codeartifact.us-east-1.amazonaws.com";
export const API_VERSION = "2018-09-22";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined;

/** Flat bag of query parameters keyed by their OpenAPI parameter name. */
export interface OperationParams {
  [name: string]: QueryValue;
}

/** Supported package formats. */
export type PackageFormat = "npm" | "pypi" | "maven" | "nuget" | "generic";

/** Path/query parameters identifying a domain. */
export interface DomainParams extends OperationParams {
  domain: string;
  "domain-owner"?: string;
}

/** Path/query parameters identifying a repository inside a domain. */
export interface RepositoryParams extends DomainParams {
  repository: string;
}

/** Path/query parameters identifying a package inside a repository. */
export interface PackageParams extends RepositoryParams {
  format: PackageFormat;
  namespace?: string;
  package: string;
}

/** Path/query parameters identifying one package version. */
export interface PackageVersionParams extends PackageParams {
  version: string;
}

/** Offset pagination parameters sent as query strings. */
export interface PaginationParams extends OperationParams {
  "max-results"?: number;
  "next-token"?: string;
}

/** Resource tag operations address a resource by ARN. */
export interface ResourceArnParams extends OperationParams {
  resourceArn: string;
}

/** Parameter names that travel as HTTP headers instead of the query string. */
const HEADER_PARAMS = new Set(["x-amz-content-sha256"]);

/**
 * Every (method, path) pair exposed by this SDK, in OpenAPI document order.
 *
 * Paths keep the document's `#name&name` query-parameter suffix verbatim so the
 * manifest can be compared one-to-one with the source specification.
 */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/v1/repository/external-connection#domain&repository&external-connection",
    operationId: "AssociateExternalConnection",
  },
  {
    method: "DELETE",
    path: "/v1/repository/external-connection#domain&repository&external-connection",
    operationId: "DisassociateExternalConnection",
  },
  {
    method: "POST",
    path: "/v1/package/versions/copy#domain&source-repository&destination-repository&format&package",
    operationId: "CopyPackageVersions",
  },
  { method: "POST", path: "/v1/domain#domain", operationId: "CreateDomain" },
  { method: "DELETE", path: "/v1/domain#domain", operationId: "DeleteDomain" },
  { method: "GET", path: "/v1/domain#domain", operationId: "DescribeDomain" },
  { method: "POST", path: "/v1/repository#domain&repository", operationId: "CreateRepository" },
  { method: "DELETE", path: "/v1/repository#domain&repository", operationId: "DeleteRepository" },
  { method: "GET", path: "/v1/repository#domain&repository", operationId: "DescribeRepository" },
  { method: "PUT", path: "/v1/repository#domain&repository", operationId: "UpdateRepository" },
  {
    method: "DELETE",
    path: "/v1/domain/permissions/policy#domain",
    operationId: "DeleteDomainPermissionsPolicy",
  },
  {
    method: "GET",
    path: "/v1/domain/permissions/policy#domain",
    operationId: "GetDomainPermissionsPolicy",
  },
  {
    method: "DELETE",
    path: "/v1/package#domain&repository&format&package",
    operationId: "DeletePackage",
  },
  {
    method: "GET",
    path: "/v1/package#domain&repository&format&package",
    operationId: "DescribePackage",
  },
  {
    method: "POST",
    path: "/v1/package#domain&repository&format&package",
    operationId: "PutPackageOriginConfiguration",
  },
  {
    method: "POST",
    path: "/v1/package/versions/delete#domain&repository&format&package",
    operationId: "DeletePackageVersions",
  },
  {
    method: "DELETE",
    path: "/v1/repository/permissions/policies#domain&repository",
    operationId: "DeleteRepositoryPermissionsPolicy",
  },
  {
    method: "GET",
    path: "/v1/package/version#domain&repository&format&package&version",
    operationId: "DescribePackageVersion",
  },
  {
    method: "POST",
    path: "/v1/package/versions/dispose#domain&repository&format&package",
    operationId: "DisposePackageVersions",
  },
  {
    method: "POST",
    path: "/v1/authorization-token#domain",
    operationId: "GetAuthorizationToken",
  },
  {
    method: "GET",
    path: "/v1/package/version/asset#domain&repository&format&package&version&asset",
    operationId: "GetPackageVersionAsset",
  },
  {
    method: "GET",
    path: "/v1/package/version/readme#domain&repository&format&package&version",
    operationId: "GetPackageVersionReadme",
  },
  {
    method: "GET",
    path: "/v1/repository/endpoint#domain&repository&format",
    operationId: "GetRepositoryEndpoint",
  },
  {
    method: "GET",
    path: "/v1/repository/permissions/policy#domain&repository",
    operationId: "GetRepositoryPermissionsPolicy",
  },
  {
    method: "PUT",
    path: "/v1/repository/permissions/policy#domain&repository",
    operationId: "PutRepositoryPermissionsPolicy",
  },
  { method: "POST", path: "/v1/domains", operationId: "ListDomains" },
  {
    method: "POST",
    path: "/v1/package/version/assets#domain&repository&format&package&version",
    operationId: "ListPackageVersionAssets",
  },
  {
    method: "POST",
    path: "/v1/package/version/dependencies#domain&repository&format&package&version",
    operationId: "ListPackageVersionDependencies",
  },
  {
    method: "POST",
    path: "/v1/package/versions#domain&repository&format&package",
    operationId: "ListPackageVersions",
  },
  { method: "POST", path: "/v1/packages#domain&repository", operationId: "ListPackages" },
  { method: "POST", path: "/v1/repositories", operationId: "ListRepositories" },
  {
    method: "POST",
    path: "/v1/domain/repositories#domain",
    operationId: "ListRepositoriesInDomain",
  },
  { method: "POST", path: "/v1/tags#resourceArn", operationId: "ListTagsForResource" },
  {
    method: "POST",
    path: "/v1/package/version/publish#domain&repository&format&package&version&asset&x-amz-content-sha256",
    operationId: "PublishPackageVersion",
  },
  {
    method: "PUT",
    path: "/v1/domain/permissions/policy",
    operationId: "PutDomainPermissionsPolicy",
  },
  { method: "POST", path: "/v1/tag#resourceArn", operationId: "TagResource" },
  { method: "POST", path: "/v1/untag#resourceArn", operationId: "UntagResource" },
  {
    method: "POST",
    path: "/v1/package/versions/update_status#domain&repository&format&package",
    operationId: "UpdatePackageVersionsStatus",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint] as const)
);

/** Returns the manifest entry for an operationId, if it exists. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINT_BY_OPERATION.get(operationId);
}

/** Appends defined query entries to a path, preserving any existing query. */
export function appendQuery(path: string, query: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.append(key, String(value));
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${qs}`;
}

/**
 * Expands an OpenAPI endpoint path into a request path.
 *
 * The `#name&name` suffix documents the operation's query parameters; every
 * supplied parameter is serialized by name, except those that travel as HTTP
 * headers.
 */
export function buildPath(template: string, params: OperationParams = {}): string {
  const hashIndex = template.indexOf("#");
  const path = hashIndex === -1 ? template : template.slice(0, hashIndex);
  const query: Record<string, QueryValue> = {};
  for (const [name, value] of Object.entries(params)) {
    if (HEADER_PARAMS.has(name)) continue;
    query[name] = value;
  }
  return appendQuery(path, query);
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (normalized.startsWith("//") || normalized.startsWith("/\\")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  return resolved.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Per-call transport details shared by every generated method. */
interface CallOptions extends RequestOptions {
  body?: unknown;
}

/**
 * Client for the Amazon CodeArtifact API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CodeArtifactClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeArtifactClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    const payload =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeArtifactApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeArtifactApiError) throw error;
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Dispatches one operation by its OpenAPI operationId.
   *
   * Query parameters are read from `params` by name; `x-amz-content-sha256`
   * becomes the matching request header.
   */
  invoke<T>(
    operationId: string,
    params: OperationParams = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
    if (endpoint === undefined) {
      return Promise.reject(new Error(`unknown operation: ${operationId}`));
    }
    const headers: Record<string, string> = { ...options.headers };
    const sha256 = params["x-amz-content-sha256"];
    if (sha256 !== undefined) headers["X-Amz-Content-Sha256"] = String(sha256);
    return this.request<T>(operationId, endpoint.method, buildPath(endpoint.path, params), {
      ...options,
      headers,
      body,
    });
  }

  /** Adds an existing external connection to a repository. */
  associateExternalConnection(
    params: RepositoryParams & { "external-connection": string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("AssociateExternalConnection", params, undefined, options);
  }

  /** Removes an existing external connection from a repository. */
  disassociateExternalConnection(
    params: RepositoryParams & { "external-connection": string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DisassociateExternalConnection", params, undefined, options);
  }

  /** Copies package versions between repositories in the same domain. */
  copyPackageVersions(
    params: DomainParams & {
      "source-repository": string;
      "destination-repository": string;
      format: PackageFormat;
      namespace?: string;
      package: string;
    },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("CopyPackageVersions", params, body, options);
  }

  /** Creates a domain. */
  createDomain(
    params: { domain: string },
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("CreateDomain", params, body, options);
  }

  /** Deletes a domain that contains no repositories. */
  deleteDomain(params: DomainParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteDomain", params, undefined, options);
  }

  /** Describes a domain. */
  describeDomain(params: DomainParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeDomain", params, undefined, options);
  }

  /** Creates a repository inside a domain. */
  createRepository(
    params: RepositoryParams,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("CreateRepository", params, body, options);
  }

  /** Deletes a repository. */
  deleteRepository(params: RepositoryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteRepository", params, undefined, options);
  }

  /** Describes a repository. */
  describeRepository(params: RepositoryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeRepository", params, undefined, options);
  }

  /** Updates a repository's description or upstreams. */
  updateRepository(
    params: RepositoryParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("UpdateRepository", params, body, options);
  }

  /** Deletes the resource policy attached to a domain. */
  deleteDomainPermissionsPolicy(
    params: DomainParams & { "policy-revision"?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeleteDomainPermissionsPolicy", params, undefined, options);
  }

  /** Returns the resource policy attached to a domain. */
  getDomainPermissionsPolicy(params: DomainParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDomainPermissionsPolicy", params, undefined, options);
  }

  /** Deletes a package and all of its versions. */
  deletePackage(params: PackageParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeletePackage", params, undefined, options);
  }

  /** Describes a package. */
  describePackage(params: PackageParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribePackage", params, undefined, options);
  }

  /** Sets the package origin configuration for a package. */
  putPackageOriginConfiguration(
    params: PackageParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutPackageOriginConfiguration", params, body, options);
  }

  /** Deletes one or more package versions. */
  deletePackageVersions(
    params: PackageParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeletePackageVersions", params, body, options);
  }

  /** Deletes the resource policy attached to a repository. */
  deleteRepositoryPermissionsPolicy(
    params: RepositoryParams & { "policy-revision"?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeleteRepositoryPermissionsPolicy", params, undefined, options);
  }

  /** Describes one package version. */
  describePackageVersion(
    params: PackageVersionParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribePackageVersion", params, undefined, options);
  }

  /** Disposes package versions, deleting their assets. */
  disposePackageVersions(
    params: PackageParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DisposePackageVersions", params, body, options);
  }

  /** Generates a temporary authorization token for a domain. */
  getAuthorizationToken(
    params: DomainParams & { duration?: number },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetAuthorizationToken", params, undefined, options);
  }

  /** Downloads one asset of a package version. */
  getPackageVersionAsset(
    params: PackageVersionParams & { asset: string; revision?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetPackageVersionAsset", params, undefined, options);
  }

  /** Returns the readme of a package version. */
  getPackageVersionReadme(
    params: PackageVersionParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetPackageVersionReadme", params, undefined, options);
  }

  /** Returns the endpoint of a repository for one package format. */
  getRepositoryEndpoint(
    params: RepositoryParams & { format: PackageFormat },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetRepositoryEndpoint", params, undefined, options);
  }

  /** Returns the resource policy attached to a repository. */
  getRepositoryPermissionsPolicy(
    params: RepositoryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetRepositoryPermissionsPolicy", params, undefined, options);
  }

  /** Sets the resource policy on a repository. */
  putRepositoryPermissionsPolicy(
    params: RepositoryParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutRepositoryPermissionsPolicy", params, body, options);
  }

  /** Lists the domains owned by the calling account. */
  listDomains(
    params: PaginationParams & { maxResults?: string; nextToken?: string } = {},
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListDomains", params, body, options);
  }

  /** Lists the assets of a package version. */
  listPackageVersionAssets(
    params: PackageVersionParams &
      PaginationParams & { maxResults?: string; nextToken?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListPackageVersionAssets", params, undefined, options);
  }

  /** Lists the direct dependencies of a package version. */
  listPackageVersionDependencies(
    params: PackageVersionParams & { "next-token"?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListPackageVersionDependencies", params, undefined, options);
  }

  /** Lists the versions of a package. */
  listPackageVersions(
    params: PackageParams & {
      status?: string;
      sortBy?: string;
      "max-results"?: number;
      "next-token"?: string;
      originType?: string;
      maxResults?: string;
      nextToken?: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListPackageVersions", params, undefined, options);
  }

  /** Lists the packages in a repository. */
  listPackages(
    params: RepositoryParams & {
      format?: PackageFormat;
      namespace?: string;
      "package-prefix"?: string;
      "max-results"?: number;
      "next-token"?: string;
      publish?: "ALLOW" | "BLOCK";
      upstream?: "ALLOW" | "BLOCK";
      maxResults?: string;
      nextToken?: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListPackages", params, undefined, options);
  }

  /** Lists repositories owned by the calling account. */
  listRepositories(
    params: {
      "repository-prefix"?: string;
      "max-results"?: number;
      "next-token"?: string;
      maxResults?: string;
      nextToken?: string;
    } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListRepositories", params, undefined, options);
  }

  /** Lists the repositories in a domain. */
  listRepositoriesInDomain(
    params: DomainParams & {
      "administrator-account"?: string;
      "repository-prefix"?: string;
      "max-results"?: number;
      "next-token"?: string;
      maxResults?: string;
      nextToken?: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListRepositoriesInDomain", params, undefined, options);
  }

  /** Lists the tags of a resource. */
  listTagsForResource(params: ResourceArnParams, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListTagsForResource", params, undefined, options);
  }

  /** Publishes one asset of a generic package version. */
  publishPackageVersion(
    params: PackageVersionParams & {
      asset: string;
      "x-amz-content-sha256": string;
      unfinished?: boolean;
    },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PublishPackageVersion", params, body, options);
  }

  /** Sets the resource policy on a domain. */
  putDomainPermissionsPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("PutDomainPermissionsPolicy", {}, body, options);
  }

  /** Adds or updates the tags of a resource. */
  tagResource(
    params: ResourceArnParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("TagResource", params, body, options);
  }

  /** Removes tags from a resource. */
  untagResource(
    params: ResourceArnParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("UntagResource", params, body, options);
  }

  /** Updates the status of one or more package versions. */
  updatePackageVersionsStatus(
    params: PackageParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("UpdatePackageVersionsStatus", params, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeArtifactClientConfig = {}): CodeArtifactClient {
  return new CodeArtifactClient(config);
}
