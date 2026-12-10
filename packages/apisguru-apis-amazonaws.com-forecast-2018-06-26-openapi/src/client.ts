/**
 * Zero-dependency TypeScript SDK for the Amazon Forecast Service API.
 *
 * Every operation is an HTTP POST to `/#X-Amz-Target=AmazonForecast.<Operation>`
 * carrying the `X-Amz-Target` header and a JSON body. The client only relies on
 * the Web Standards available in every modern runtime: `fetch`, `URL`,
 * `Headers` and `AbortController`.
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

/** Request payload accepted by the SDK. `undefined` members are dropped when serialized. */
export type OperationInput = { [key: string]: JsonValue | undefined };

/** Input for paginated list operations, mirroring the documented query parameters. */
export interface PagedInput extends OperationInput {
  NextToken?: string;
  MaxResults?: number;
}

/** Minimal fetch surface used by the client: Web Standards only, no runtime deps. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** One entry of the exported OpenAPI endpoint manifest. */
export interface EndpointMeta {
  method: string;
  path: string;
  operationId: string;
}

export interface ClientConfig {
  /** AWS region used to derive the default endpoint. Defaults to `us-east-1`. */
  region?: string;
  /** Fully qualified endpoint, e.g. `https://forecast.eu-west-1.amazonaws.com`. */
  endpoint?: string;
  /** Extra headers merged into every request (credentials, proxies, tracing). */
  headers?: Record<string, string>;
  /** Custom fetch implementation, useful for tests and non-standard runtimes. */
  fetch?: FetchLike;
  /** Per-request timeout in milliseconds. `0` disables the timeout. Defaults to 30000. */
  timeoutMs?: number;
  /** Retries performed for throttling and transient server errors. Defaults to 2. */
  maxRetries?: number;
  /** Base delay in milliseconds for exponential backoff. Defaults to 100. */
  retryBaseDelayMs?: number;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxRetries?: number;
}

/** Error raised for non-2xx responses, carrying the HTTP status and AWS error code. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const TARGET_PREFIX = "/#X-Amz-Target=AmazonForecast.";
const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation exposed by the Amazon Forecast Service specification. */
export const OPERATION_NAMES = [
  "CreateAutoPredictor",
  "CreateDataset",
  "CreateDatasetGroup",
  "CreateDatasetImportJob",
  "CreateExplainability",
  "CreateExplainabilityExport",
  "CreateForecast",
  "CreateForecastExportJob",
  "CreateMonitor",
  "CreatePredictor",
  "CreatePredictorBacktestExportJob",
  "CreateWhatIfAnalysis",
  "CreateWhatIfForecast",
  "CreateWhatIfForecastExport",
  "DeleteDataset",
  "DeleteDatasetGroup",
  "DeleteDatasetImportJob",
  "DeleteExplainability",
  "DeleteExplainabilityExport",
  "DeleteForecast",
  "DeleteForecastExportJob",
  "DeleteMonitor",
  "DeletePredictor",
  "DeletePredictorBacktestExportJob",
  "DeleteResourceTree",
  "DeleteWhatIfAnalysis",
  "DeleteWhatIfForecast",
  "DeleteWhatIfForecastExport",
  "DescribeAutoPredictor",
  "DescribeDataset",
  "DescribeDatasetGroup",
  "DescribeDatasetImportJob",
  "DescribeExplainability",
  "DescribeExplainabilityExport",
  "DescribeForecast",
  "DescribeForecastExportJob",
  "DescribeMonitor",
  "DescribePredictor",
  "DescribePredictorBacktestExportJob",
  "DescribeWhatIfAnalysis",
  "DescribeWhatIfForecast",
  "DescribeWhatIfForecastExport",
  "GetAccuracyMetrics",
  "ListDatasetGroups",
  "ListDatasetImportJobs",
  "ListDatasets",
  "ListExplainabilities",
  "ListExplainabilityExports",
  "ListForecastExportJobs",
  "ListForecasts",
  "ListMonitorEvaluations",
  "ListMonitors",
  "ListPredictorBacktestExportJobs",
  "ListPredictors",
  "ListTagsForResource",
  "ListWhatIfAnalyses",
  "ListWhatIfForecastExports",
  "ListWhatIfForecasts",
  "ResumeResource",
  "StopResource",
  "TagResource",
  "UntagResource",
  "UpdateDatasetGroup",
] as const;

export type ForecastOperation = (typeof OPERATION_NAMES)[number];

