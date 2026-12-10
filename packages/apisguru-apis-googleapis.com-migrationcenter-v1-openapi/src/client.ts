/**
 * Zero-dependency TypeScript SDK for the Migration Center API
 * (`apisguru-apis-googleapis.com-migrationcenter-v1-openapi`).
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
  { method: "POST", path: "/v1/{group}:addAssets", operationId: "migrationcenter.projects.locations.groups.addAssets" },
  { method: "POST", path: "/v1/{group}:removeAssets", operationId: "migrationcenter.projects.locations.groups.removeAssets" },
  { method: "DELETE", path: "/v1/{name}", operationId: "migrationcenter.projects.locations.sources.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "migrationcenter.projects.locations.sources.errorFrames.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "migrationcenter.projects.locations.sources.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "migrationcenter.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "migrationcenter.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "migrationcenter.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:run", operationId: "migrationcenter.projects.locations.importJobs.run" },
  { method: "POST", path: "/v1/{name}:validate", operationId: "migrationcenter.projects.locations.importJobs.validate" },
  { method: "GET", path: "/v1/{parent}/assets", operationId: "migrationcenter.projects.locations.assets.list" },
  { method: "POST", path: "/v1/{parent}/assets:aggregateValues", operationId: "migrationcenter.projects.locations.assets.aggregateValues" },
  { method: "POST", path: "/v1/{parent}/assets:batchDelete", operationId: "migrationcenter.projects.locations.assets.batchDelete" },
  { method: "POST", path: "/v1/{parent}/assets:batchUpdate", operationId: "migrationcenter.projects.locations.assets.batchUpdate" },
  { method: "POST", path: "/v1/{parent}/assets:reportAssetFrames", operationId: "migrationcenter.projects.locations.assets.reportAssetFrames" },
  { method: "GET", path: "/v1/{parent}/errorFrames", operationId: "migrationcenter.projects.locations.sources.errorFrames.list" },
  { method: "GET", path: "/v1/{parent}/groups", operationId: "migrationcenter.projects.locations.groups.list" },
  { method: "POST", path: "/v1/{parent}/groups", operationId: "migrationcenter.projects.locations.groups.create" },
  { method: "GET", path: "/v1/{parent}/importDataFiles", operationId: "migrationcenter.projects.locations.importJobs.importDataFiles.list" },
  { method: "POST", path: "/v1/{parent}/importDataFiles", operationId: "migrationcenter.projects.locations.importJobs.importDataFiles.create" },
  { method: "GET", path: "/v1/{parent}/importJobs", operationId: "migrationcenter.projects.locations.importJobs.list" },
  { method: "POST", path: "/v1/{parent}/importJobs", operationId: "migrationcenter.projects.locations.importJobs.create" },
  { method: "GET", path: "/v1/{parent}/preferenceSets", operationId: "migrationcenter.projects.locations.preferenceSets.list" },
  { method: "POST", path: "/v1/{parent}/preferenceSets", operationId: "migrationcenter.projects.locations.preferenceSets.create" },
  { method: "GET", path: "/v1/{parent}/reportConfigs", operationId: "migrationcenter.projects.locations.reportConfigs.list" },
  { method: "POST", path: "/v1/{parent}/reportConfigs", operationId: "migrationcenter.projects.locations.reportConfigs.create" },
  { method: "GET", path: "/v1/{parent}/reports", operationId: "migrationcenter.projects.locations.reportConfigs.reports.list" },
  { method: "POST", path: "/v1/{parent}/reports", operationId: "migrationcenter.projects.locations.reportConfigs.reports.create" },
  { method: "GET", path: "/v1/{parent}/sources", operationId: "migrationcenter.projects.locations.sources.list" },
  { method: "POST", path: "/v1/{parent}/sources", operationId: "migrationcenter.projects.locations.sources.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object exchanged with the Migration Center API. */
export type JsonObject = Record<string, unknown>;

