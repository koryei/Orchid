/**
 * Zero-dependency TypeScript SDK for the Cloud AutoML API
 * (`apisguru-apis-googleapis.com-automl-v1beta1-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "automl.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "automl.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "automl.projects.locations.datasets.tableSpecs.columnSpecs.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "automl.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "automl.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:batchPredict", operationId: "automl.projects.locations.models.batchPredict" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "automl.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:deploy", operationId: "automl.projects.locations.models.deploy" },
  { method: "POST", path: "/v1beta1/{name}:export", operationId: "automl.projects.locations.models.export" },
  { method: "POST", path: "/v1beta1/{name}:exportData", operationId: "automl.projects.locations.datasets.exportData" },
  { method: "POST", path: "/v1beta1/{name}:exportEvaluatedExamples", operationId: "automl.projects.locations.models.exportEvaluatedExamples" },
  { method: "POST", path: "/v1beta1/{name}:importData", operationId: "automl.projects.locations.datasets.importData" },
  { method: "POST", path: "/v1beta1/{name}:predict", operationId: "automl.projects.locations.models.predict" },
  { method: "POST", path: "/v1beta1/{name}:undeploy", operationId: "automl.projects.locations.models.undeploy" },
  { method: "POST", path: "/v1beta1/{name}:wait", operationId: "automl.projects.locations.operations.wait" },
  { method: "GET", path: "/v1beta1/{parent}/columnSpecs", operationId: "automl.projects.locations.datasets.tableSpecs.columnSpecs.list" },
  { method: "GET", path: "/v1beta1/{parent}/datasets", operationId: "automl.projects.locations.datasets.list" },
  { method: "POST", path: "/v1beta1/{parent}/datasets", operationId: "automl.projects.locations.datasets.create" },
  { method: "GET", path: "/v1beta1/{parent}/modelEvaluations", operationId: "automl.projects.locations.models.modelEvaluations.list" },
  { method: "GET", path: "/v1beta1/{parent}/models", operationId: "automl.projects.locations.models.list" },
  { method: "POST", path: "/v1beta1/{parent}/models", operationId: "automl.projects.locations.models.create" },
  { method: "GET", path: "/v1beta1/{parent}/tableSpecs", operationId: "automl.projects.locations.datasets.tableSpecs.list" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "automl.projects.locations.models.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "automl.projects.locations.models.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "automl.projects.locations.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object used for request and response payloads. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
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

/** Standard list pagination parameters. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
  filter?: string;
}

/** Pagination plus partial-response field mask. */
export interface FieldMaskPageParams extends PageParams {
  fieldMask?: string;
}

/** Parameters of `getIamPolicy`. */
export interface IamPolicyParams {
  requestedPolicyVersion?: number;
}

/** Generic Google API status payload. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** An empty response body. */
export interface Empty {
  readonly [field: string]: unknown;
}

/** A Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly metadata?: JsonObject;
}

/** A workspace for one machine learning problem. */
export interface Dataset {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly exampleCount?: number;
  readonly createTime?: string;
  readonly etag?: string;
}

