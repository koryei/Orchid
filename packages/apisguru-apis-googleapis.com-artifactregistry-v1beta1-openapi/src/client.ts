/**
 * Zero-dependency TypeScript SDK for the Artifact Registry API v1beta1
 * (`apisguru-apis-googleapis.com-artifactregistry-v1beta1-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "artifactregistry.projects.locations.repositories.packages.versions.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "artifactregistry.projects.locations.repositories.packages.versions.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "artifactregistry.projects.locations.repositories.packages.tags.patch",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}/locations",
    operationId: "artifactregistry.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/files",
    operationId: "artifactregistry.projects.locations.repositories.files.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/packages",
    operationId: "artifactregistry.projects.locations.repositories.packages.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/repositories",
    operationId: "artifactregistry.projects.locations.repositories.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/repositories",
    operationId: "artifactregistry.projects.locations.repositories.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/tags",
    operationId: "artifactregistry.projects.locations.repositories.packages.tags.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/tags",
    operationId: "artifactregistry.projects.locations.repositories.packages.tags.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/versions",
    operationId: "artifactregistry.projects.locations.repositories.packages.versions.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "artifactregistry.projects.locations.repositories.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "artifactregistry.projects.locations.repositories.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "artifactregistry.projects.locations.repositories.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with free-form keys, used for unmodelled Google payloads. */
export type JsonMap = Record<string, unknown>;

/** A hash of file content. */
export interface Hash {
  type?: "HASH_TYPE_UNSPECIFIED" | "SHA256" | "MD5";
  value?: string;
}

/** Files store content that is potentially associated with packages or versions. */
export interface FileEntry {
  name?: string;
  owner?: string;
  sizeBytes?: string;
  hashes?: Hash[];
  createTime?: string;
  updateTime?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonMap;
}

/** Packages are named collections of versions. */
export interface PackageEntry {
  name?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
}

