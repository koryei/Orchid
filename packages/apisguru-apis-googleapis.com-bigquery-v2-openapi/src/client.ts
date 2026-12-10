/**
 * Zero-dependency TypeScript SDK for the BigQuery API (v2).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://bigquery.googleapis.com/bigquery/v2";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | Array<string | number | boolean> | undefined | null;

export type QueryParams = Record<string, QueryValue>;

export type JsonObject = Record<string, unknown>;

export interface RequestOptions {
  /** Query string parameters (arrays are exploded into repeated keys). */
  query?: QueryParams;
  /** JSON request body, serialized with JSON.stringify. */
  body?: unknown;
  /** Raw request body (takes precedence over `body`); used for binary/media uploads. */
  rawBody?: BodyInit;
  /** Content-Type for the request body. */
  contentType?: string;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Cancellation signal. */
  signal?: AbortSignal;
}

export interface PathParams {
  [name: string]: string;
}

export interface SDKConfig {
  /** API base URL. Defaults to the BigQuery public endpoint. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token added as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Async access-token provider, invoked before every request (supports refresh). */
  getAccessToken?: () => string | Promise<string>;
  /** API key appended as the `key` query parameter. */
  apiKey?: string;
  /** Default request headers. */
  headers?: Record<string, string>;
  /** Default fetch implementation. */
  fetch?: typeof fetch;
}

export interface SDKRequest {
  method: HttpMethod;
  path: string;
  pathParams?: PathParams;
  options?: RequestOptions;
}

export interface SDKResponse<T> {
  data: T;
  status: number;
  headers: Headers;
  url: string;
}

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly method: string;
  readonly path: string;

  constructor(message: string, status: number, body: unknown, method: string, path: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.method = method;
    this.path = path;
  }
}

/**
 * Encodes a path parameter segment by segment so resource names such as
 * `projects/p/datasets/d/tables/t` keep their hierarchy while every segment
 * stays escaped. Dot segments are rejected to prevent path traversal.
 */
export function encodePathValue(value: string): string {
  const segments = value.split("/").filter((segment) => segment.length > 0);
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`illegal path segment "${segment}" in path parameter "${value}"`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Substitutes `{name}` placeholders in a path template with encoded path params. */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`missing path parameter "${name}" for template "${template}"`);
    }
    return encodePathValue(value);
  });
}

/** Appends query parameters, exploding arrays into repeated keys and skipping null/undefined. */
export function buildQuery(params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export class BigQueryClient {
  private readonly baseUrl: string;
  private readonly accessToken?: string;
  private readonly getAccessToken?: () => string | Promise<string>;
  private readonly apiKey?: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.getAccessToken = config.getAccessToken;
    this.apiKey = config.apiKey;
    this.defaultHeaders = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
  }

  /** Performs a request against the API and returns the parsed JSON payload (or raw text). */
  async request<T = JsonObject>(req: SDKRequest): Promise<SDKResponse<T>> {
    const path = expandPath(req.path, req.pathParams ?? {});
    const options = req.options ?? {};
    const query: QueryParams = { ...(options.query ?? {}) };
    if (this.apiKey !== undefined && query.key === undefined) query.key = this.apiKey;
    const url = `${this.baseUrl}${path}${buildQuery(query)}`;

    const headers = new Headers({ ...this.defaultHeaders, ...(options.headers ?? {}) });
    const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    headers.set("Accept", "application/json");

    const init: RequestInit = { method: req.method, headers };
    if (options.signal) init.signal = options.signal;
    if (options.rawBody !== undefined) {
      init.body = options.rawBody;
      if (options.contentType) headers.set("Content-Type", options.contentType);
    } else if (options.body !== undefined) {
      init.body = JSON.stringify(options.body);
      headers.set("Content-Type", options.contentType ?? "application/json");
    }

    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    let data: unknown = {};
    if (text.length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!response.ok) {
      throw new ApiError(
        `${req.method} ${path} failed with HTTP ${response.status}`,
        response.status,
        data,
        req.method,
        path
      );
    }
    return { data: data as T, status: response.status, headers: response.headers, url };
  }
}

// ---------------------------------------------------------------------------
// Typed endpoint methods (100% OpenAPI endpoint parity)
// ---------------------------------------------------------------------------

export class BigQueryApi extends BigQueryClient {
  /** `GET /projects` — bigquery.projects.list */
  listProjects(query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({ method: "GET", path: "/projects", options: { ...options, query } });
  }