/** A long-running operation resource. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: { code?: number; message?: string; details?: unknown[] };
}

/** A Google Cloud location resource. */
export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Common Google API query parameters supported by every operation. */
export type GoogleApiParams = {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

/** Parameters of `GET /v1/{parent}/assets`. */
export type ListAssetsParams = GoogleApiParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: "ASSET_VIEW_UNSPECIFIED" | "ASSET_VIEW_BASIC" | "ASSET_VIEW_FULL";
};

/** Parameters of `GET /v1/{parent}/sources`. */
export type ListSourcesParams = GoogleApiParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Parameters of `GET /v1/{parent}/groups`. */
export type ListGroupsParams = ListSourcesParams;

/** Parameters of `GET /v1/{parent}/importJobs`. */
export type ListImportJobsParams = GoogleApiParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: "IMPORT_JOB_VIEW_UNSPECIFIED" | "IMPORT_JOB_VIEW_BASIC" | "IMPORT_JOB_VIEW_FULL";
};

/** Parameters of `GET /v1/{parent}/preferenceSets`. */
export type ListPreferenceSetsParams = GoogleApiParams & {
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Parameters of `GET /v1/{parent}/reportConfigs`. */
export type ListReportConfigsParams = ListSourcesParams;

/** Parameters of `GET /v1/{parent}/reports`. */
export type ListReportsParams = GoogleApiParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: "REPORT_VIEW_UNSPECIFIED" | "REPORT_VIEW_BASIC" | "REPORT_VIEW_FULL" | "REPORT_VIEW_STANDARD";
};

/** Parameters of `GET /v1/{parent}/importDataFiles`. */
export type ListImportDataFilesParams = ListSourcesParams;

/** Parameters of `GET /v1/{parent}/errorFrames`. */
export type ListErrorFramesParams = GoogleApiParams & {
  pageSize?: number;
  pageToken?: string;
  view?: "ERROR_FRAME_VIEW_UNSPECIFIED" | "ERROR_FRAME_VIEW_BASIC" | "ERROR_FRAME_VIEW_FULL";
};

