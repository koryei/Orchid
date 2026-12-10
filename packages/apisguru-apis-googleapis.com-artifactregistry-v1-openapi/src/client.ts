/**
 * Zero-dependency TypeScript SDK for the Google Artifact Registry API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-artifactregistry-v1-openapi.json`.
 */
import type {
  BatchDeleteVersionsRequest,
  ImportAptArtifactsRequest,
  ImportGoogetArtifactsRequest,
  ImportYumArtifactsRequest,
  ListDockerImagesResponse,
  ListFilesResponse,
  ListLocationsResponse,
  ListMavenArtifactsResponse,
  ListNpmPackagesResponse,
  ListPackagesResponse,
  ListPythonPackagesResponse,
  ListRepositoriesResponse,
  ListTagsResponse,
  ListVersionsResponse,
  Operation,
  Policy,
  PythonPackage,
  Repository,
  SetIamPolicyRequest,
  Tag,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  UploadAptArtifactMediaResponse,
  UploadGoModuleMediaResponse,
  UploadGoogetArtifactMediaResponse,
  UploadKfpArtifactMediaResponse,
  UploadKfpArtifactRequest,
  UploadYumArtifactMediaResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API root taken from the spec's `servers[0].url`. */
export const DEFAULT_BASE_URL = "https://artifactregistry.googleapis.com";

/** `VersionView` enum accepted by the `view` query parameter. */
export type VersionView = "VERSION_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** Raw bytes accepted by the artifact upload endpoints (`application/octet-stream`). */
export type UploadBody = string | Blob | ArrayBuffer;

/**
 * Google API "system" query parameters. These are declared on every path of
 * the OpenAPI document, so every option bag may carry them.
 */
export interface GoogleCommonParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Pagination query parameters shared by every `list` operation. */
export interface PageOptions extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
}

/** Options for {@link ArtifactRegistryClient.deleteVersion}. */
export interface DeleteVersionOptions extends GoogleCommonParams {
  force?: boolean;
}

/** Options for {@link ArtifactRegistryClient.getPythonPackage}. */
export interface GetPythonPackageOptions extends GoogleCommonParams {
  view?: VersionView;
}

/** Options for {@link ArtifactRegistryClient.updateTag}. */
export interface UpdateTagOptions extends GoogleCommonParams {
  updateMask?: string;
}

/** Options for {@link ArtifactRegistryClient.listLocations}. */
export interface ListLocationsOptions extends PageOptions {
  filter?: string;
}

/** Options for {@link ArtifactRegistryClient.listDockerImages}. */
export interface ListDockerImagesOptions extends PageOptions {
  orderBy?: string;
}

/** Options for {@link ArtifactRegistryClient.listFiles}. */
export interface ListFilesOptions extends PageOptions {
  filter?: string;
  orderBy?: string;
}

/** Options for {@link ArtifactRegistryClient.listMavenArtifacts}. */
export type ListMavenArtifactsOptions = PageOptions;

/** Options for {@link ArtifactRegistryClient.listNpmPackages}. */
export type ListNpmPackagesOptions = PageOptions;

/** Options for {@link ArtifactRegistryClient.listPackages}. */
export type ListPackagesOptions = PageOptions;

/** Options for {@link ArtifactRegistryClient.listPythonPackages}. */
export type ListPythonPackagesOptions = PageOptions;

/** Options for {@link ArtifactRegistryClient.listRepositories}. */
export type ListRepositoriesOptions = PageOptions;

/** Options for {@link ArtifactRegistryClient.createRepository}. */
export interface CreateRepositoryOptions extends GoogleCommonParams {
  repositoryId?: string;
}

/** Options for {@link ArtifactRegistryClient.listTags}. */
export interface ListTagsOptions extends PageOptions {
  filter?: string;
}

/** Options for {@link ArtifactRegistryClient.createTag}. */
export interface CreateTagOptions extends GoogleCommonParams {
  tagId?: string;
}

/** Options for {@link ArtifactRegistryClient.listVersions}. */
export interface ListVersionsOptions extends PageOptions {
  orderBy?: string;
  view?: VersionView;
}

