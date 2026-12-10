/**
 * Zero-dependency TypeScript SDK for the Google Migration Center API (v1alpha1).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Free-form JSON object as returned by the Google API surface. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters accepted by a call. */
export interface QueryParams {
  [key: string]: string | number | boolean | undefined;
}

/** Extra options shared by every operation call. */
export interface CallOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MigrationCenterClient}. */
export interface MigrationCenterClientConfig {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MigrationCenterApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MigrationCenterApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://migrationcenter.googleapis.com";

/** A long-running operation returned by mutating endpoints. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** google.rpc.Status error payload. */
export interface Status extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** Generic empty response. */
export interface Empty extends JsonObject {}

/** A Google Cloud location. */
export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response of the locations listing endpoint. */
export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of the operations listing endpoint. */
export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A group of assets. */
export interface Group extends JsonObject {
  name?: string;
  displayName?: string;
  description?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** A source of asset information. */
export interface Source extends JsonObject {
  name?: string;
  displayName?: string;
  description?: string;
  priority?: number;
  type?: string;
  state?: string;
  isManaged?: boolean;
  errorFrameCount?: number;
  pendingFrameCount?: number;
  createTime?: string;
  updateTime?: string;
}

/** An asset discovered in the customer environment. */
export interface Asset extends JsonObject {
  name?: string;
  assignedGroups?: string[];
  attributes?: Record<string, string>;
  labels?: Record<string, string>;
  sources?: string[];
  hidden?: boolean;
  hideReason?: string;
  createTime?: string;
  updateTime?: string;
  hideTime?: string;
}

/** A frame reported by a source. */
export interface AssetFrame extends JsonObject {
  attributes?: Record<string, string>;
  labels?: Record<string, string>;
  reportTime?: string;
  traceToken?: string;
  performanceSamples?: JsonObject[];
}

/** Collection of frame data. */
export interface Frames extends JsonObject {
  framesData?: AssetFrame[];
}

/** An error frame of a source. */
export interface ErrorFrame extends JsonObject {
  name?: string;
  originalFrame?: AssetFrame;
  violations?: JsonObject[];
  ingestionTime?: string;
}

/** An import job. */
export interface ImportJob extends JsonObject {
  name?: string;
  displayName?: string;
  assetSource?: string;
  state?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  completeTime?: string;
}

/** A payload file of an import job. */
export interface ImportDataFile extends JsonObject {
  name?: string;
  displayName?: string;
  format?: string;
  state?: string;
  createTime?: string;
  uploadFileInfo?: JsonObject;
}

/** A preference set. */
export interface PreferenceSet extends JsonObject {
  name?: string;
  displayName?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
  virtualMachinePreferences?: JsonObject;
}

/** A report configuration. */
export interface ReportConfig extends JsonObject {
  name?: string;
  displayName?: string;
  description?: string;
  groupPreferencesetAssignments?: JsonObject[];
  createTime?: string;
  updateTime?: string;
}

/** A rendered report. */
export interface Report extends JsonObject {
  name?: string;
  displayName?: string;
  description?: string;
  type?: string;
  state?: string;
  summary?: JsonObject;
  createTime?: string;
  updateTime?: string;
}

/** A list of asset identifiers. */
export interface AssetList extends JsonObject {
  assetIds?: string[];
}

/** Request body for `groups:addAssets`. */
export interface AddAssetsToGroupRequest extends JsonObject {
  assets?: AssetList;
  allowExisting?: boolean;
  requestId?: string;
}

/** Request body for `groups:removeAssets`. */
export interface RemoveAssetsFromGroupRequest extends JsonObject {
  assets?: AssetList;
  allowMissing?: boolean;
  requestId?: string;
}

/** Request body for `operations:cancel`. */
export interface CancelOperationRequest extends JsonObject {
  name?: string;
}

/** Request body for `importJobs:run`. */
export interface RunImportJobRequest extends JsonObject {
  requestId?: string;
}

/** Request body for `importJobs:validate`. */
export interface ValidateImportJobRequest extends JsonObject {
  requestId?: string;
}

/** Request body for `assets:aggregateValues`. */
export interface AggregateAssetsValuesRequest extends JsonObject {
  aggregations?: JsonObject[];
  filter?: string;
  showHidden?: boolean;
}

/** Response of `assets:aggregateValues`. */
export interface AggregateAssetsValuesResponse extends JsonObject {
  results?: JsonObject[];
}

/** Request body for `assets:batchDelete`. */
export interface BatchDeleteAssetsRequest extends JsonObject {
  names?: string[];
  allowMissing?: boolean;
}

/** Request body for `assets:batchUpdate`. */
export interface BatchUpdateAssetsRequest extends JsonObject {
  requests?: JsonObject[];
}

/** Response of `assets:batchUpdate`. */
export interface BatchUpdateAssetsResponse extends JsonObject {
  assets?: Asset[];
}

/** Response of `assets:reportAssetFrames`. */
export interface ReportAssetFramesResponse extends JsonObject {}

/** Response listing assets. */
export interface ListAssetsResponse extends JsonObject {
  assets?: Asset[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing groups. */
export interface ListGroupsResponse extends JsonObject {
  groups?: Group[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing sources. */
export interface ListSourcesResponse extends JsonObject {
  sources?: Source[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing error frames. */
export interface ListErrorFramesResponse extends JsonObject {
  errorFrames?: ErrorFrame[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing import jobs. */
export interface ListImportJobsResponse extends JsonObject {
  importJobs?: ImportJob[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing import data files. */
export interface ListImportDataFilesResponse extends JsonObject {
  importDataFiles?: ImportDataFile[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing preference sets. */
export interface ListPreferenceSetsResponse extends JsonObject {
  preferenceSets?: PreferenceSet[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing report configurations. */
export interface ListReportConfigsResponse extends JsonObject {
  reportConfigs?: ReportConfig[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response listing reports. */
export interface ListReportsResponse extends JsonObject {
  reports?: Report[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/v1alpha1/{group}:addAssets",
    operationId: "migrationcenter.projects.locations.groups.addAssets",
  },
  {
    method: "POST",
    path: "/v1alpha1/{group}:removeAssets",
    operationId: "migrationcenter.projects.locations.groups.removeAssets",
  },
  {
    method: "DELETE",
    path: "/v1alpha1/{name}",
    operationId: "migrationcenter.projects.locations.sources.delete",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}",
    operationId: "migrationcenter.projects.locations.sources.errorFrames.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha1/{name}",
    operationId: "migrationcenter.projects.locations.sources.patch",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}/locations",
    operationId: "migrationcenter.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}/operations",
    operationId: "migrationcenter.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{name}:cancel",
    operationId: "migrationcenter.projects.locations.operations.cancel",
  },
  {
    method: "POST",
    path: "/v1alpha1/{name}:run",
    operationId: "migrationcenter.projects.locations.importJobs.run",
  },
  {
    method: "POST",
    path: "/v1alpha1/{name}:validate",
    operationId: "migrationcenter.projects.locations.importJobs.validate",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/assets",
    operationId: "migrationcenter.projects.locations.assets.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/assets:aggregateValues",
    operationId: "migrationcenter.projects.locations.assets.aggregateValues",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/assets:batchDelete",
    operationId: "migrationcenter.projects.locations.assets.batchDelete",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/assets:batchUpdate",
    operationId: "migrationcenter.projects.locations.assets.batchUpdate",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/assets:reportAssetFrames",
    operationId: "migrationcenter.projects.locations.assets.reportAssetFrames",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/errorFrames",
    operationId: "migrationcenter.projects.locations.sources.errorFrames.list",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/groups",
    operationId: "migrationcenter.projects.locations.groups.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/groups",
    operationId: "migrationcenter.projects.locations.groups.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/importDataFiles",
    operationId: "migrationcenter.projects.locations.importJobs.importDataFiles.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/importDataFiles",
    operationId: "migrationcenter.projects.locations.importJobs.importDataFiles.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/importJobs",
    operationId: "migrationcenter.projects.locations.importJobs.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/importJobs",
    operationId: "migrationcenter.projects.locations.importJobs.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/preferenceSets",
    operationId: "migrationcenter.projects.locations.preferenceSets.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/preferenceSets",
    operationId: "migrationcenter.projects.locations.preferenceSets.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/reportConfigs",
    operationId: "migrationcenter.projects.locations.reportConfigs.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/reportConfigs",
    operationId: "migrationcenter.projects.locations.reportConfigs.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/reports",
    operationId: "migrationcenter.projects.locations.reportConfigs.reports.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/reports",
    operationId: "migrationcenter.projects.locations.reportConfigs.reports.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/sources",
    operationId: "migrationcenter.projects.locations.sources.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/sources",
    operationId: "migrationcenter.projects.locations.sources.create",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];
export type OperationId = SdkEndpoint["operationId"];

/** Typed parameters per operation: path parameters plus optional query/body. */
export interface OperationParamMap {
  "migrationcenter.projects.locations.groups.addAssets": { group: string } & CallOptions;
  "migrationcenter.projects.locations.groups.removeAssets": { group: string } & CallOptions;
  "migrationcenter.projects.locations.sources.delete": { name: string } & CallOptions;
  "migrationcenter.projects.locations.sources.errorFrames.get": { name: string } & CallOptions;
  "migrationcenter.projects.locations.sources.patch": { name: string } & CallOptions;
  "migrationcenter.projects.locations.list": { name: string } & CallOptions;
  "migrationcenter.projects.locations.operations.list": { name: string } & CallOptions;
  "migrationcenter.projects.locations.operations.cancel": { name: string } & CallOptions;
  "migrationcenter.projects.locations.importJobs.run": { name: string } & CallOptions;
  "migrationcenter.projects.locations.importJobs.validate": { name: string } & CallOptions;
  "migrationcenter.projects.locations.assets.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.assets.aggregateValues": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.assets.batchDelete": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.assets.batchUpdate": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.assets.reportAssetFrames": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.sources.errorFrames.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.groups.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.groups.create": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.importJobs.importDataFiles.list": {
    parent: string;
  } & CallOptions;
  "migrationcenter.projects.locations.importJobs.importDataFiles.create": {
    parent: string;
  } & CallOptions;
  "migrationcenter.projects.locations.importJobs.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.importJobs.create": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.preferenceSets.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.preferenceSets.create": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.reportConfigs.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.reportConfigs.create": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.reportConfigs.reports.list": {
    parent: string;
  } & CallOptions;
  "migrationcenter.projects.locations.reportConfigs.reports.create": {
    parent: string;
  } & CallOptions;
  "migrationcenter.projects.locations.sources.list": { parent: string } & CallOptions;
  "migrationcenter.projects.locations.sources.create": { parent: string } & CallOptions;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const BODYLESS_METHODS = new Set(["GET", "DELETE", "HEAD"]);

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
 * Encodes a resource name for use inside a URL path.
 *
 * Google resource names are slash-separated ("projects/p/locations/l"), so the
 * separators are preserved while every other character is percent-encoded.
 * Dot segments are rejected to keep path traversal impossible.
 */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error("Refusing to send a path containing dot segments");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, values: Record<string, unknown>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

function buildQuery(query: QueryParams | undefined): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

const ENDPOINTS_BY_ID: Map<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/**
 * Client for the Google Migration Center API v1alpha1.
 *
 * Every OpenAPI operation is reachable through {@link MigrationCenterClient.call}
 * using its spec `operationId`; transport concerns (auth, timeouts, aborts and
 * retries with backoff) live in one place.
 */
export class MigrationCenterClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly apiKey: string | undefined;

  constructor(config: MigrationCenterClientConfig = {}) {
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

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Executes one OpenAPI operation by its spec `operationId`. */
  async call<K extends OperationId>(
    operationId: K,
    params: OperationParamMap[K]
  ): Promise<JsonObject> {
    const endpoint = ENDPOINTS_BY_ID.get(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const raw = params as unknown as Record<string, unknown>;
    const query = raw.query as QueryParams | undefined;
    const body = raw.body;
    const headers = raw.headers as Record<string, string> | undefined;
    const signal = raw.signal as AbortSignal | undefined;

    const path = fillPath(endpoint.path, raw);
    const search = buildQuery(this.apiKey === undefined ? query : { key: this.apiKey, ...query });
    const url = this.buildUrl(`${path}${search}`);
    const payload =
      body === undefined || BODYLESS_METHODS.has(endpoint.method) ? undefined : JSON.stringify(body);
    const external = signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const requestHeaders = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          requestHeaders.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers: requestHeaders,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (parsed ?? {}) as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MigrationCenterApiError(
          `HTTP ${response.status} for ${endpoint.method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MigrationCenterApiError) {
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
}

/** Creates a client with the given configuration. */
export function createClient(config: MigrationCenterClientConfig = {}): MigrationCenterClient {
  return new MigrationCenterClient(config);
}