/** Parameters of `GET /v1/{name}/locations`. */
export type ListLocationsParams = GoogleApiParams & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Parameters of `GET /v1/{name}/operations`. */
export type ListOperationsParams = ListLocationsParams;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://migrationcenter.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Percent-encode a single path template value, keeping sub-path separators. */
function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Fill `{placeholder}` segments of a path template. */
function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/** Keep only scalar query values from an arbitrary params object. */
function queryRecord(query: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query) as [string, unknown][]) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Migration Center API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const page = await client.locationsList("projects/p");
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    const key = this.apiKey;
    if (key !== undefined && key !== "" && !url.searchParams.has("key")) {
      url.searchParams.set("key", key);
    }
    return url;
  }

  /** `POST /v1/{group}:addAssets` — adds assets to a group. */
  addAssets(group: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{group}:addAssets", { group }), params, body, options);
  }

  /** `POST /v1/{group}:removeAssets` — removes assets from a group. */
  removeAssets(group: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{group}:removeAssets", { group }), params, body, options);
  }

  /** `DELETE /v1/{name}` — deletes a source. */
  deleteSource(name: string, params: GoogleApiParams & { requestId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", fillPath("/v1/{name}", { name }), params, undefined, options);
  }

  /** `GET /v1/{name}` — gets the details of an error frame. */
  getErrorFrame(
    name: string,
    params: GoogleApiParams & {
      view?: "ERROR_FRAME_VIEW_UNSPECIFIED" | "ERROR_FRAME_VIEW_BASIC" | "ERROR_FRAME_VIEW_FULL" | "REPORT_VIEW_STANDARD";
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{name}", { name }), params, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates the parameters of a source. */
  updateSource(
    name: string,
    body: JsonObject,
    params: GoogleApiParams & { requestId?: string; updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", fillPath("/v1/{name}", { name }), params, body, options);
  }

  /** `GET /v1/{name}/locations` — lists supported locations. */
  locationsList(name: string, params: ListLocationsParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", fillPath("/v1/{name}/locations", { name }), params, undefined, options);
  }

  /** `GET /v1/{name}/operations` — lists long-running operations. */
  operationsList(name: string, params: ListOperationsParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", fillPath("/v1/{name}/operations", { name }), params, undefined, options);
  }

  /** `POST /v1/{name}:cancel` — cancels a long-running operation. */
  operationsCancel(name: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", fillPath("/v1/{name}:cancel", { name }), params, body, options);
  }

  /** `POST /v1/{name}:run` — runs an import job. */
  runImportJob(name: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{name}:run", { name }), params, body, options);
  }

  /** `POST /v1/{name}:validate` — validates an import job. */
  validateImportJob(name: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{name}:validate", { name }), params, body, options);
  }

  /** `GET /v1/{parent}/assets` — lists assets. */
  assetsList(parent: string, params: ListAssetsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/assets", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/assets:aggregateValues` — aggregates asset fields. */
  assetsAggregateValues(parent: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", fillPath("/v1/{parent}/assets:aggregateValues", { parent }), params, body, options);
  }

  /** `POST /v1/{parent}/assets:batchDelete` — deletes a list of assets. */
  assetsBatchDelete(parent: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", fillPath("/v1/{parent}/assets:batchDelete", { parent }), params, body, options);
  }

  /** `POST /v1/{parent}/assets:batchUpdate` — updates a list of assets. */
  assetsBatchUpdate(parent: string, body?: JsonObject, params: GoogleApiParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", fillPath("/v1/{parent}/assets:batchUpdate", { parent }), params, body, options);
  }

  /** `POST /v1/{parent}/assets:reportAssetFrames` — reports a set of frames. */
  assetsReportAssetFrames(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { source?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", fillPath("/v1/{parent}/assets:reportAssetFrames", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/errorFrames` — lists error frames of a source. */
  errorFramesList(parent: string, params: ListErrorFramesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/errorFrames", { parent }), params, undefined, options);
  }

  /** `GET /v1/{parent}/groups` — lists groups. */
  groupsList(parent: string, params: ListGroupsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/groups", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/groups` — creates a group. */
  groupsCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { groupId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/groups", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/importDataFiles` — lists import data files. */
  importDataFilesList(parent: string, params: ListImportDataFilesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/importDataFiles", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/importDataFiles` — creates an import data file. */
  importDataFilesCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { importDataFileId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/importDataFiles", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/importJobs` — lists import jobs. */
  importJobsList(parent: string, params: ListImportJobsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/importJobs", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/importJobs` — creates an import job. */
  importJobsCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { importJobId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/importJobs", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/preferenceSets` — lists preference sets. */
  preferenceSetsList(parent: string, params: ListPreferenceSetsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/preferenceSets", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/preferenceSets` — creates a preference set. */
  preferenceSetsCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { preferenceSetId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/preferenceSets", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/reportConfigs` — lists report configs. */
  reportConfigsList(parent: string, params: ListReportConfigsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/reportConfigs", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/reportConfigs` — creates a report config. */
  reportConfigsCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { reportConfigId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/reportConfigs", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/reports` — lists reports. */
  reportsList(parent: string, params: ListReportsParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/reports", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/reports` — creates a report. */
  reportsCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { reportId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/reports", { parent }), params, body, options);
  }

  /** `GET /v1/{parent}/sources` — lists sources. */
  sourcesList(parent: string, params: ListSourcesParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/v1/{parent}/sources", { parent }), params, undefined, options);
  }

  /** `POST /v1/{parent}/sources` — creates a source. */
  sourcesCreate(
    parent: string,
    body: JsonObject,
    params: GoogleApiParams & { requestId?: string; sourceId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1/{parent}/sources", { parent }), params, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: object,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, queryRecord(query));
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
        if (this.accessToken !== undefined && this.accessToken !== "") {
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