/** Options for {@link ArtifactRegistryClient.getIamPolicy}. */
export interface GetIamPolicyOptions extends GoogleCommonParams {
  "options.requestedPolicyVersion"?: number;
}

/** Options for a request that accepts no endpoint-specific query parameter. */
export type PlainOptions = GoogleCommonParams;

/** Configuration for {@link ArtifactRegistryClient}. */
export interface ArtifactRegistryClientOptions {
  /** API root, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access-token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  contentType?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ArtifactRegistryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ArtifactRegistryApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/**
 * Characters RFC 3986 allows unencoded inside a path segment: unreserved
 * characters plus sub-delims and `:`/`@` (Google resource names use `:` for
 * version qualifiers, e.g. `nginx@sha256:abc`).
 */
const SAFE_SEGMENT_CHARS: Record<string, string> = {
  "%3A": ":",
  "%40": "@",
  "%21": "!",
  "%24": "$",
  "%26": "&",
  "%27": "'",
  "%28": "(",
  "%29": ")",
  "%2A": "*",
  "%2B": "+",
  "%2C": ",",
  "%3B": ";",
  "%3D": "=",
};

function encodeSegment(segment: string): string {
  let encoded = encodeURIComponent(segment);
  for (const [escaped, literal] of Object.entries(SAFE_SEGMENT_CHARS)) {
    encoded = encoded.split(escaped).join(literal);
  }
  return encoded;
}

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name for use inside a URL path. Slashes are kept
 * as path separators (resource names are hierarchical) while every segment is
 * percent-encoded and traversal segments are rejected.
 */
export function encodeResourcePath(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
      }
      if (segment.includes("\\")) {
        throw new Error("Path parameter must not contain a backslash");
      }
      return encodeSegment(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourcePath(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isBinaryBody(value: unknown): value is Blob | ArrayBuffer {
  return value instanceof ArrayBuffer || (typeof Blob !== "undefined" && value instanceof Blob);
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ArtifactRegistryApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Artifact Registry API v1. */
export class ArtifactRegistryClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ArtifactRegistryClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with JSON/binary bodies, retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ArtifactRegistryApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
        if (opts.contentType) {
          headers.set("Content-Type", opts.contentType);
        }
      } else if (isBinaryBody(opts.body)) {
        payload = opts.body;
        if (opts.contentType) {
          headers.set("Content-Type", opts.contentType);
        }
      } else {
        headers.set("Content-Type", opts.contentType ?? "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new ArtifactRegistryApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- versions -----------------------------------------------------------

  /**
   * `DELETE /v1/{name}` - Deletes a version and all of its content.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.versions.delete`.
   */
  deleteVersion(name: string, opts: DeleteVersionOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { pathParams: { name }, query: { ...opts } });
  }

  /**
   * `POST /v1/{parent}/versions:batchDelete` - Deletes multiple versions across a repository.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.versions.batchDelete`.
   */
  batchDeleteVersions(
    parent: string,
    body: BatchDeleteVersionsRequest,
    opts: PlainOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/versions:batchDelete", {
      pathParams: { parent },
      query: { ...opts },
      body,
    });
  }

  // ---- python packages ----------------------------------------------------

  /**
   * `GET /v1/{name}` - Gets a python package.
   * Spec operationId: `artifactregistry.projects.locations.repositories.pythonPackages.get`.
   */
  getPythonPackage(name: string, opts: GetPythonPackageOptions = {}): Promise<PythonPackage> {
    return this.request<PythonPackage>("GET", "/v1/{name}", { pathParams: { name }, query: { ...opts } });
  }

  /**
   * `GET /v1/{parent}/pythonPackages` - Lists python packages.
   * Spec operationId: `artifactregistry.projects.locations.repositories.pythonPackages.list`.
   */
  listPythonPackages(parent: string, opts: ListPythonPackagesOptions = {}): Promise<ListPythonPackagesResponse> {
    return this.request<ListPythonPackagesResponse>("GET", "/v1/{parent}/pythonPackages", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  // ---- tags ---------------------------------------------------------------

  /**
   * `PATCH /v1/{name}` - Updates a tag.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.tags.patch`.
   */
  updateTag(name: string, body: Tag, opts: UpdateTagOptions = {}): Promise<Tag> {
    return this.request<Tag>("PATCH", "/v1/{name}", { pathParams: { name }, query: { ...opts }, body });
  }

  /**
   * `GET /v1/{parent}/tags` - Lists tags.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.tags.list`.
   */
  listTags(parent: string, opts: ListTagsOptions = {}): Promise<ListTagsResponse> {
    return this.request<ListTagsResponse>("GET", "/v1/{parent}/tags", { pathParams: { parent }, query: { ...opts } });
  }

  /**
   * `POST /v1/{parent}/tags` - Creates a tag.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.tags.create`.
   */
  createTag(parent: string, body: Tag, opts: CreateTagOptions = {}): Promise<Tag> {
    return this.request<Tag>("POST", "/v1/{parent}/tags", { pathParams: { parent }, query: { ...opts }, body });
  }

  // ---- versions (list) ----------------------------------------------------

  /**
   * `GET /v1/{parent}/versions` - Lists versions.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.versions.list`.
   */
  listVersions(parent: string, opts: ListVersionsOptions = {}): Promise<ListVersionsResponse> {
    return this.request<ListVersionsResponse>("GET", "/v1/{parent}/versions", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  // ---- locations ----------------------------------------------------------

  /**
   * `GET /v1/{name}/locations` - Lists information about the supported locations.
   * Spec operationId: `artifactregistry.projects.locations.list`.
   */
  listLocations(name: string, opts: ListLocationsOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query: { ...opts },
    });
  }

  // ---- repositories -------------------------------------------------------

  /**
   * `GET /v1/{parent}/repositories` - Lists repositories.
   * Spec operationId: `artifactregistry.projects.locations.repositories.list`.
   */
  listRepositories(parent: string, opts: ListRepositoriesOptions = {}): Promise<ListRepositoriesResponse> {
    return this.request<ListRepositoriesResponse>("GET", "/v1/{parent}/repositories", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  /**
   * `POST /v1/{parent}/repositories` - Creates a repository.
   * Spec operationId: `artifactregistry.projects.locations.repositories.create`.
   */
  createRepository(parent: string, body: Repository, opts: CreateRepositoryOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/repositories", {
      pathParams: { parent },
      query: { ...opts },
      body,
    });
  }

  // ---- packages -----------------------------------------------------------

  /**
   * `GET /v1/{parent}/packages` - Lists packages.
   * Spec operationId: `artifactregistry.projects.locations.repositories.packages.list`.
   */
  listPackages(parent: string, opts: ListPackagesOptions = {}): Promise<ListPackagesResponse> {
    return this.request<ListPackagesResponse>("GET", "/v1/{parent}/packages", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  // ---- files and docker images --------------------------------------------

  /**
   * `GET /v1/{parent}/files` - Lists files.
   * Spec operationId: `artifactregistry.projects.locations.repositories.files.list`.
   */
  listFiles(parent: string, opts: ListFilesOptions = {}): Promise<ListFilesResponse> {
    return this.request<ListFilesResponse>("GET", "/v1/{parent}/files", { pathParams: { parent }, query: { ...opts } });
  }

  /**
   * `GET /v1/{parent}/dockerImages` - Lists docker images.
   * Spec operationId: `artifactregistry.projects.locations.repositories.dockerImages.list`.
   */
  listDockerImages(parent: string, opts: ListDockerImagesOptions = {}): Promise<ListDockerImagesResponse> {
    return this.request<ListDockerImagesResponse>("GET", "/v1/{parent}/dockerImages", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  // ---- maven and npm artifacts --------------------------------------------

  /**
   * `GET /v1/{parent}/mavenArtifacts` - Lists maven artifacts.
   * Spec operationId: `artifactregistry.projects.locations.repositories.mavenArtifacts.list`.
   */
  listMavenArtifacts(parent: string, opts: ListMavenArtifactsOptions = {}): Promise<ListMavenArtifactsResponse> {
    return this.request<ListMavenArtifactsResponse>("GET", "/v1/{parent}/mavenArtifacts", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  /**
   * `GET /v1/{parent}/npmPackages` - Lists npm packages.
   * Spec operationId: `artifactregistry.projects.locations.repositories.npmPackages.list`.
   */
  listNpmPackages(parent: string, opts: ListNpmPackagesOptions = {}): Promise<ListNpmPackagesResponse> {
    return this.request<ListNpmPackagesResponse>("GET", "/v1/{parent}/npmPackages", {
      pathParams: { parent },
      query: { ...opts },
    });
  }

  // ---- artifact uploads and imports ---------------------------------------

  /**
   * `POST /v1/{parent}/aptArtifacts:create` - Directly uploads an Apt artifact.
   * Spec operationId: `artifactregistry.projects.locations.repositories.aptArtifacts.upload`.
   */
  uploadAptArtifact(parent: string, body: UploadBody, opts: PlainOptions = {}): Promise<UploadAptArtifactMediaResponse> {
    return this.request<UploadAptArtifactMediaResponse>("POST", "/v1/{parent}/aptArtifacts:create", {
      pathParams: { parent },
      query: { ...opts },
      body,
      contentType: "application/octet-stream",
    });
  }

  /**
   * `POST /v1/{parent}/aptArtifacts:import` - Imports Apt artifacts.
   * Spec operationId: `artifactregistry.projects.locations.repositories.aptArtifacts.import`.
   */
  importAptArtifacts(parent: string, body: ImportAptArtifactsRequest, opts: PlainOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/aptArtifacts:import", {
      pathParams: { parent },
      query: { ...opts },
      body,
    });
  }

  /**
   * `POST /v1/{parent}/goModules:create` - Directly uploads a Go module.
   * Spec operationId: `artifactregistry.projects.locations.repositories.goModules.upload`.
   */
  uploadGoModule(parent: string, body: UploadBody, opts: PlainOptions = {}): Promise<UploadGoModuleMediaResponse> {
    return this.request<UploadGoModuleMediaResponse>("POST", "/v1/{parent}/goModules:create", {
      pathParams: { parent },
      query: { ...opts },
      body,
      contentType: "application/octet-stream",
    });
  }

  /**
   * `POST /v1/{parent}/googetArtifacts:create` - Directly uploads a GooGet artifact.
   * Spec operationId: `artifactregistry.projects.locations.repositories.googetArtifacts.upload`.
   */
  uploadGoogetArtifact(
    parent: string,
    body: UploadBody,
    opts: PlainOptions = {}
  ): Promise<UploadGoogetArtifactMediaResponse> {
    return this.request<UploadGoogetArtifactMediaResponse>("POST", "/v1/{parent}/googetArtifacts:create", {
      pathParams: { parent },
      query: { ...opts },
      body,
      contentType: "application/octet-stream",
    });
  }

  /**
   * `POST /v1/{parent}/googetArtifacts:import` - Imports GooGet artifacts.
   * Spec operationId: `artifactregistry.projects.locations.repositories.googetArtifacts.import`.
   */
  importGoogetArtifacts(
    parent: string,
    body: ImportGoogetArtifactsRequest,
    opts: PlainOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/googetArtifacts:import", {
      pathParams: { parent },
      query: { ...opts },
      body,
    });
  }

  /**
   * `POST /v1/{parent}/kfpArtifacts:create` - Directly uploads a KFP artifact.
   * Spec operationId: `artifactregistry.projects.locations.repositories.kfpArtifacts.upload`.
   */
  uploadKfpArtifact(
    parent: string,
    body: UploadKfpArtifactRequest | UploadBody,
    opts: PlainOptions = {}
  ): Promise<UploadKfpArtifactMediaResponse> {
    const binary = typeof body === "string" || isBinaryBody(body);
    return this.request<UploadKfpArtifactMediaResponse>("POST", "/v1/{parent}/kfpArtifacts:create", {
      pathParams: { parent },
      query: { ...opts },
      body,
      contentType: binary ? "application/octet-stream" : "application/json",
    });
  }

  /**
   * `POST /v1/{parent}/yumArtifacts:create` - Directly uploads a Yum artifact.
   * Spec operationId: `artifactregistry.projects.locations.repositories.yumArtifacts.upload`.
   */
  uploadYumArtifact(parent: string, body: UploadBody, opts: PlainOptions = {}): Promise<UploadYumArtifactMediaResponse> {
    return this.request<UploadYumArtifactMediaResponse>("POST", "/v1/{parent}/yumArtifacts:create", {
      pathParams: { parent },
      query: { ...opts },
      body,
      contentType: "application/octet-stream",
    });
  }

  /**
   * `POST /v1/{parent}/yumArtifacts:import` - Imports Yum (RPM) artifacts.
   * Spec operationId: `artifactregistry.projects.locations.repositories.yumArtifacts.import`.
   */
  importYumArtifacts(parent: string, body: ImportYumArtifactsRequest, opts: PlainOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/yumArtifacts:import", {
      pathParams: { parent },
      query: { ...opts },
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /**
   * `GET /v1/{resource}:getIamPolicy` - Gets the IAM policy for a given resource.
   * Spec operationId: `artifactregistry.projects.locations.repositories.getIamPolicy`.
   */
  getIamPolicy(resource: string, opts: GetIamPolicyOptions = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: { ...opts },
    });
  }

  /**
   * `POST /v1/{resource}:setIamPolicy` - Updates the IAM policy for a given resource.
   * Spec operationId: `artifactregistry.projects.locations.repositories.setIamPolicy`.
   */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, opts: PlainOptions = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: { ...opts },
      body,
    });
  }

  /**
   * `POST /v1/{resource}:testIamPermissions` - Tests if the caller has a list of permissions.
   * Spec operationId: `artifactregistry.projects.locations.repositories.testIamPermissions`.
   */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    opts: PlainOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: { ...opts },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "deleteVersion" },
  { method: "GET", path: "/v1/{name}", operationId: "getPythonPackage" },
  { method: "PATCH", path: "/v1/{name}", operationId: "updateTag" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "listLocations" },
  { method: "POST", path: "/v1/{parent}/aptArtifacts:create", operationId: "uploadAptArtifact" },
  { method: "POST", path: "/v1/{parent}/aptArtifacts:import", operationId: "importAptArtifacts" },
  { method: "GET", path: "/v1/{parent}/dockerImages", operationId: "listDockerImages" },
  { method: "GET", path: "/v1/{parent}/files", operationId: "listFiles" },
  { method: "POST", path: "/v1/{parent}/goModules:create", operationId: "uploadGoModule" },
  { method: "POST", path: "/v1/{parent}/googetArtifacts:create", operationId: "uploadGoogetArtifact" },
  { method: "POST", path: "/v1/{parent}/googetArtifacts:import", operationId: "importGoogetArtifacts" },
  { method: "POST", path: "/v1/{parent}/kfpArtifacts:create", operationId: "uploadKfpArtifact" },
  { method: "GET", path: "/v1/{parent}/mavenArtifacts", operationId: "listMavenArtifacts" },
  { method: "GET", path: "/v1/{parent}/npmPackages", operationId: "listNpmPackages" },
  { method: "GET", path: "/v1/{parent}/packages", operationId: "listPackages" },
  { method: "GET", path: "/v1/{parent}/pythonPackages", operationId: "listPythonPackages" },
  { method: "GET", path: "/v1/{parent}/repositories", operationId: "listRepositories" },
  { method: "POST", path: "/v1/{parent}/repositories", operationId: "createRepository" },
  { method: "GET", path: "/v1/{parent}/tags", operationId: "listTags" },
  { method: "POST", path: "/v1/{parent}/tags", operationId: "createTag" },
  { method: "GET", path: "/v1/{parent}/versions", operationId: "listVersions" },
  { method: "POST", path: "/v1/{parent}/versions:batchDelete", operationId: "batchDeleteVersions" },
  { method: "POST", path: "/v1/{parent}/yumArtifacts:create", operationId: "uploadYumArtifact" },
  { method: "POST", path: "/v1/{parent}/yumArtifacts:import", operationId: "importYumArtifacts" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "testIamPermissions" },
];