  /** `GET /projects/{projectId}/datasets` — bigquery.datasets.list */
  listDatasets(projectId: string, query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets",
      pathParams: { projectId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/datasets` — bigquery.datasets.insert */
  insertDataset(projectId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/datasets",
      pathParams: { projectId },
      options: { ...options, body },
    });
  }

  /** `DELETE /projects/{projectId}/datasets/{datasetId}` — bigquery.datasets.delete */
  deleteDataset(
    projectId: string,
    datasetId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "DELETE",
      path: "/projects/{projectId}/datasets/{datasetId}",
      pathParams: { projectId, datasetId },
      options: { ...options, query },
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}` — bigquery.datasets.get */
  getDataset(
    projectId: string,
    datasetId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}",
      pathParams: { projectId, datasetId },
      options: { ...options, query },
    });
  }

  /** `PATCH /projects/{projectId}/datasets/{datasetId}` — bigquery.datasets.patch */
  patchDataset(projectId: string, datasetId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "PATCH",
      path: "/projects/{projectId}/datasets/{datasetId}",
      pathParams: { projectId, datasetId },
      options: { ...options, body },
    });
  }

  /** `PUT /projects/{projectId}/datasets/{datasetId}` — bigquery.datasets.update */
  updateDataset(projectId: string, datasetId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "PUT",
      path: "/projects/{projectId}/datasets/{datasetId}",
      pathParams: { projectId, datasetId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/models` — bigquery.models.list */
  listModels(
    projectId: string,
    datasetId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/models",
      pathParams: { projectId, datasetId },
      options: { ...options, query },
    });
  }

  /** `DELETE /projects/{projectId}/datasets/{datasetId}/models/{modelId}` — bigquery.models.delete */
  deleteModel(projectId: string, datasetId: string, modelId: string, options: RequestOptions = {}) {
    return this.request({
      method: "DELETE",
      path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
      pathParams: { projectId, datasetId, modelId },
      options,
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/models/{modelId}` — bigquery.models.get */
  getModel(
    projectId: string,
    datasetId: string,
    modelId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
      pathParams: { projectId, datasetId, modelId },
      options: { ...options, query },
    });
  }

  /** `PATCH /projects/{projectId}/datasets/{datasetId}/models/{modelId}` — bigquery.models.patch */
  patchModel(projectId: string, datasetId: string, modelId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "PATCH",
      path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
      pathParams: { projectId, datasetId, modelId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/routines` — bigquery.routines.list */
  listRoutines(
    projectId: string,
    datasetId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/routines",
      pathParams: { projectId, datasetId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/datasets/{datasetId}/routines` — bigquery.routines.insert */
  insertRoutine(projectId: string, datasetId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/datasets/{datasetId}/routines",
      pathParams: { projectId, datasetId },
      options: { ...options, body },
    });
  }

  /** `DELETE /projects/{projectId}/datasets/{datasetId}/routines/{routineId}` — bigquery.routines.delete */
  deleteRoutine(projectId: string, datasetId: string, routineId: string, options: RequestOptions = {}) {
    return this.request({
      method: "DELETE",
      path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
      pathParams: { projectId, datasetId, routineId },
      options,
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/routines/{routineId}` — bigquery.routines.get */
  getRoutine(
    projectId: string,
    datasetId: string,
    routineId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
      pathParams: { projectId, datasetId, routineId },
      options: { ...options, query },
    });
  }

  /** `PUT /projects/{projectId}/datasets/{datasetId}/routines/{routineId}` — bigquery.routines.update */
  updateRoutine(projectId: string, datasetId: string, routineId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "PUT",
      path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
      pathParams: { projectId, datasetId, routineId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/tables` — bigquery.tables.list */
  listTables(
    projectId: string,
    datasetId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/tables",
      pathParams: { projectId, datasetId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/datasets/{datasetId}/tables` — bigquery.tables.insert */
  insertTable(projectId: string, datasetId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/datasets/{datasetId}/tables",
      pathParams: { projectId, datasetId },
      options: { ...options, body },
    });
  }

  /** `DELETE /projects/{projectId}/datasets/{datasetId}/tables/{tableId}` — bigquery.tables.delete */
  deleteTable(projectId: string, datasetId: string, tableId: string, options: RequestOptions = {}) {
    return this.request({
      method: "DELETE",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
      pathParams: { projectId, datasetId, tableId },
      options,
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/tables/{tableId}` — bigquery.tables.get */
  getTable(
    projectId: string,
    datasetId: string,
    tableId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
      pathParams: { projectId, datasetId, tableId },
      options: { ...options, query },
    });
  }

  /** `PATCH /projects/{projectId}/datasets/{datasetId}/tables/{tableId}` — bigquery.tables.patch */
  patchTable(
    projectId: string,
    datasetId: string,
    tableId: string,
    body?: unknown,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "PATCH",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
      pathParams: { projectId, datasetId, tableId },
      options: { ...options, body, query },
    });
  }

  /** `PUT /projects/{projectId}/datasets/{datasetId}/tables/{tableId}` — bigquery.tables.update */
  updateTable(
    projectId: string,
    datasetId: string,
    tableId: string,
    body?: unknown,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "PUT",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
      pathParams: { projectId, datasetId, tableId },
      options: { ...options, body, query },
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/tables/{tableId}/data` — bigquery.tabledata.list */
  listTableData(
    projectId: string,
    datasetId: string,
    tableId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/data",
      pathParams: { projectId, datasetId, tableId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/datasets/{datasetId}/tables/{tableId}/insertAll` — bigquery.tabledata.insertAll */
  insertAllTableData(
    projectId: string,
    datasetId: string,
    tableId: string,
    body?: unknown,
    options: RequestOptions = {}
  ) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/insertAll",
      pathParams: { projectId, datasetId, tableId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/datasets/{datasetId}/tables/{tableId}/rowAccessPolicies` — bigquery.rowAccessPolicies.list */
  listRowAccessPolicies(
    projectId: string,
    datasetId: string,
    tableId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/rowAccessPolicies",
      pathParams: { projectId, datasetId, tableId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/datasets/{datasetId}:undelete` — bigquery.datasets.undelete */
  undeleteDataset(projectId: string, datasetId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/datasets/{datasetId}:undelete",
      pathParams: { projectId, datasetId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/jobs` — bigquery.jobs.list */
  listJobs(projectId: string, query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/jobs",
      pathParams: { projectId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/jobs` — bigquery.jobs.insert */
  insertJob(projectId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/jobs",
      pathParams: { projectId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/jobs/{jobId}` — bigquery.jobs.get */
  getJob(projectId: string, jobId: string, query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/jobs/{jobId}",
      pathParams: { projectId, jobId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/jobs/{jobId}/cancel` — bigquery.jobs.cancel */
  cancelJob(projectId: string, jobId: string, query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/jobs/{jobId}/cancel",
      pathParams: { projectId, jobId },
      options: { ...options, query },
    });
  }

  /** `DELETE /projects/{projectId}/jobs/{jobId}/delete` — bigquery.jobs.delete */
  deleteJob(projectId: string, jobId: string, query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({
      method: "DELETE",
      path: "/projects/{projectId}/jobs/{jobId}/delete",
      pathParams: { projectId, jobId },
      options: { ...options, query },
    });
  }

  /** `POST /projects/{projectId}/queries` — bigquery.jobs.query */
  query(projectId: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/projects/{projectId}/queries",
      pathParams: { projectId },
      options: { ...options, body },
    });
  }

  /** `GET /projects/{projectId}/queries/{jobId}` — bigquery.jobs.getQueryResults */
  getQueryResults(
    projectId: string,
    jobId: string,
    query?: QueryParams,
    options: Omit<RequestOptions, "query"> = {}
  ) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/queries/{jobId}",
      pathParams: { projectId, jobId },
      options: { ...options, query },
    });
  }

  /** `GET /projects/{projectId}/serviceAccount` — bigquery.projects.getServiceAccount */
  getServiceAccount(projectId: string, query?: QueryParams, options: Omit<RequestOptions, "query"> = {}) {
    return this.request({
      method: "GET",
      path: "/projects/{projectId}/serviceAccount",
      pathParams: { projectId },
      options: { ...options, query },
    });
  }

  /** `POST /{resource}:getIamPolicy` — bigquery.tables.getIamPolicy */
  getIamPolicy(resource: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/{resource}:getIamPolicy",
      pathParams: { resource },
      options: { ...options, body },
    });
  }

  /** `POST /{resource}:setIamPolicy` — bigquery.tables.setIamPolicy */
  setIamPolicy(resource: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/{resource}:setIamPolicy",
      pathParams: { resource },
      options: { ...options, body },
    });
  }

  /** `POST /{resource}:testIamPermissions` — bigquery.tables.testIamPermissions */
  testIamPermissions(resource: string, body?: unknown, options: RequestOptions = {}) {
    return this.request({
      method: "POST",
      path: "/{resource}:testIamPermissions",
      pathParams: { resource },
      options: { ...options, body },
    });
  }
}

