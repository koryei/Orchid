/**
 * Zero-dependency TypeScript SDK for the Google Artifact Registry API (v1beta2).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The 18 operations below cover every (method, path) pair in
 * `specs/valid/apisguru-apis-googleapis.com-artifactregistry-v1beta2-openapi.json`.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Query parameter values accepted by the transport. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  /** Extra request headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal. */
  signal?: AbortSignal;
  /** Extra query parameters, including the Google common parameters. */
  query?: QueryParams;
}

/** Configuration for {@link ArtifactRegistryClient}. */
export interface ArtifactRegistryClientConfig {
  /** Service origin; defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Default headers for every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (tests, proxies). */
  fetch?: typeof globalThis.fetch;
  /** Per-attempt timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable failures. */
  maxRetries?: number;
  /** Client-wide abort signal. */
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ArtifactRegistryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ArtifactRegistryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Service origin of the Artifact Registry API. */
export const DEFAULT_BASE_URL = "https://artifactregistry.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** View selector for version reads. */
export type VersionView = "VERSION_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** Hash algorithm identifiers used by file hashes. */
export type HashType = "HASH_TYPE_UNSPECIFIED" | "SHA256" | "MD5";

/** Package format of a repository. */
export type RepositoryFormat =
  | "FORMAT_UNSPECIFIED"
  | "DOCKER"
  | "MAVEN"
  | "NPM"
  | "APT"
  | "YUM"
  | "GOOGET"
  | "PYTHON";

/** Maven version policy of a repository. */
export type MavenVersionPolicy = "VERSION_POLICY_UNSPECIFIED" | "RELEASE" | "SNAPSHOT";

/** Package type of an Apt or Yum artifact. */
export type ArtifactPackageType = "PACKAGE_TYPE_UNSPECIFIED" | "BINARY" | "SOURCE";

/** Redirection state of legacy repositories in a project. */
export type LegacyRedirectionState =
  | "REDIRECTION_STATE_UNSPECIFIED"
  | "REDIRECTION_FROM_GCR_IO_DISABLED"
  | "REDIRECTION_FROM_GCR_IO_ENABLED"
  | "REDIRECTION_FROM_GCR_IO_FINALIZED";

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Logical error model shared by Google APIs. */
export interface Status {
  code?: number;
  message?: string;
  details?: Array<Record<string, unknown>>;
}

/** An Identity and Access Management policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** Association of principals with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Common Expression Language expression attached to a binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Request body of `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request body of `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** A tag pointing at a version. */
export interface Tag {
  name?: string;
  version?: string;
}

/** A version of a package. */
export interface Version {
  name?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
  relatedTags?: Tag[];
  metadata?: Record<string, unknown>;
}

/** A named collection of versions. */
export interface Package {
  name?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
}

/** Maven specific repository configuration. */
export interface MavenRepositoryConfig {
  allowSnapshotOverwrites?: boolean;
  versionPolicy?: MavenVersionPolicy;
}

/** A repository storing artifacts of a specific format. */
export interface Repository {
  name?: string;
  format?: RepositoryFormat;
  description?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  kmsKeyName?: string;
  mavenConfig?: MavenRepositoryConfig;
  sizeBytes?: string;
  satisfiesPzs?: boolean;
}

/** A file stored in a repository. */
export interface File {
  name?: string;
  owner?: string;
  sizeBytes?: string;
  hashes?: Hash[];
  createTime?: string;
  updateTime?: string;
}

/** A hash of file content. */
export interface Hash {
  type?: HashType;
  value?: string;
}

/** An Apt artifact derived from an archive control file. */
export interface AptArtifact {
  name?: string;
  packageName?: string;
  architecture?: string;
  component?: string;
  controlFile?: string;
  packageType?: ArtifactPackageType;
}

/** A Yum artifact. */
export interface YumArtifact {
  name?: string;
  packageName?: string;
  architecture?: string;
  packageType?: ArtifactPackageType;
}

/** Cloud Storage source for Apt imports. */
export interface ImportAptArtifactsGcsSource {
  uris?: string[];
  useWildcards?: boolean;
}

/** Request body of the Apt import call. */
export interface ImportAptArtifactsRequest {
  gcsSource?: ImportAptArtifactsGcsSource;
}

/** Cloud Storage source for Yum imports. */
export interface ImportYumArtifactsGcsSource {
  uris?: string[];
  useWildcards?: boolean;
}

/** Request body of the Yum import call. */
export interface ImportYumArtifactsRequest {
  gcsSource?: ImportYumArtifactsGcsSource;
}

/** Request body of the Apt upload call. */
export interface UploadAptArtifactRequest {
  [key: string]: unknown;
}

/** Request body of the Yum upload call. */
export interface UploadYumArtifactRequest {
  [key: string]: unknown;
}

/** Response of the Apt upload call. */
export interface UploadAptArtifactMediaResponse {
  operation?: Operation;
}

/** Response of the Yum upload call. */
export interface UploadYumArtifactMediaResponse {
  operation?: Operation;
}

/** Response of the locations listing call. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of the files listing call. */
export interface ListFilesResponse {
  files?: File[];
  nextPageToken?: string;
}

/** Response of the packages listing call. */
export interface ListPackagesResponse {
  packages?: Package[];
  nextPageToken?: string;
}

/** Response of the repositories listing call. */
export interface ListRepositoriesResponse {
  repositories?: Repository[];
  nextPageToken?: string;
}

/** Response of the tags listing call. */
export interface ListTagsResponse {
  tags?: Tag[];
  nextPageToken?: string;
}

/** Response of the versions listing call. */
export interface ListVersionsResponse {
  versions?: Version[];
  nextPageToken?: string;
}

/** Options for {@link ArtifactRegistryClient.deleteVersion}. */
export interface DeleteVersionOptions extends RequestOptions {
  /** Delete the version even when tags point at it. */
  force?: boolean;
}

/** Options for {@link ArtifactRegistryClient.getVersion}. */
export interface GetVersionOptions extends RequestOptions {
  /** View to return in the response. */
  view?: VersionView;
}

/** Options for {@link ArtifactRegistryClient.patchTag}. */
export interface PatchTagOptions extends RequestOptions {
  /** Field mask selecting the fields to update. */
  updateMask?: string;
}

/** Options for paginated listing calls. */
export interface ListOptions extends RequestOptions {
  /** Maximum number of results. */
  pageSize?: number;
  /** Token from a previous response. */
  pageToken?: string;
  /** Server side filter expression. */
  filter?: string;
}

/** Options for {@link ArtifactRegistryClient.listVersions}. */
export interface ListVersionsOptions extends ListOptions {
  /** Field to order results by. */
  orderBy?: string;
  /** View to return in the response. */
  view?: VersionView;
}

/** Options for {@link ArtifactRegistryClient.createRepository}. */
export interface CreateRepositoryOptions extends RequestOptions {
  /** Required repository id. */
  repositoryId?: string;
}

/** Options for {@link ArtifactRegistryClient.createTag}. */
export interface CreateTagOptions extends RequestOptions {
  /** Tag id to use. */
  tagId?: string;
}

/** Options for {@link ArtifactRegistryClient.getIamPolicy}. */
export interface GetIamPolicyOptions extends RequestOptions {
  /** Maximum policy version used to format the policy. */
  requestedPolicyVersion?: number;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "DELETE",
    path: "/v1beta2/{name}",
    operationId: "artifactregistry.projects.locations.repositories.packages.versions.delete",
  },
  {
    method: "GET",
    path: "/v1beta2/{name}",
    operationId: "artifactregistry.projects.locations.repositories.packages.versions.get",
  },
  {
    method: "PATCH",
    path: "/v1beta2/{name}",
    operationId: "artifactregistry.projects.locations.repositories.packages.tags.patch",
  },
  {
    method: "GET",
    path: "/v1beta2/{name}/locations",
    operationId: "artifactregistry.projects.locations.list",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/aptArtifacts:create",
    operationId: "artifactregistry.projects.locations.repositories.aptArtifacts.upload",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/aptArtifacts:import",
    operationId: "artifactregistry.projects.locations.repositories.aptArtifacts.import",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/files",
    operationId: "artifactregistry.projects.locations.repositories.files.list",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/packages",
    operationId: "artifactregistry.projects.locations.repositories.packages.list",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/repositories",
    operationId: "artifactregistry.projects.locations.repositories.list",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/repositories",
    operationId: "artifactregistry.projects.locations.repositories.create",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/tags",
    operationId: "artifactregistry.projects.locations.repositories.packages.tags.list",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/tags",
    operationId: "artifactregistry.projects.locations.repositories.packages.tags.create",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/versions",
    operationId: "artifactregistry.projects.locations.repositories.packages.versions.list",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/yumArtifacts:create",
    operationId: "artifactregistry.projects.locations.repositories.yumArtifacts.upload",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/yumArtifacts:import",
    operationId: "artifactregistry.projects.locations.repositories.yumArtifacts.import",
  },
  {
    method: "GET",
    path: "/v1beta2/{resource}:getIamPolicy",
    operationId: "artifactregistry.projects.locations.repositories.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta2/{resource}:setIamPolicy",
    operationId: "artifactregistry.projects.locations.repositories.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta2/{resource}:testIamPermissions",
    operationId: "artifactregistry.projects.locations.repositories.testIamPermissions",
  },
] as const;

