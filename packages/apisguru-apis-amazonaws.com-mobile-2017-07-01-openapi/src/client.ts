/**
 * Zero-dependency TypeScript SDK for the AWS Mobile API (2017-07-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-mobile-2017-07-01-openapi.json`.
 */
import { buildPath, resolveSameOrigin, type QueryValue } from "./url";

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

/** Configuration for {@link MobileClient}. */
export interface MobileClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MobileApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MobileApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default AWS Mobile endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://mobile.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Timestamp serialized as an ISO-8601 date-time string. */
export type Timestamp = string;
/** Synchronization state for a project. */
export type ProjectState = "NORMAL" | "SYNCING" | "IMPORTING";
/** Developer desktop or target mobile app or website platform. */
export type Platform = "OSX" | "WINDOWS" | "LINUX" | "OBJC" | "SWIFT" | "ANDROID" | "JAVASCRIPT";

/** Key-value attribute pairs attached to a resource. */
export interface Attributes {
  [key: string]: string;
}

/** An AWS resource associated with a project. */
export interface Resource {
  type?: string;
  name?: string;
  arn?: string;
  feature?: string;
  attributes?: Attributes;
}

/** Detailed information about an AWS Mobile Hub project. */
export interface ProjectDetails {
  name?: string;
  projectId?: string;
  region?: string;
  state?: ProjectState;
  createdDate?: Timestamp;
  lastUpdatedDate?: Timestamp;
  consoleUrl?: string;
  resources?: Resource[];
}

/** Summary information about an AWS Mobile Hub project. */
export interface ProjectSummary {
  name?: string;
  projectId?: string;
}

/** The details of a downloadable bundle. */
export interface BundleDetails {
  bundleId?: string;
  title?: string;
  version?: string;
  description?: string;
  iconUrl?: string;
  availablePlatforms?: Platform[];
}

export interface CreateProjectRequest {
  /** ZIP or YAML file which contains the configuration for the project. */
  contents?: string;
  /** Name of the project. */
  name?: string;
  /** Default region where project resources should be created. */
  region?: string;
  /** Unique identifier for an exported snapshot of project configuration. */
  snapshotId?: string;
}

export interface CreateProjectResponse {
  details?: ProjectDetails;
}

export interface ListProjectsRequest {
  /** Maximum number of records to list in a single response. */
  maxResults?: number;
  /** Pagination token. */
  nextToken?: string;
}

export interface ListProjectsResponse {
  projects?: ProjectSummary[];
  nextToken?: string;
}

export interface DeleteProjectRequest {
  /** Unique project identifier. */
  projectId: string;
}

export interface DeleteProjectResponse {
  deletedResources?: Resource[];
  orphanedResources?: Resource[];
}

export interface DescribeBundleRequest {
  /** Unique bundle identifier. */
  bundleId: string;
}

export interface DescribeBundleResponse {
  details?: BundleDetails;
}

export interface ExportBundleRequest {
  /** Unique bundle identifier. */
  bundleId: string;
  /** Unique project identifier. */
  projectId?: string;
  /** Developer desktop or target application platform. */
  platform?: Platform;
}

export interface ExportBundleResponse {
  downloadUrl?: string;
}

export interface DescribeProjectRequest {
  /** Unique project identifier. */
  projectId: string;
  /** Synchronize information from other AWS services before describing. */
  syncFromResources?: boolean;
}

export interface DescribeProjectResponse {
  details?: ProjectDetails;
}

export interface ExportProjectRequest {
  /** Unique project identifier. */
  projectId: string;
}

export interface ExportProjectResponse {
  downloadUrl?: string;
  shareUrl?: string;
  snapshotId?: string;
}

export interface ListBundlesRequest {
  /** Maximum number of records to list in a single response. */
  maxResults?: number;
  /** Pagination token. */
  nextToken?: string;
}

export interface ListBundlesResponse {
  bundleList?: BundleDetails[];
  nextToken?: string;
}

export interface UpdateProjectRequest {
  /** Unique project identifier. */
  projectId: string;
  /** ZIP or YAML file which contains project configuration to be updated. */
  contents?: string;
}