/** A Repository for storing artifacts with a specific format. */
export interface Repository {
  name?: string;
  description?: string;
  format?:
    | "FORMAT_UNSPECIFIED"
    | "DOCKER"
    | "MAVEN"
    | "NPM"
    | "APT"
    | "YUM"
    | "GOOGET"
    | "PYTHON";
  kmsKeyName?: string;
  labels?: Record<string, string>;
  sizeBytes?: string;
  satisfiesPzs?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** Tags point to a version and represent an alternative name for it. */
export interface Tag {
  name?: string;
  version?: string;
}

/** The body of a version resource. */
export interface Version {
  name?: string;
  description?: string;
  relatedTags?: Tag[];
  createTime?: string;
  updateTime?: string;
}

/** The `Status` type defines a logical error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonMap[];
}

/** This resource represents a long-running operation. */
export interface Operation {
  name?: string;
  metadata?: JsonMap;
  done?: boolean;
  error?: Status;
  response?: JsonMap;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Represents a textual expression in the Common Expression Language. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** Request message for the `SetIamPolicy` method. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request message for the `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for the `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** The response from listing files. */
export interface ListFilesResponse {
  files?: FileEntry[];
  nextPageToken?: string;
}

/** The response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** The response from listing packages. */
export interface ListPackagesResponse {
  packages?: PackageEntry[];
  nextPageToken?: string;
}

/** The response from listing repositories. */
export interface ListRepositoriesResponse {
  repositories?: Repository[];
  nextPageToken?: string;
}

/** The response from listing tags. */
export interface ListTagsResponse {
  tags?: Tag[];
  nextPageToken?: string;
}

/** The response from listing versions. */
export interface ListVersionsResponse {
  versions?: Version[];
  nextPageToken?: string;
}

/** Common Google API system query parameters. */
export interface SystemParams {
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

/** Constructor options for {@link ArtifactRegistryClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://artifactregistry.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/g, "/");
}

/**
 * Typed client for the Artifact Registry API v1beta1.
 *
 * @example
 * const client = new ArtifactRegistryClient({ accessToken: token });
 * const repos = await client.listRepositories({ parent: "projects/p1/locations/us" });
 */
export class ArtifactRegistryClient {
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = template.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      if (value.includes("..")) {
        throw new Error("Path traversal segment rejected");
      }
      return encodeSegment(value);
    });
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta1/{name}/locations` — lists supported locations. */
  async listLocations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string } & SystemParams,
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    const { name, filter, pageSize, pageToken, ...system } = params;
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1beta1/{name}/locations",
      { name },
      { filter, pageSize, pageToken, ...system },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/repositories` — lists repositories. */
  async listRepositories(
    params: { parent: string; pageSize?: number; pageToken?: string } & SystemParams,
    options: RequestOptions = {}
  ): Promise<ListRepositoriesResponse> {
    const { parent, pageSize, pageToken, ...system } = params;
    return this.request<ListRepositoriesResponse>(
      "GET",
      "/v1beta1/{parent}/repositories",
      { parent },
      { pageSize, pageToken, ...system },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/repositories` — creates a repository. */
  async createRepository(
    params: { parent: string; repositoryId?: string; body?: Repository } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { parent, repositoryId, body, ...system } = params;
    return this.request<Operation>(
      "POST",
      "/v1beta1/{parent}/repositories",
      { parent },
      { repositoryId, ...system },
      body ?? {},
      options
    );
  }

  /** `GET /v1beta1/{parent}/files` — lists files. */
  async listFiles(
    params: { parent: string; filter?: string; pageSize?: number; pageToken?: string } & SystemParams,
    options: RequestOptions = {}
  ): Promise<ListFilesResponse> {
    const { parent, filter, pageSize, pageToken, ...system } = params;
    return this.request<ListFilesResponse>(
      "GET",
      "/v1beta1/{parent}/files",
      { parent },
      { filter, pageSize, pageToken, ...system },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/packages` — lists packages. */
  async listPackages(
    params: { parent: string; pageSize?: number; pageToken?: string } & SystemParams,
    options: RequestOptions = {}
  ): Promise<ListPackagesResponse> {
    const { parent, pageSize, pageToken, ...system } = params;
    return this.request<ListPackagesResponse>(
      "GET",
      "/v1beta1/{parent}/packages",
      { parent },
      { pageSize, pageToken, ...system },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/versions` — lists versions. */
  async listVersions(
    params: {
      parent: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
      view?: "VERSION_VIEW_UNSPECIFIED" | "BASIC" | "FULL";
    } & SystemParams,
    options: RequestOptions = {}
  ): Promise<ListVersionsResponse> {
    const { parent, orderBy, pageSize, pageToken, view, ...system } = params;
    return this.request<ListVersionsResponse>(
      "GET",
      "/v1beta1/{parent}/versions",
      { parent },
      { orderBy, pageSize, pageToken, view, ...system },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/tags` — lists tags. */
  async listTags(
    params: { parent: string; filter?: string; pageSize?: number; pageToken?: string } & SystemParams,
    options: RequestOptions = {}
  ): Promise<ListTagsResponse> {
    const { parent, filter, pageSize, pageToken, ...system } = params;
    return this.request<ListTagsResponse>(
      "GET",
      "/v1beta1/{parent}/tags",
      { parent },
      { filter, pageSize, pageToken, ...system },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/tags` — creates a tag. */
  async createTag(
    params: { parent: string; tagId?: string; body?: Tag } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Tag> {
    const { parent, tagId, body, ...system } = params;
    return this.request<Tag>(
      "POST",
      "/v1beta1/{parent}/tags",
      { parent },
      { tagId, ...system },
      body ?? {},
      options
    );
  }

  /** `DELETE /v1beta1/{name}` — deletes a version and all of its content. */
  async deleteVersion(
    params: { name: string; force?: boolean } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { name, force, ...system } = params;
    return this.request<Operation>(
      "DELETE",
      "/v1beta1/{name}",
      { name },
      { force, ...system },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}` — gets a version. */
  async getVersion(
    params: { name: string; view?: "VERSION_VIEW_UNSPECIFIED" | "BASIC" | "FULL" } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Version> {
    const { name, view, ...system } = params;
    return this.request<Version>("GET", "/v1beta1/{name}", { name }, { view, ...system }, undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — updates a tag. */
  async patchTag(
    params: { name: string; updateMask?: string; body?: Tag } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Tag> {
    const { name, updateMask, body, ...system } = params;
    return this.request<Tag>(
      "PATCH",
      "/v1beta1/{name}",
      { name },
      { updateMask, ...system },
      body ?? {},
      options
    );
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  async getIamPolicy(
    params: { resource: string; "options.requestedPolicyVersion"?: number } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Policy> {
    const { resource, ...query } = params;
    return this.request<Policy>(
      "GET",
      "/v1beta1/{resource}:getIamPolicy",
      { resource },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — updates the IAM policy for a resource. */
  async setIamPolicy(
    params: { resource: string; body?: SetIamPolicyRequest } & SystemParams,
    options: RequestOptions = {}
  ): Promise<Policy> {
    const { resource, body, ...system } = params;
    return this.request<Policy>(
      "POST",
      "/v1beta1/{resource}:setIamPolicy",
      { resource },
      system,
      body ?? {},
      options
    );
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — tests caller permissions on a resource. */
  async testIamPermissions(
    params: { resource: string; body?: TestIamPermissionsRequest } & SystemParams,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    const { resource, body, ...system } = params;
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      system,
      body ?? {},
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: object | undefined,
    options: RequestOptions
  ): Promise<T> {
    const mergedQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && mergedQuery.key === undefined) {
      mergedQuery.key = this.apiKey;
    }
    const url = this.buildUrl(template, pathParams, mergedQuery);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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

/** Convenience factory mirroring `new ArtifactRegistryClient(options)`. */
export function createClient(options: ClientOptions = {}): ArtifactRegistryClient {
  return new ArtifactRegistryClient(options);
}