/** Union of the declared endpoint entries. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Expands `{param}` placeholders in a path template.
 *
 * Resource names keep their slashes: every segment is percent-encoded
 * individually so `projects/p1/locations/eu` stays a nested path.
 */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/** Appends query parameters, dropping `undefined` and empty values. */
export function appendQuery(path: string, params: QueryParams | undefined): string {
  if (params === undefined) {
    return path;
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}${qs}`;
}

/**
 * Resolves a relative path against the configured origin, refusing
 * protocol-relative, absolute or backslash-smuggled paths (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

interface CallSpec {
  method: string;
  pathTemplate: string;
  pathParams: Record<string, string>;
  query?: QueryParams;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Client for the Google Artifact Registry API.
 *
 * Transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin typed
 * wrapper around {@link ArtifactRegistryClient.call}.
 */
export class ArtifactRegistryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly apiKey: string | undefined;

  constructor(config: ArtifactRegistryClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...(config.accessToken === undefined
        ? {}
        : { Authorization: `Bearer ${config.accessToken}` }),
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.apiKey = config.apiKey;
  }

  /** Resolves a relative endpoint path against the configured origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Expands a path template and merges the client API key into the query. */
  buildPath(pathTemplate: string, pathParams: Record<string, string>, query?: QueryParams): string {
    const path = expandPath(pathTemplate, pathParams);
    return appendQuery(path, { ...query, key: query?.key ?? this.apiKey });
  }

  /** Performs one OpenAPI operation with retry, timeout and abort support. */
  async call<T>(spec: CallSpec): Promise<T> {
    const path = this.buildPath(spec.pathTemplate, spec.pathParams, spec.query);
    const url = this.buildUrl(path);
    const hasBody = spec.body !== undefined;
    const payload = hasBody ? JSON.stringify(spec.body) : undefined;
    const external = spec.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ArtifactRegistryApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ArtifactRegistryApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Deletes a version and all of its content. */
  deleteVersion(name: string, options: DeleteVersionOptions = {}): Promise<Operation> {
    return this.call<Operation>({
      method: "DELETE",
      pathTemplate: "/v1beta2/{name}",
      pathParams: { name },
      query: { force: options.force, ...options.query },
      options,
    });
  }

  /** Gets a version. */
  getVersion(name: string, options: GetVersionOptions = {}): Promise<Version> {
    return this.call<Version>({
      method: "GET",
      pathTemplate: "/v1beta2/{name}",
      pathParams: { name },
      query: { view: options.view, ...options.query },
      options,
    });
  }

  /** Updates a tag. */
  patchTag(name: string, body: Tag, options: PatchTagOptions = {}): Promise<Tag> {
    return this.call<Tag>({
      method: "PATCH",
      pathTemplate: "/v1beta2/{name}",
      pathParams: { name },
      query: { updateMask: options.updateMask, ...options.query },
      body,
      options,
    });
  }

  /** Lists supported locations for the service. */
  listLocations(name: string, options: ListOptions = {}): Promise<ListLocationsResponse> {
    return this.call<ListLocationsResponse>({
      method: "GET",
      pathTemplate: "/v1beta2/{name}/locations",
      pathParams: { name },
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** Directly uploads an Apt artifact. */
  uploadAptArtifact(
    parent: string,
    body: UploadAptArtifactRequest,
    options: RequestOptions = {}
  ): Promise<UploadAptArtifactMediaResponse> {
    return this.call<UploadAptArtifactMediaResponse>({
      method: "POST",
      pathTemplate: "/v1beta2/{parent}/aptArtifacts:create",
      pathParams: { parent },
      query: options.query,
      body,
      options,
    });
  }

  /** Imports Apt artifacts from Cloud Storage. */
  importAptArtifacts(
    parent: string,
    body: ImportAptArtifactsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>({
      method: "POST",
      pathTemplate: "/v1beta2/{parent}/aptArtifacts:import",
      pathParams: { parent },
      query: options.query,
      body,
      options,
    });
  }

  /** Lists files in a repository. */
  listFiles(parent: string, options: ListOptions = {}): Promise<ListFilesResponse> {
    return this.call<ListFilesResponse>({
      method: "GET",
      pathTemplate: "/v1beta2/{parent}/files",
      pathParams: { parent },
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** Lists packages. */
  listPackages(parent: string, options: ListOptions = {}): Promise<ListPackagesResponse> {
    return this.call<ListPackagesResponse>({
      method: "GET",
      pathTemplate: "/v1beta2/{parent}/packages",
      pathParams: { parent },
      query: { pageSize: options.pageSize, pageToken: options.pageToken, ...options.query },
      options,
    });
  }

  /** Lists repositories. */
  listRepositories(parent: string, options: ListOptions = {}): Promise<ListRepositoriesResponse> {
    return this.call<ListRepositoriesResponse>({
      method: "GET",
      pathTemplate: "/v1beta2/{parent}/repositories",
      pathParams: { parent },
      query: { pageSize: options.pageSize, pageToken: options.pageToken, ...options.query },
      options,
    });
  }

  /** Creates a repository. */
  createRepository(
    parent: string,
    body: Repository,
    options: CreateRepositoryOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>({
      method: "POST",
      pathTemplate: "/v1beta2/{parent}/repositories",
      pathParams: { parent },
      query: { repositoryId: options.repositoryId, ...options.query },
      body,
      options,
    });
  }

  /** Lists tags of a package. */
  listTags(parent: string, options: ListOptions = {}): Promise<ListTagsResponse> {
    return this.call<ListTagsResponse>({
      method: "GET",
      pathTemplate: "/v1beta2/{parent}/tags",
      pathParams: { parent },
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...options.query,
      },
      options,
    });
  }

  /** Creates a tag. */
  createTag(parent: string, body: Tag, options: CreateTagOptions = {}): Promise<Tag> {
    return this.call<Tag>({
      method: "POST",
      pathTemplate: "/v1beta2/{parent}/tags",
      pathParams: { parent },
      query: { tagId: options.tagId, ...options.query },
      body,
      options,
    });
  }

  /** Lists versions of a package. */
  listVersions(parent: string, options: ListVersionsOptions = {}): Promise<ListVersionsResponse> {
    return this.call<ListVersionsResponse>({
      method: "GET",
      pathTemplate: "/v1beta2/{parent}/versions",
      pathParams: { parent },
      query: {
        orderBy: options.orderBy,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        view: options.view,
        ...options.query,
      },
      options,
    });
  }

  /** Directly uploads a Yum artifact. */
  uploadYumArtifact(
    parent: string,
    body: UploadYumArtifactRequest,
    options: RequestOptions = {}
  ): Promise<UploadYumArtifactMediaResponse> {
    return this.call<UploadYumArtifactMediaResponse>({
      method: "POST",
      pathTemplate: "/v1beta2/{parent}/yumArtifacts:create",
      pathParams: { parent },
      query: options.query,
      body,
      options,
    });
  }

  /** Imports Yum (RPM) artifacts from Cloud Storage. */
  importYumArtifacts(
    parent: string,
    body: ImportYumArtifactsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>({
      method: "POST",
      pathTemplate: "/v1beta2/{parent}/yumArtifacts:import",
      pathParams: { parent },
      query: options.query,
      body,
      options,
    });
  }

  /** Gets the IAM policy for a resource. */
  getIamPolicy(resource: string, options: GetIamPolicyOptions = {}): Promise<Policy> {
    return this.call<Policy>({
      method: "GET",
      pathTemplate: "/v1beta2/{resource}:getIamPolicy",
      pathParams: { resource },
      query: {
        "options.requestedPolicyVersion": options.requestedPolicyVersion,
        ...options.query,
      },
      options,
    });
  }

  /** Updates the IAM policy for a resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>({
      method: "POST",
      pathTemplate: "/v1beta2/{resource}:setIamPolicy",
      pathParams: { resource },
      query: options.query,
      body,
      options,
    });
  }

  /** Tests whether the caller holds a list of permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.call<TestIamPermissionsResponse>({
      method: "POST",
      pathTemplate: "/v1beta2/{resource}:testIamPermissions",
      pathParams: { resource },
      query: options.query,
      body,
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ArtifactRegistryClientConfig = {}
): ArtifactRegistryClient {
  return new ArtifactRegistryClient(config);
}