export interface UpdateProjectResponse {
  details?: ProjectDetails;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "GET", path: "/projects", operationId: "ListProjects" },
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/bundles/{bundleId}", operationId: "DescribeBundle" },
  { method: "POST", path: "/bundles/{bundleId}", operationId: "ExportBundle" },
  { method: "GET", path: "/project#projectId", operationId: "DescribeProject" },
  { method: "POST", path: "/exports/{projectId}", operationId: "ExportProject" },
  { method: "GET", path: "/bundles", operationId: "ListBundles" },
  { method: "POST", path: "/update#projectId", operationId: "UpdateProject" },
];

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Mobile Hub API.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so each endpoint method stays a thin typed wrapper.
 */
export class MobileClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MobileClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mobile.${region}.amazonaws.com`).replace(/\/+$/, "");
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
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = resolveSameOrigin(this.baseUrl, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
        throw new MobileApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MobileApiError) {
          throw error;
        }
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

  /** Creates an AWS Mobile Hub project. */
  createProject(
    input: CreateProjectRequest,
    options?: RequestOptions
  ): Promise<CreateProjectResponse> {
    return this.request<CreateProjectResponse>(
      "CreateProject",
      "POST",
      buildPath("/projects", {}, { name: input.name, region: input.region, snapshotId: input.snapshotId }),
      { contents: input.contents },
      options
    );
  }

  /** Lists projects in AWS Mobile Hub. */
  listProjects(
    input: ListProjectsRequest = {},
    options?: RequestOptions
  ): Promise<ListProjectsResponse> {
    return this.request<ListProjectsResponse>(
      "ListProjects",
      "GET",
      buildPath("/projects", {}, { maxResults: input.maxResults, nextToken: input.nextToken }),
      undefined,
      options
    );
  }

  /** Deletes a project in AWS Mobile Hub. */
  deleteProject(
    input: DeleteProjectRequest,
    options?: RequestOptions
  ): Promise<DeleteProjectResponse> {
    return this.request<DeleteProjectResponse>(
      "DeleteProject",
      "DELETE",
      buildPath("/projects/{projectId}", { projectId: input.projectId }),
      undefined,
      options
    );
  }

  /** Gets the bundle details for the requested bundle id. */
  describeBundle(
    input: DescribeBundleRequest,
    options?: RequestOptions
  ): Promise<DescribeBundleResponse> {
    return this.request<DescribeBundleResponse>(
      "DescribeBundle",
      "GET",
      buildPath("/bundles/{bundleId}", { bundleId: input.bundleId }),
      undefined,
      options
    );
  }

  /** Generates customized SDK and/or tool packages for a bundle. */
  exportBundle(
    input: ExportBundleRequest,
    options?: RequestOptions
  ): Promise<ExportBundleResponse> {
    return this.request<ExportBundleResponse>(
      "ExportBundle",
      "POST",
      buildPath(
        "/bundles/{bundleId}",
        { bundleId: input.bundleId },
        { projectId: input.projectId, platform: input.platform }
      ),
      {},
      options
    );
  }

  /** Gets details about a project in AWS Mobile Hub. */
  describeProject(
    input: DescribeProjectRequest,
    options?: RequestOptions
  ): Promise<DescribeProjectResponse> {
    const query: Record<string, QueryValue> = {
      projectId: input.projectId,
      syncFromResources: input.syncFromResources,
    };
    return this.request<DescribeProjectResponse>(
      "DescribeProject",
      "GET",
      buildPath("/project#projectId", {}, query),
      undefined,
      options
    );
  }

  /** Exports project configuration to a shareable snapshot. */
  exportProject(
    input: ExportProjectRequest,
    options?: RequestOptions
  ): Promise<ExportProjectResponse> {
    return this.request<ExportProjectResponse>(
      "ExportProject",
      "POST",
      buildPath("/exports/{projectId}", { projectId: input.projectId }),
      {},
      options
    );
  }

  /** Lists all available bundles. */
  listBundles(input: ListBundlesRequest = {}, options?: RequestOptions): Promise<ListBundlesResponse> {
    return this.request<ListBundlesResponse>(
      "ListBundles",
      "GET",
      buildPath("/bundles", {}, { maxResults: input.maxResults, nextToken: input.nextToken }),
      undefined,
      options
    );
  }

  /** Updates an existing project. */
  updateProject(
    input: UpdateProjectRequest,
    options?: RequestOptions
  ): Promise<UpdateProjectResponse> {
    return this.request<UpdateProjectResponse>(
      "UpdateProject",
      "POST",
      buildPath("/update#projectId", {}, { projectId: input.projectId }),
      { contents: input.contents },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MobileClientConfig = {}): MobileClient {
  return new MobileClient(config);
}