/** 100% OpenAPI endpoint manifest: one entry per (METHOD, path) pair in the spec. */
export const SDK_ENDPOINTS: EndpointMeta[] = OPERATION_NAMES.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PREFIX}${operationId}`,
  operationId,
}));

/** Path template for an operation, e.g. `/#X-Amz-Target=AmazonForecast.ListDatasets`. */
export const operationPath = (operation: ForecastOperation): string => `${TARGET_PREFIX}${operation}`;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const parseErrorBody = (status: number, text: string): ApiError => {
  let code = `HTTP_${status}`;
  let message = text || `Request failed with status ${status}`;
  if (text) {
    try {
      const parsed = JSON.parse(text) as { message?: string; Message?: string; __type?: string; code?: string };
      const type = parsed.__type ?? parsed.code;
      if (typeof type === "string" && type.length > 0) code = type.split("#").pop() ?? type;
      const msg = parsed.message ?? parsed.Message;
      if (typeof msg === "string" && msg.length > 0) message = msg;
    } catch {
      code = `HTTP_${status}`;
    }
  }
  return new ApiError(status, code, message);
};

const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init);

export class ForecastClient {
  readonly #endpoint: string;
  readonly #headers: Record<string, string>;
  readonly #fetchImpl: FetchLike;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;
  readonly #retryBaseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.#endpoint = (config.endpoint ?? `https://forecast.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.#headers = { ...(config.headers ?? {}) };
    this.#fetchImpl = config.fetch ?? defaultFetch;
    this.#timeoutMs = config.timeoutMs ?? 30_000;
    this.#maxRetries = config.maxRetries ?? 2;
    this.#retryBaseDelayMs = config.retryBaseDelayMs ?? 100;
  }

  /** Service endpoint without a trailing slash. */
  get endpoint(): string {
    return this.#endpoint;
  }

  /** Performs one operation, retrying throttling and transient failures. */
  async request<T = JsonObject>(
    operation: ForecastOperation,
    body: OperationInput = {},
    options: RequestOptions = {},
  ): Promise<T> {
    const url = new URL(`${this.#endpoint}${operationPath(operation)}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== null && `${value}`.length > 0) url.searchParams.set(key, `${value}`);
    }
    const headers = new Headers(this.#headers);
    headers.set("Content-Type", "application/json");
    headers.set("X-Amz-Target", `AmazonForecast.${operation}`);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    const payload = JSON.stringify(body);
    const maxRetries = options.maxRetries ?? this.#maxRetries;
    const timeoutMs = options.timeoutMs ?? this.#timeoutMs;

    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer: ReturnType<typeof setTimeout> | undefined =
        timeoutMs > 0
          ? setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs)
          : undefined;
      const forwardAbort = (): void => controller.abort(options.signal?.reason);
      if (options.signal?.aborted) forwardAbort();
      options.signal?.addEventListener("abort", forwardAbort);
      try {
        const response = await this.#fetchImpl(url.href, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return (text ? JSON.parse(text) : {}) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          attempt += 1;
          await sleep(this.#backoffDelay(response.headers.get("retry-after"), attempt));
          continue;
        }
        throw parseErrorBody(response.status, text);
      } catch (error) {
        const retryable =
          !(error instanceof ApiError) && attempt < maxRetries && !options.signal?.aborted && !controller.signal.aborted;
        if (!retryable) throw error;
        attempt += 1;
        await sleep(this.#backoffDelay(null, attempt));
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  #backoffDelay(retryAfter: string | null, attempt: number): number {
    const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 20_000);
    return this.#retryBaseDelayMs * 2 ** (attempt - 1);
  }

  async #paged(operation: ForecastOperation, input: PagedInput = {}): Promise<JsonObject> {
    const query: Record<string, string | number | undefined> = {};
    if (input.MaxResults !== undefined) query.MaxResults = input.MaxResults;
    if (input.NextToken !== undefined) query.NextToken = input.NextToken;
    return this.request(operation, input, { query });
  }

  createAutoPredictor(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateAutoPredictor", input);
  }

  createDataset(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateDataset", input);
  }

  createDatasetGroup(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateDatasetGroup", input);
  }

  createDatasetImportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateDatasetImportJob", input);
  }

  createExplainability(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateExplainability", input);
  }

  createExplainabilityExport(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateExplainabilityExport", input);
  }

  createForecast(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateForecast", input);
  }

  createForecastExportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateForecastExportJob", input);
  }

  createMonitor(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateMonitor", input);
  }

  createPredictor(input: OperationInput): Promise<JsonObject> {
    return this.request("CreatePredictor", input);
  }

  createPredictorBacktestExportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("CreatePredictorBacktestExportJob", input);
  }

  createWhatIfAnalysis(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateWhatIfAnalysis", input);
  }

  createWhatIfForecast(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateWhatIfForecast", input);
  }

  createWhatIfForecastExport(input: OperationInput): Promise<JsonObject> {
    return this.request("CreateWhatIfForecastExport", input);
  }

  deleteDataset(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteDataset", input);
  }

  deleteDatasetGroup(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteDatasetGroup", input);
  }

  deleteDatasetImportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteDatasetImportJob", input);
  }

  deleteExplainability(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteExplainability", input);
  }

  deleteExplainabilityExport(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteExplainabilityExport", input);
  }

  deleteForecast(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteForecast", input);
  }

  deleteForecastExportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteForecastExportJob", input);
  }

  deleteMonitor(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteMonitor", input);
  }

  deletePredictor(input: OperationInput): Promise<JsonObject> {
    return this.request("DeletePredictor", input);
  }

  deletePredictorBacktestExportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("DeletePredictorBacktestExportJob", input);
  }

  deleteResourceTree(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteResourceTree", input);
  }

  deleteWhatIfAnalysis(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteWhatIfAnalysis", input);
  }

  deleteWhatIfForecast(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteWhatIfForecast", input);
  }

  deleteWhatIfForecastExport(input: OperationInput): Promise<JsonObject> {
    return this.request("DeleteWhatIfForecastExport", input);
  }

  describeAutoPredictor(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeAutoPredictor", input);
  }

  describeDataset(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeDataset", input);
  }

  describeDatasetGroup(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeDatasetGroup", input);
  }

  describeDatasetImportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeDatasetImportJob", input);
  }

  describeExplainability(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeExplainability", input);
  }

  describeExplainabilityExport(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeExplainabilityExport", input);
  }

  describeForecast(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeForecast", input);
  }

  describeForecastExportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeForecastExportJob", input);
  }

  describeMonitor(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeMonitor", input);
  }

  describePredictor(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribePredictor", input);
  }

  describePredictorBacktestExportJob(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribePredictorBacktestExportJob", input);
  }

  describeWhatIfAnalysis(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeWhatIfAnalysis", input);
  }

  describeWhatIfForecast(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeWhatIfForecast", input);
  }

  describeWhatIfForecastExport(input: OperationInput): Promise<JsonObject> {
    return this.request("DescribeWhatIfForecastExport", input);
  }

  getAccuracyMetrics(input: OperationInput): Promise<JsonObject> {
    return this.request("GetAccuracyMetrics", input);
  }

  listDatasetGroups(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListDatasetGroups", input);
  }

  listDatasetImportJobs(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListDatasetImportJobs", input);
  }

  listDatasets(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListDatasets", input);
  }

  listExplainabilities(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListExplainabilities", input);
  }

  listExplainabilityExports(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListExplainabilityExports", input);
  }

  listForecastExportJobs(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListForecastExportJobs", input);
  }

  listForecasts(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListForecasts", input);
  }

  listMonitorEvaluations(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListMonitorEvaluations", input);
  }

  listMonitors(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListMonitors", input);
  }

  listPredictorBacktestExportJobs(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListPredictorBacktestExportJobs", input);
  }

  listPredictors(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListPredictors", input);
  }

  listTagsForResource(input: OperationInput): Promise<JsonObject> {
    return this.request("ListTagsForResource", input);
  }

  listWhatIfAnalyses(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListWhatIfAnalyses", input);
  }

  listWhatIfForecastExports(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListWhatIfForecastExports", input);
  }

  listWhatIfForecasts(input: PagedInput = {}): Promise<JsonObject> {
    return this.#paged("ListWhatIfForecasts", input);
  }

  resumeResource(input: OperationInput): Promise<JsonObject> {
    return this.request("ResumeResource", input);
  }

  stopResource(input: OperationInput): Promise<JsonObject> {
    return this.request("StopResource", input);
  }

  tagResource(input: OperationInput): Promise<JsonObject> {
    return this.request("TagResource", input);
  }

  untagResource(input: OperationInput): Promise<JsonObject> {
    return this.request("UntagResource", input);
  }

  updateDatasetGroup(input: OperationInput): Promise<JsonObject> {
    return this.request("UpdateDatasetGroup", input);
  }
}

/** Convenience factory mirroring the other Orchid SDK packages. */
export const createClient = (config: ClientConfig = {}): ForecastClient => new ForecastClient(config);