/** Every (METHOD, path) operation defined by the BigQuery v2 OpenAPI specification. */
export const SDK_ENDPOINTS: ReadonlyArray<SDKEndpoint> = [
  { method: "GET", path: "/projects", operationId: "bigquery.projects.list" },
  { method: "GET", path: "/projects/{projectId}/datasets", operationId: "bigquery.datasets.list" },
  { method: "POST", path: "/projects/{projectId}/datasets", operationId: "bigquery.datasets.insert" },
  { method: "DELETE", path: "/projects/{projectId}/datasets/{datasetId}", operationId: "bigquery.datasets.delete" },
  { method: "GET", path: "/projects/{projectId}/datasets/{datasetId}", operationId: "bigquery.datasets.get" },
  { method: "PATCH", path: "/projects/{projectId}/datasets/{datasetId}", operationId: "bigquery.datasets.patch" },
  { method: "PUT", path: "/projects/{projectId}/datasets/{datasetId}", operationId: "bigquery.datasets.update" },
  { method: "GET", path: "/projects/{projectId}/datasets/{datasetId}/models", operationId: "bigquery.models.list" },
  {
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
    operationId: "bigquery.models.delete",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
    operationId: "bigquery.models.get",
  },
  {
    method: "PATCH",
    path: "/projects/{projectId}/datasets/{datasetId}/models/{modelId}",
    operationId: "bigquery.models.patch",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/routines",
    operationId: "bigquery.routines.list",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}/routines",
    operationId: "bigquery.routines.insert",
  },
  {
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
    operationId: "bigquery.routines.delete",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
    operationId: "bigquery.routines.get",
  },
  {
    method: "PUT",
    path: "/projects/{projectId}/datasets/{datasetId}/routines/{routineId}",
    operationId: "bigquery.routines.update",
  },
  { method: "GET", path: "/projects/{projectId}/datasets/{datasetId}/tables", operationId: "bigquery.tables.list" },
  { method: "POST", path: "/projects/{projectId}/datasets/{datasetId}/tables", operationId: "bigquery.tables.insert" },
  {
    method: "DELETE",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    operationId: "bigquery.tables.delete",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    operationId: "bigquery.tables.get",
  },
  {
    method: "PATCH",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    operationId: "bigquery.tables.patch",
  },
  {
    method: "PUT",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}",
    operationId: "bigquery.tables.update",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/data",
    operationId: "bigquery.tabledata.list",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/insertAll",
    operationId: "bigquery.tabledata.insertAll",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/datasets/{datasetId}/tables/{tableId}/rowAccessPolicies",
    operationId: "bigquery.rowAccessPolicies.list",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/datasets/{datasetId}:undelete",
    operationId: "bigquery.datasets.undelete",
  },
  { method: "GET", path: "/projects/{projectId}/jobs", operationId: "bigquery.jobs.list" },
  { method: "POST", path: "/projects/{projectId}/jobs", operationId: "bigquery.jobs.insert" },
  { method: "GET", path: "/projects/{projectId}/jobs/{jobId}", operationId: "bigquery.jobs.get" },
  { method: "POST", path: "/projects/{projectId}/jobs/{jobId}/cancel", operationId: "bigquery.jobs.cancel" },
  { method: "DELETE", path: "/projects/{projectId}/jobs/{jobId}/delete", operationId: "bigquery.jobs.delete" },
  { method: "POST", path: "/projects/{projectId}/queries", operationId: "bigquery.jobs.query" },
  { method: "GET", path: "/projects/{projectId}/queries/{jobId}", operationId: "bigquery.jobs.getQueryResults" },
  { method: "GET", path: "/projects/{projectId}/serviceAccount", operationId: "bigquery.projects.getServiceAccount" },
  { method: "POST", path: "/{resource}:getIamPolicy", operationId: "bigquery.tables.getIamPolicy" },
  { method: "POST", path: "/{resource}:setIamPolicy", operationId: "bigquery.tables.setIamPolicy" },
  { method: "POST", path: "/{resource}:testIamPermissions", operationId: "bigquery.tables.testIamPermissions" },
];

/** Convenience factory. */
export function createClient(config: SDKConfig = {}): BigQueryApi {
  return new BigQueryApi(config);
}
