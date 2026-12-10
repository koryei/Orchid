/**
 * Zero-dependency TypeScript SDK for the Salesforce Einstein Vision & Language API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`, `FormData`),
 * so the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = Record<string, QueryValue>;

export type FilePart = string | Blob;
export type FormValue = string | number | boolean | Blob | undefined;

export interface RequestOptions {
  readonly pathParams?: Record<string, string>;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly form?: object | FormData;
  readonly formUrlEncoded?: Record<string, FormValue>;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

export interface ApiUsage {
  readonly endsAt?: string;
  readonly id?: string;
  readonly licenseId?: string;
  readonly object?: string;
  readonly organizationId?: string;
  readonly planData?: PlanData[];
  readonly predictionsMax?: number;
  readonly predictionsUsed?: number;
  readonly startsAt?: string;
}

export interface PlanData {
  readonly amount?: number;
  readonly plan?: string;
  readonly source?: string;
}

export interface ApiUsageList {
  readonly data?: ApiUsage[];
  readonly object?: string;
}

export interface Label {
  readonly datasetId?: number;
  readonly id?: number;
  readonly name?: string;
  readonly numExamples?: number;
}

export interface LabelSummary {
  readonly labels?: Label[];
}

export interface Dataset {
  readonly available?: boolean;
  readonly createdAt?: string;
  readonly id?: number;
  readonly labelSummary?: LabelSummary;
  readonly language?: string;
  readonly name?: string;
  readonly numOfDuplicates?: number;
  readonly object?: string;
  readonly statusMsg?: string;
  readonly totalExamples?: number;
  readonly totalLabels?: number;
  readonly type?: string;
  readonly updatedAt?: string;
}

export interface DatasetList {
  readonly data?: Dataset[];
  readonly object?: string;
}

export interface DeletionResponse {
  readonly deletedObjectId?: string;
  readonly id?: string;
  readonly message?: string;
  readonly object?: string;
  readonly organizationId?: string;
  readonly progress?: number;
  readonly status?: string;
  readonly type?: string;
}

export interface Example {
  readonly createdAt?: string;
  readonly id?: number;
  readonly label?: Label;
  readonly location?: string;
  readonly name?: string;
  readonly object?: string;
}

export interface ExampleList {
  readonly data?: Example[];
  readonly object?: string;
}

export interface Model {
  readonly algorithm?: string;
  readonly createdAt?: string;
  readonly datasetId?: number;
  readonly datasetVersionId?: number;
  readonly failureMsg?: string;
  readonly language?: string;
  readonly modelId?: string;
  readonly modelType?: string;
  readonly name?: string;
  readonly object?: string;
  readonly progress?: number;
  readonly status?: string;
  readonly updatedAt?: string;
}

export interface ModelList {
  readonly data?: Model[];
  readonly object?: string;
}

export interface Metrics {
  readonly algorithm?: string;
  readonly createdAt?: string;
  readonly id?: string;
  readonly language?: string;
  readonly metricsData?: Record<string, unknown>;
  readonly object?: string;
}

export interface LearningCurve {
  readonly epoch?: Record<string, unknown>;
  readonly epochResults?: Record<string, unknown>;
  readonly metricsData?: Record<string, unknown>;
  readonly object?: string;
}

export interface LearningCurveList {
  readonly data?: LearningCurve[];
  readonly object?: string;
}

export interface TrainResponse {
  readonly algorithm?: string;
  readonly createdAt?: string;
  readonly datasetId?: number;
  readonly datasetVersionId?: number;
  readonly epochs?: number;
  readonly failureMsg?: string;
  readonly language?: string;
  readonly learningRate?: number;
  readonly modelId?: string;
  readonly modelType?: string;
  readonly name?: string;
  readonly object?: string;
  readonly progress?: number;
  readonly queuePosition?: number;
  readonly status?: string;
  readonly trainParams?: string;
  readonly trainStats?: string;
  readonly updatedAt?: string;
}

export interface GenerateAccessTokenResponse {
  readonly access_token?: string;
  readonly expires_in?: string;
  readonly refresh_token?: string;
  readonly token_type?: string;
}

export interface LabelResult {
  readonly label?: string;
  readonly probability?: number;
}

export interface IntentPredictRequest {
  readonly document: string;
  readonly modelId: string;
  readonly numResults?: number;
  readonly sampleId?: string;
}

export interface IntentPredictResponse {
  readonly object?: string;
  readonly probabilities?: LabelResult[];
  readonly sampleId?: string;
}

export interface SentimentPredictRequest {
  readonly document: string;
  readonly modelId: string;
  readonly numResults?: number;
  readonly sampleId?: string;
}

export interface SentimentPredictResponse {
  readonly object?: string;
  readonly probabilities?: LabelResult[];
  readonly sampleId?: string;
}

export interface ImageClassificationRequest {
  readonly modelId: string;
  readonly numResults?: number;
  readonly sampleBase64Content?: string;
  readonly sampleId?: string;
  readonly sampleLocation?: string;
}

export interface ImageClassificationResponse {
  readonly object?: string;
  readonly probabilities?: LabelResult[];
  readonly sampleId?: string;
}

export interface ObjectDetectionRequest {
  readonly modelId: string;
  readonly sampleBase64Content?: string;
  readonly sampleId?: string;
  readonly sampleLocation?: string;
}

export interface DetectionResult {
  readonly boundingBox?: BoundingBox;
  readonly label?: string;
  readonly probability?: number;
}

export interface ObjectDetectionResponse {
  readonly object?: string;
  readonly probabilities?: DetectionResult[];
  readonly sampleId?: string;
}

export interface BoundingBox {
  readonly maxX?: number;
  readonly maxY?: number;
  readonly minX?: number;
  readonly minY?: number;
}

export interface OCRResult {
  readonly attributes?: Record<string, unknown>;
  readonly boundingBox?: BoundingBox;
  readonly label?: string;
  readonly probability?: number;
}

export interface OCRPredictResponse {
  readonly object?: string;
  readonly probabilities?: OCRResult[];
  readonly sampleId?: string;
  readonly task?: string;
}

export interface PredictionErrorResponse {
  readonly message?: string;
  readonly object?: string;
}

export type LanguageDatasetForm = {
  readonly data?: FilePart;
  readonly name?: string;
  readonly path?: string;
  readonly type?: "text-intent" | "text-sentiment";
};

export type VisionDatasetForm = {
  readonly data?: FilePart;
  readonly name?: string;
  readonly path?: string;
  readonly type?: "image" | "image-detection" | "image-multi-label";
};

export type CreateDatasetForm = {
  readonly labels?: string;
  readonly name?: string;
  readonly type?: "image" | "image-multi-label";
};

export type LanguageTrainForm = {
  readonly algorithm?: string;
  readonly datasetId?: number;
  readonly epochs?: number;
  readonly learningRate?: number;
  readonly name?: string;
  readonly trainParams?: Record<string, unknown>;
};

export type LanguageRetrainForm = {
  readonly algorithm?: string;
  readonly epochs?: number;
  readonly learningRate?: number;
  readonly modelId?: string;
  readonly trainParams?: Record<string, unknown>;
};

export type VisionTrainForm = LanguageTrainForm;
export type VisionRetrainForm = LanguageRetrainForm;

export type OAuthTokenRequest = {
  readonly assertion?: string;
  readonly grant_type?: "urn:ietf:params:oauth:grant-type:jwt-bearer" | "refresh_token";
  readonly refresh_token?: string;
  readonly scope?: string;
  readonly valid_for?: number;
};

const DEFAULT_BASE_URL = "https://api.einstein.ai";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodeSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toFormData(payload: object): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    if (value instanceof Blob) form.append(key, value);
    else if (typeof value === "object") form.append(key, JSON.stringify(value));
    else form.append(key, String(value));
  }
  return form;
}

function buildBody(options: RequestOptions, headers: Headers): BodyInit | undefined {
  if (options.form !== undefined) {
    return options.form instanceof FormData ? options.form : toFormData(options.form);
  }
  if (options.formUrlEncoded !== undefined) {
    headers.set("Content-Type", "application/x-www-form-urlencoded");
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(options.formUrlEncoded)) {
      if (value !== undefined) params.set(key, String(value));
    }
    return params.toString();
  }
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    return JSON.stringify(options.body);
  }
  return undefined;
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/apiusage", operationId: "getApiUsagePlansV2" },
  { method: "GET", path: "/v2/language/datasets", operationId: "listDatasets" },
  { method: "POST", path: "/v2/language/datasets/upload", operationId: "uploadDatasetAsync" },
  { method: "POST", path: "/v2/language/datasets/upload/sync", operationId: "uploadDatasetSync" },
  { method: "DELETE", path: "/v2/language/datasets/{datasetId}", operationId: "deleteDataset" },
  { method: "GET", path: "/v2/language/datasets/{datasetId}", operationId: "getDataset" },
  { method: "GET", path: "/v2/language/datasets/{datasetId}/examples", operationId: "getExamples" },
  { method: "GET", path: "/v2/language/datasets/{datasetId}/models", operationId: "getTrainedModels" },
  { method: "PUT", path: "/v2/language/datasets/{datasetId}/upload", operationId: "updateDatasetAsync" },
  { method: "GET", path: "/v2/language/deletion/{id}", operationId: "get" },
  { method: "GET", path: "/v2/language/examples", operationId: "getExamplesByLabel" },
  { method: "POST", path: "/v2/language/feedback", operationId: "provideFeedback" },
  { method: "POST", path: "/v2/language/intent", operationId: "intentMultipart" },
  { method: "DELETE", path: "/v2/language/models/{modelId}", operationId: "deleteModel" },
  { method: "GET", path: "/v2/language/models/{modelId}", operationId: "getTrainedModelMetrics" },
  { method: "GET", path: "/v2/language/models/{modelId}/lc", operationId: "getTrainedModelLearningCurve" },
  { method: "POST", path: "/v2/language/retrain", operationId: "retrain" },
  { method: "POST", path: "/v2/language/sentiment", operationId: "sentimentMultipart" },
  { method: "POST", path: "/v2/language/train", operationId: "train" },
  { method: "GET", path: "/v2/language/train/{modelId}", operationId: "getTrainStatusAndProgress" },
  { method: "POST", path: "/v2/oauth2/token", operationId: "generateTokenV2" },
  { method: "DELETE", path: "/v2/oauth2/tokens/{token}", operationId: "revokeRefreshTokenV2" },
  { method: "PUT", path: "/v2/vision/bulkfeedback", operationId: "updateDatasetAsync_1" },
  { method: "GET", path: "/v2/vision/datasets", operationId: "listDatasets_1" },
  { method: "POST", path: "/v2/vision/datasets", operationId: "createDataset" },
  { method: "POST", path: "/v2/vision/datasets/upload", operationId: "uploadDatasetAsync_1" },
  { method: "POST", path: "/v2/vision/datasets/upload/sync", operationId: "uploadDatasetSync_1" },
  { method: "DELETE", path: "/v2/vision/datasets/{datasetId}", operationId: "deleteDataset_1" },
  { method: "GET", path: "/v2/vision/datasets/{datasetId}", operationId: "getDataset_1" },
  { method: "GET", path: "/v2/vision/datasets/{datasetId}/examples", operationId: "getExamples_1" },
  { method: "POST", path: "/v2/vision/datasets/{datasetId}/examples", operationId: "addExample" },
  { method: "GET", path: "/v2/vision/datasets/{datasetId}/models", operationId: "getTrainedModels_1" },
  { method: "PUT", path: "/v2/vision/datasets/{datasetId}/upload", operationId: "updateDatasetAsync_2" },
  { method: "GET", path: "/v2/vision/deletion/{id}", operationId: "get_1" },
  { method: "POST", path: "/v2/vision/detect", operationId: "detectMultipart" },
  { method: "GET", path: "/v2/vision/examples", operationId: "getExamplesByLabel_1" },
  { method: "POST", path: "/v2/vision/feedback", operationId: "provideFeedback_1" },
  { method: "DELETE", path: "/v2/vision/models/{modelId}", operationId: "deleteModel_1" },
  { method: "GET", path: "/v2/vision/models/{modelId}", operationId: "getTrainedModelMetrics_1" },
  { method: "GET", path: "/v2/vision/models/{modelId}/lc", operationId: "getTrainedModelLearningCurve_1" },
  { method: "POST", path: "/v2/vision/ocr", operationId: "ocrMultipart" },
  { method: "POST", path: "/v2/vision/predict", operationId: "predictMultipart" },
  { method: "POST", path: "/v2/vision/retrain", operationId: "retrain_1" },
  { method: "POST", path: "/v2/vision/train", operationId: "train_1" },
  { method: "GET", path: "/v2/vision/train/{modelId}", operationId: "getTrainStatusAndProgress_1" },
];

export class EinsteinClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertHeader(key, value);
    }
    if (config.accessToken) headers.Authorization = `Bearer ${assertHeader("Authorization", config.accessToken)}`;
    this.defaultHeaders = headers;
  }

  async request<T>(method: HttpMethod, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, options.pathParams, options.query).toString();
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, assertHeader(key, value));
      }
      const body = buildBody(options, headers);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Einstein request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  getApiUsage(): Promise<ApiUsageList> {
    return this.request<ApiUsageList>("GET", "/v2/apiusage");
  }

  listLanguageDatasets(query?: { offset?: string; count?: string; global?: boolean }): Promise<DatasetList> {
    return this.request<DatasetList>("GET", "/v2/language/datasets", { query });
  }

  uploadDatasetAsync(form: LanguageDatasetForm): Promise<Dataset> {
    return this.request<Dataset>("POST", "/v2/language/datasets/upload", { form });
  }

  uploadDatasetSync(form: LanguageDatasetForm): Promise<Dataset> {
    return this.request<Dataset>("POST", "/v2/language/datasets/upload/sync", { form });
  }

  deleteDataset(datasetId: string): Promise<DeletionResponse> {
    return this.request<DeletionResponse>("DELETE", "/v2/language/datasets/{datasetId}", {
      pathParams: { datasetId },
    });
  }

  getDataset(datasetId: string): Promise<Dataset> {
    return this.request<Dataset>("GET", "/v2/language/datasets/{datasetId}", { pathParams: { datasetId } });
  }

  getExamples(
    datasetId: string,
    query?: { offset?: string; count?: string; source?: "all" | "feedback" | "upload" }
  ): Promise<ExampleList> {
    return this.request<ExampleList>("GET", "/v2/language/datasets/{datasetId}/examples", {
      pathParams: { datasetId },
      query,
    });
  }

  getTrainedModels(datasetId: string, query?: { offset?: string; count?: string }): Promise<ModelList> {
    return this.request<ModelList>("GET", "/v2/language/datasets/{datasetId}/models", {
      pathParams: { datasetId },
      query,
    });
  }

  updateDatasetAsync(datasetId: string, form: { data?: FilePart; type?: string }): Promise<Dataset> {
    return this.request<Dataset>("PUT", "/v2/language/datasets/{datasetId}/upload", {
      pathParams: { datasetId },
      form,
    });
  }

  getDeletionStatus(id: string): Promise<DeletionResponse> {
    return this.request<DeletionResponse>("GET", "/v2/language/deletion/{id}", { pathParams: { id } });
  }

  getExamplesByLabel(query?: { labelId?: string; offset?: string; count?: string }): Promise<ExampleList> {
    return this.request<ExampleList>("GET", "/v2/language/examples", { query });
  }

  provideFeedback(form: {
    document?: string;
    expectedLabel?: string;
    modelId?: string;
    name?: string;
  }): Promise<Example> {
    return this.request<Example>("POST", "/v2/language/feedback", { form });
  }

  intent(payload: IntentPredictRequest | FormData): Promise<IntentPredictResponse> {
    return this.request<IntentPredictResponse>("POST", "/v2/language/intent", bodyOrForm(payload));
  }

  deleteModel(modelId: string): Promise<DeletionResponse> {
    return this.request<DeletionResponse>("DELETE", "/v2/language/models/{modelId}", { pathParams: { modelId } });
  }

  getTrainedModelMetrics(modelId: string): Promise<Metrics> {
    return this.request<Metrics>("GET", "/v2/language/models/{modelId}", { pathParams: { modelId } });
  }

  getTrainedModelLearningCurve(modelId: string, query?: { offset?: string; count?: string }): Promise<LearningCurveList> {
    return this.request<LearningCurveList>("GET", "/v2/language/models/{modelId}/lc", {
      pathParams: { modelId },
      query,
    });
  }

  retrain(form: LanguageRetrainForm): Promise<TrainResponse> {
    return this.request<TrainResponse>("POST", "/v2/language/retrain", { form });
  }

  sentiment(payload: SentimentPredictRequest | FormData): Promise<SentimentPredictResponse> {
    return this.request<SentimentPredictResponse>("POST", "/v2/language/sentiment", bodyOrForm(payload));
  }

  train(form: LanguageTrainForm): Promise<TrainResponse> {
    return this.request<TrainResponse>("POST", "/v2/language/train", { form });
  }

  getTrainStatusAndProgress(modelId: string): Promise<TrainResponse> {
    return this.request<TrainResponse>("GET", "/v2/language/train/{modelId}", { pathParams: { modelId } });
  }

  generateToken(request: OAuthTokenRequest): Promise<GenerateAccessTokenResponse> {
    return this.request<GenerateAccessTokenResponse>("POST", "/v2/oauth2/token", { formUrlEncoded: request });
  }

  revokeRefreshToken(token: string): Promise<void> {
    return this.request<void>("DELETE", "/v2/oauth2/tokens/{token}", { pathParams: { token } });
  }

  updateVisionDatasetBulkFeedback(form: { data?: FilePart; modelId?: string }): Promise<Dataset> {
    return this.request<Dataset>("PUT", "/v2/vision/bulkfeedback", { form });
  }

  listVisionDatasets(query?: { offset?: string; count?: string; global?: boolean }): Promise<DatasetList> {
    return this.request<DatasetList>("GET", "/v2/vision/datasets", { query });
  }

  createVisionDataset(form: CreateDatasetForm): Promise<Dataset> {
    return this.request<Dataset>("POST", "/v2/vision/datasets", { form });
  }

  uploadVisionDatasetAsync(form: VisionDatasetForm): Promise<Dataset> {
    return this.request<Dataset>("POST", "/v2/vision/datasets/upload", { form });
  }

  uploadVisionDatasetSync(form: VisionDatasetForm): Promise<Dataset> {
    return this.request<Dataset>("POST", "/v2/vision/datasets/upload/sync", { form });
  }

  deleteVisionDataset(datasetId: string): Promise<DeletionResponse> {
    return this.request<DeletionResponse>("DELETE", "/v2/vision/datasets/{datasetId}", {
      pathParams: { datasetId },
    });
  }

  getVisionDataset(datasetId: string): Promise<Dataset> {
    return this.request<Dataset>("GET", "/v2/vision/datasets/{datasetId}", { pathParams: { datasetId } });
  }

  getVisionExamples(
    datasetId: string,
    query?: { offset?: string; count?: string; source?: "all" | "feedback" | "upload" }
  ): Promise<ExampleList> {
    return this.request<ExampleList>("GET", "/v2/vision/datasets/{datasetId}/examples", {
      pathParams: { datasetId },
      query,
    });
  }

  addExample(datasetId: string, form: { data?: FilePart; labelId?: number; name?: string }): Promise<Example> {
    return this.request<Example>("POST", "/v2/vision/datasets/{datasetId}/examples", {
      pathParams: { datasetId },
      form,
    });
  }

  getVisionTrainedModels(datasetId: string, query?: { offset?: string; count?: string }): Promise<ModelList> {
    return this.request<ModelList>("GET", "/v2/vision/datasets/{datasetId}/models", {
      pathParams: { datasetId },
      query,
    });
  }

  updateVisionDatasetAsync(datasetId: string, form: { data?: FilePart; path?: string }): Promise<Dataset> {
    return this.request<Dataset>("PUT", "/v2/vision/datasets/{datasetId}/upload", {
      pathParams: { datasetId },
      form,
    });
  }

  getVisionDeletionStatus(id: string): Promise<DeletionResponse> {
    return this.request<DeletionResponse>("GET", "/v2/vision/deletion/{id}", { pathParams: { id } });
  }

  detect(payload: ObjectDetectionRequest | FormData): Promise<ObjectDetectionResponse> {
    return this.request<ObjectDetectionResponse>("POST", "/v2/vision/detect", bodyOrForm(payload));
  }

  getVisionExamplesByLabel(query?: { labelId?: string; offset?: string; count?: string }): Promise<ExampleList> {
    return this.request<ExampleList>("GET", "/v2/vision/examples", { query });
  }

  provideVisionFeedback(form: {
    data?: FilePart;
    expectedLabel?: string;
    modelId?: string;
    name?: string;
  }): Promise<Example> {
    return this.request<Example>("POST", "/v2/vision/feedback", { form });
  }

  deleteVisionModel(modelId: string): Promise<DeletionResponse> {
    return this.request<DeletionResponse>("DELETE", "/v2/vision/models/{modelId}", { pathParams: { modelId } });
  }

  getVisionModelMetrics(modelId: string): Promise<Metrics> {
    return this.request<Metrics>("GET", "/v2/vision/models/{modelId}", { pathParams: { modelId } });
  }

  getVisionModelLearningCurve(modelId: string, query?: { offset?: string; count?: string }): Promise<LearningCurveList> {
    return this.request<LearningCurveList>("GET", "/v2/vision/models/{modelId}/lc", {
      pathParams: { modelId },
      query,
    });
  }

  ocr(form: {
    modelId?: string;
    sampleContent?: FilePart;
    sampleId?: string;
    sampleLocation?: string;
    task?: string;
  }): Promise<OCRPredictResponse> {
    return this.request<OCRPredictResponse>("POST", "/v2/vision/ocr", { form });
  }

  predict(payload: ImageClassificationRequest | FormData): Promise<ImageClassificationResponse> {
    return this.request<ImageClassificationResponse>("POST", "/v2/vision/predict", bodyOrForm(payload));
  }

  retrainVision(form: VisionRetrainForm): Promise<TrainResponse> {
    return this.request<TrainResponse>("POST", "/v2/vision/retrain", { form });
  }

  trainVision(form: VisionTrainForm): Promise<TrainResponse> {
    return this.request<TrainResponse>("POST", "/v2/vision/train", { form });
  }

  getVisionTrainStatus(modelId: string): Promise<TrainResponse> {
    return this.request<TrainResponse>("GET", "/v2/vision/train/{modelId}", { pathParams: { modelId } });
  }
}

function bodyOrForm(payload: object): RequestOptions {
  return payload instanceof FormData ? { form: payload } : { body: payload };
}

export function createClient(config: ClientConfig = {}): EinsteinClient {
  return new EinsteinClient(config);
}