/** A trained machine learning model. */
export interface Model {
  readonly name?: string;
  readonly displayName?: string;
  readonly datasetId?: string;
  readonly deploymentState?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** Evaluation results of a model. */
export interface ModelEvaluation {
  readonly name?: string;
  readonly annotationSpecId?: string;
  readonly displayName?: string;
  readonly evaluatedExampleCount?: number;
  readonly createTime?: string;
}

/** A column of a relational table. */
export interface ColumnSpec {
  readonly name?: string;
  readonly displayName?: string;
  readonly dataType?: JsonObject;
  readonly etag?: string;
}

/** A relational table specification. */
export interface TableSpec {
  readonly name?: string;
  readonly columnCount?: string;
  readonly rowCount?: string;
  readonly validRowCount?: string;
  readonly etag?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
}

/** Response of an online prediction. */
export interface PredictResponse {
  readonly payload?: readonly JsonObject[];
  readonly metadata?: Readonly<Record<string, string>>;
}

/** Response of `listLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `listOperations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response of `listDatasets`. */
export interface ListDatasetsResponse {
  readonly datasets?: readonly Dataset[];
  readonly nextPageToken?: string;
}

/** Response of `listModels`. */
export interface ListModelsResponse {
  readonly model?: readonly Model[];
  readonly nextPageToken?: string;
}

/** Response of `listModelEvaluations`. */
export interface ListModelEvaluationsResponse {
  readonly modelEvaluation?: readonly ModelEvaluation[];
  readonly nextPageToken?: string;
}

/** Response of `listColumnSpecs`. */
export interface ListColumnSpecsResponse {
  readonly columnSpecs?: readonly ColumnSpec[];
  readonly nextPageToken?: string;
}

/** Response of `listTableSpecs`. */
export interface ListTableSpecsResponse {
  readonly tableSpecs?: readonly TableSpec[];
  readonly nextPageToken?: string;
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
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

const DEFAULT_BASE_URL = "https://automl.googleapis.com";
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

/** Expand `{param}` placeholders, encoding each path segment and blocking traversal. */
function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => {
        if (segment === "." || segment === "..") {
          throw new Error("Path traversal segment rejected");
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

function decode(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
    return ok ? {} : undefined;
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

/** Extra per-request data: query parameters, JSON body and abort signal. */
export interface RequestParams {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Query parameters supported by `patchColumnSpec`. */
export interface UpdateMaskParams {
  updateMask?: string;
}

/**
 * Typed client for the Cloud AutoML API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const datasets = await client.listDatasets("projects/p/locations/us-central1");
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
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** Execute any OpenAPI operation by method, path template and path parameters. */
  async call(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    params: RequestParams = {}
  ): Promise<unknown> {
    const path = expandPath(pathTemplate, pathParams);
    const query: Record<string, QueryValue> = { ...params.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const hasBody = params.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(params.body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = decode(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

  /** `DELETE /v1beta1/{name}` — deletes a long-running operation. */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.call("DELETE", "/v1beta1/{name}", { name }, { signal: options.signal }) as Promise<Empty>;
  }

  /** `GET /v1beta1/{name}` — gets the latest state of a long-running operation. */
  getOperation(name: string, fieldMask?: string, options: RequestOptions = {}): Promise<Operation> {
    return this.call("GET", "/v1beta1/{name}", { name }, { query: { fieldMask }, signal: options.signal }) as Promise<Operation>;
  }

  /** `PATCH /v1beta1/{name}` — updates a column spec. */
  patchColumnSpec(name: string, body: JsonObject, params: UpdateMaskParams = {}, options: RequestOptions = {}): Promise<ColumnSpec> {
    return this.call("PATCH", "/v1beta1/{name}", { name }, { query: { updateMask: params.updateMask }, body, signal: options.signal }) as Promise<ColumnSpec>;
  }

  /** `GET /v1beta1/{name}/locations` — lists supported locations. */
  listLocations(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.call("GET", "/v1beta1/{name}/locations", { name }, { query: { ...params }, signal: options.signal }) as Promise<ListLocationsResponse>;
  }

  /** `GET /v1beta1/{name}/operations` — lists operations matching a filter. */
  listOperations(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.call("GET", "/v1beta1/{name}/operations", { name }, { query: { ...params }, signal: options.signal }) as Promise<ListOperationsResponse>;
  }

  /** `POST /v1beta1/{name}:batchPredict` — performs a batch prediction. */
  batchPredict(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:batchPredict", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call("POST", "/v1beta1/{name}:cancel", { name }, { body, signal: options.signal }) as Promise<Empty>;
  }

  /** `POST /v1beta1/{name}:deploy` — deploys a model. */
  deployModel(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:deploy", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:export` — exports a trained model. */
  exportModel(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:export", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:exportData` — exports dataset data. */
  exportData(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:exportData", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:exportEvaluatedExamples` — exports evaluated examples. */
  exportEvaluatedExamples(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:exportEvaluatedExamples", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:importData` — imports data into a dataset. */
  importData(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:importData", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:predict` — performs an online prediction. */
  predict(name: string, body: JsonObject, options: RequestOptions = {}): Promise<PredictResponse> {
    return this.call("POST", "/v1beta1/{name}:predict", { name }, { body, signal: options.signal }) as Promise<PredictResponse>;
  }

  /** `POST /v1beta1/{name}:undeploy` — undeploys a model. */
  undeployModel(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:undeploy", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `POST /v1beta1/{name}:wait` — waits until an operation is done or times out. */
  waitOperation(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{name}:wait", { name }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `GET /v1beta1/{parent}/columnSpecs` — lists column specs in a table spec. */
  listColumnSpecs(parent: string, params: FieldMaskPageParams = {}, options: RequestOptions = {}): Promise<ListColumnSpecsResponse> {
    return this.call("GET", "/v1beta1/{parent}/columnSpecs", { parent }, { query: { ...params }, signal: options.signal }) as Promise<ListColumnSpecsResponse>;
  }

  /** `GET /v1beta1/{parent}/datasets` — lists datasets in a project. */
  listDatasets(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListDatasetsResponse> {
    return this.call("GET", "/v1beta1/{parent}/datasets", { parent }, { query: { ...params }, signal: options.signal }) as Promise<ListDatasetsResponse>;
  }

  /** `POST /v1beta1/{parent}/datasets` — creates a dataset. */
  createDataset(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Dataset> {
    return this.call("POST", "/v1beta1/{parent}/datasets", { parent }, { body, signal: options.signal }) as Promise<Dataset>;
  }

  /** `GET /v1beta1/{parent}/modelEvaluations` — lists model evaluations. */
  listModelEvaluations(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListModelEvaluationsResponse> {
    return this.call("GET", "/v1beta1/{parent}/modelEvaluations", { parent }, { query: { ...params }, signal: options.signal }) as Promise<ListModelEvaluationsResponse>;
  }

  /** `GET /v1beta1/{parent}/models` — lists models. */
  listModels(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListModelsResponse> {
    return this.call("GET", "/v1beta1/{parent}/models", { parent }, { query: { ...params }, signal: options.signal }) as Promise<ListModelsResponse>;
  }

  /** `POST /v1beta1/{parent}/models` — creates a model. */
  createModel(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/models", { parent }, { body, signal: options.signal }) as Promise<Operation>;
  }

  /** `GET /v1beta1/{parent}/tableSpecs` — lists table specs in a dataset. */
  listTableSpecs(parent: string, params: FieldMaskPageParams = {}, options: RequestOptions = {}): Promise<ListTableSpecsResponse> {
    return this.call("GET", "/v1beta1/{parent}/tableSpecs", { parent }, { query: { ...params }, signal: options.signal }) as Promise<ListTableSpecsResponse>;
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` — gets the access control policy. */
  getIamPolicy(resource: string, params: IamPolicyParams = {}, options: RequestOptions = {}): Promise<Policy> {
    const query = { "options.requestedPolicyVersion": params.requestedPolicyVersion };
    return this.call("GET", "/v1beta1/{resource}:getIamPolicy", { resource }, { query, signal: options.signal }) as Promise<Policy>;
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — sets the access control policy. */
  setIamPolicy(resource: string, body: JsonObject, options: RequestOptions = {}): Promise<Policy> {
    return this.call("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, { body, signal: options.signal }) as Promise<Policy>;
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — returns caller permissions. */
  testIamPermissions(resource: string, body: JsonObject, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.call("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, { body, signal: options.signal }) as Promise<TestIamPermissionsResponse>;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
