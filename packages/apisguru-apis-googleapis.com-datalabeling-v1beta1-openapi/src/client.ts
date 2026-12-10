/**
 * Zero-dependency TypeScript SDK for the Google Cloud Data Labeling API
 * (`apisguru-apis-googleapis.com-datalabeling-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "datalabeling.projects.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "datalabeling.projects.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "datalabeling.projects.evaluationJobs.patch" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "datalabeling.projects.operations.list" },
  { method: "GET", path: "/v1beta1/{name}:cancel", operationId: "datalabeling.projects.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:exportData", operationId: "datalabeling.projects.datasets.exportData" },
  { method: "POST", path: "/v1beta1/{name}:importData", operationId: "datalabeling.projects.datasets.importData" },
  { method: "POST", path: "/v1beta1/{name}:pause", operationId: "datalabeling.projects.evaluationJobs.pause" },
  { method: "POST", path: "/v1beta1/{name}:resume", operationId: "datalabeling.projects.evaluationJobs.resume" },
  {
    method: "GET",
    path: "/v1beta1/{parent}/annotatedDatasets",
    operationId: "datalabeling.projects.datasets.annotatedDatasets.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/annotationSpecSets",
    operationId: "datalabeling.projects.annotationSpecSets.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/annotationSpecSets",
    operationId: "datalabeling.projects.annotationSpecSets.create",
  },
  { method: "GET", path: "/v1beta1/{parent}/dataItems", operationId: "datalabeling.projects.datasets.dataItems.list" },
  { method: "GET", path: "/v1beta1/{parent}/datasets", operationId: "datalabeling.projects.datasets.list" },
  { method: "POST", path: "/v1beta1/{parent}/datasets", operationId: "datalabeling.projects.datasets.create" },
  {
    method: "GET",
    path: "/v1beta1/{parent}/evaluationJobs",
    operationId: "datalabeling.projects.evaluationJobs.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/evaluationJobs",
    operationId: "datalabeling.projects.evaluationJobs.create",
  },
  { method: "GET", path: "/v1beta1/{parent}/evaluations:search", operationId: "datalabeling.projects.evaluations.search" },
  {
    method: "POST",
    path: "/v1beta1/{parent}/exampleComparisons:search",
    operationId: "datalabeling.projects.datasets.evaluations.exampleComparisons.search",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/examples",
    operationId: "datalabeling.projects.datasets.annotatedDatasets.examples.list",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/feedbackMessages",
    operationId: "datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.feedbackMessages.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/feedbackMessages",
    operationId: "datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.feedbackMessages.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/feedbackThreads",
    operationId: "datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.list",
  },
  { method: "POST", path: "/v1beta1/{parent}/image:label", operationId: "datalabeling.projects.datasets.image.label" },
  { method: "GET", path: "/v1beta1/{parent}/instructions", operationId: "datalabeling.projects.instructions.list" },
  { method: "POST", path: "/v1beta1/{parent}/instructions", operationId: "datalabeling.projects.instructions.create" },
  { method: "POST", path: "/v1beta1/{parent}/text:label", operationId: "datalabeling.projects.datasets.text.label" },
  { method: "POST", path: "/v1beta1/{parent}/video:label", operationId: "datalabeling.projects.datasets.video.label" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely typed JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A long-running operation resource. */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: RpcStatus;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** A google.rpc.Status error payload. */
export interface RpcStatus extends JsonObject {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A google.protobuf.Empty response payload. */
export interface Empty extends JsonObject {}

/** A dataset holding user data. */
export interface Dataset extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly createTime?: string;
  readonly dataItemCount?: string;
  readonly inputConfigs?: readonly JsonObject[];
  readonly blockingResources?: readonly string[];
  readonly lastMigrateTime?: string;
}

/** A set of label definitions. */
export interface AnnotationSpecSet extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly annotationSpecs?: readonly JsonObject[];
  readonly blockingResources?: readonly string[];
}

/** A continuous evaluation job. */
export interface EvaluationJob extends JsonObject {
  readonly name?: string;
  readonly description?: string;
  readonly annotationSpecSet?: string;
  readonly modelVersion?: string;
  readonly schedule?: string;
  readonly state?: string;
  readonly createTime?: string;
  readonly labelMissingGroundTruth?: boolean;
  readonly evaluationJobConfig?: JsonObject;
  readonly attempts?: readonly JsonObject[];
}

/** A feedback message inside a feedback thread. */
export interface FeedbackMessage extends JsonObject {
  readonly name?: string;
  readonly body?: string;
  readonly createTime?: string;
  readonly image?: string;
}

/** An instruction describing how a labeling task must be performed. */
export interface Instruction extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly dataType?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly pdfInstruction?: JsonObject;
}

/** A human annotation configuration block. */
export interface HumanAnnotationConfig extends JsonObject {
  readonly annotatedDatasetDisplayName?: string;
  readonly annotatedDatasetDescription?: string;
  readonly contributorEmails?: readonly string[];
  readonly instruction?: string;
  readonly labelGroup?: string;
  readonly languageCode?: string;
  readonly questionDuration?: string;
  readonly replicaCount?: number;
  readonly userEmailAddress?: string;
}

/** Common pagination / filtering query parameters. */
export interface PageParams {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Response of `GET /v1beta1/{name}/operations`. */
export interface ListOperationsResponse extends JsonObject {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/annotatedDatasets`. */
export interface ListAnnotatedDatasetsResponse extends JsonObject {
  readonly annotatedDatasets?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/annotationSpecSets`. */
export interface ListAnnotationSpecSetsResponse extends JsonObject {
  readonly annotationSpecSets?: readonly AnnotationSpecSet[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/dataItems`. */
export interface ListDataItemsResponse extends JsonObject {
  readonly dataItems?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/datasets`. */
export interface ListDatasetsResponse extends JsonObject {
  readonly datasets?: readonly Dataset[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/evaluationJobs`. */
export interface ListEvaluationJobsResponse extends JsonObject {
  readonly evaluationJobs?: readonly EvaluationJob[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/examples`. */
export interface ListExamplesResponse extends JsonObject {
  readonly examples?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/feedbackMessages`. */
export interface ListFeedbackMessagesResponse extends JsonObject {
  readonly feedbackMessages?: readonly FeedbackMessage[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/feedbackThreads`. */
export interface ListFeedbackThreadsResponse extends JsonObject {
  readonly feedbackThreads?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/instructions`. */
export interface ListInstructionsResponse extends JsonObject {
  readonly instructions?: readonly Instruction[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta1/{parent}/evaluations:search`. */
export interface SearchEvaluationsResponse extends JsonObject {
  readonly evaluations?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `POST /v1beta1/{parent}/exampleComparisons:search`. */
export interface SearchExampleComparisonsResponse extends JsonObject {
  readonly exampleComparisons?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
  accessToken?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://datalabeling.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Invalid path segment");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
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

/**
 * Typed client for the Google Cloud Data Labeling API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const datasets = await client.listDatasets("projects/my-project");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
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

  /** `DELETE /v1beta1/{name}` — deletes a long-running operation. */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("DELETE", "/v1beta1/{name}", { name }, undefined, undefined, options);
  }

  /** `GET /v1beta1/{name}` — gets the latest state of a long-running operation. */
  getOperation(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("GET", "/v1beta1/{name}", { name }, { filter: params.filter }, undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — updates an evaluation job. */
  patchEvaluationJob(
    name: string,
    body: EvaluationJob,
    params: { readonly updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<EvaluationJob> {
    return this.call<EvaluationJob>(
      "PATCH",
      "/v1beta1/{name}",
      { name },
      { updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v1beta1/{name}/operations` — lists operations matching a filter. */
  listOperations(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.call<ListOperationsResponse>("GET", "/v1beta1/{name}/operations", { name }, { ...params }, undefined, options);
  }

  /** `GET /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("GET", "/v1beta1/{name}:cancel", { name }, undefined, undefined, options);
  }

  /** `POST /v1beta1/{name}:exportData` — exports data and annotations from a dataset. */
  exportData(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:exportData", { name }, undefined, body, options);
  }

  /** `POST /v1beta1/{name}:importData` — imports data into a dataset. */
  importData(name: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:importData", { name }, undefined, body, options);
  }

  /** `POST /v1beta1/{name}:pause` — pauses an evaluation job. */
  pauseEvaluationJob(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("POST", "/v1beta1/{name}:pause", { name }, undefined, body, options);
  }

  /** `POST /v1beta1/{name}:resume` — resumes a paused evaluation job. */
  resumeEvaluationJob(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("POST", "/v1beta1/{name}:resume", { name }, undefined, body, options);
  }

  /** `GET /v1beta1/{parent}/annotatedDatasets` — lists annotated datasets for a dataset. */
  listAnnotatedDatasets(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAnnotatedDatasetsResponse> {
    return this.call<ListAnnotatedDatasetsResponse>(
      "GET",
      "/v1beta1/{parent}/annotatedDatasets",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/annotationSpecSets` — lists annotation spec sets for a project. */
  listAnnotationSpecSets(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAnnotationSpecSetsResponse> {
    return this.call<ListAnnotationSpecSetsResponse>(
      "GET",
      "/v1beta1/{parent}/annotationSpecSets",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/annotationSpecSets` — creates an annotation spec set. */
  createAnnotationSpecSet(
    parent: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<AnnotationSpecSet> {
    return this.call<AnnotationSpecSet>(
      "POST",
      "/v1beta1/{parent}/annotationSpecSets",
      { parent },
      undefined,
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/dataItems` — lists data items in a dataset. */
  listDataItems(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListDataItemsResponse> {
    return this.call<ListDataItemsResponse>(
      "GET",
      "/v1beta1/{parent}/dataItems",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/datasets` — lists datasets under a project. */
  listDatasets(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListDatasetsResponse> {
    return this.call<ListDatasetsResponse>(
      "GET",
      "/v1beta1/{parent}/datasets",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/datasets` — creates a dataset. */
  createDataset(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Dataset> {
    return this.call<Dataset>("POST", "/v1beta1/{parent}/datasets", { parent }, undefined, body, options);
  }

  /** `GET /v1beta1/{parent}/evaluationJobs` — lists evaluation jobs within a project. */
  listEvaluationJobs(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListEvaluationJobsResponse> {
    return this.call<ListEvaluationJobsResponse>(
      "GET",
      "/v1beta1/{parent}/evaluationJobs",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/evaluationJobs` — creates an evaluation job. */
  createEvaluationJob(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<EvaluationJob> {
    return this.call<EvaluationJob>(
      "POST",
      "/v1beta1/{parent}/evaluationJobs",
      { parent },
      undefined,
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/evaluations:search` — searches evaluations within a project. */
  searchEvaluations(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<SearchEvaluationsResponse> {
    return this.call<SearchEvaluationsResponse>(
      "GET",
      "/v1beta1/{parent}/evaluations:search",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/exampleComparisons:search` — searches example comparisons. */
  searchExampleComparisons(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<SearchExampleComparisonsResponse> {
    return this.call<SearchExampleComparisonsResponse>(
      "POST",
      "/v1beta1/{parent}/exampleComparisons:search",
      { parent },
      undefined,
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/examples` — lists examples in an annotated dataset. */
  listExamples(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListExamplesResponse> {
    return this.call<ListExamplesResponse>(
      "GET",
      "/v1beta1/{parent}/examples",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/feedbackMessages` — lists feedback messages. */
  listFeedbackMessages(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListFeedbackMessagesResponse> {
    return this.call<ListFeedbackMessagesResponse>(
      "GET",
      "/v1beta1/{parent}/feedbackMessages",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/feedbackMessages` — creates a feedback message. */
  createFeedbackMessage(parent: string, body: FeedbackMessage, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/feedbackMessages",
      { parent },
      undefined,
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/feedbackThreads` — lists feedback threads. */
  listFeedbackThreads(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListFeedbackThreadsResponse> {
    return this.call<ListFeedbackThreadsResponse>(
      "GET",
      "/v1beta1/{parent}/feedbackThreads",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/image:label` — starts an image labeling task. */
  labelImage(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/image:label", { parent }, undefined, body, options);
  }

  /** `GET /v1beta1/{parent}/instructions` — lists instructions for a project. */
  listInstructions(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListInstructionsResponse> {
    return this.call<ListInstructionsResponse>(
      "GET",
      "/v1beta1/{parent}/instructions",
      { parent },
      { ...params },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/instructions` — creates an instruction. */
  createInstruction(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/instructions", { parent }, undefined, body, options);
  }

  /** `POST /v1beta1/{parent}/text:label` — starts a text labeling task. */
  labelText(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/text:label", { parent }, undefined, body, options);
  }

  /** `POST /v1beta1/{parent}/video:label` — starts a video labeling task. */
  labelVideo(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/video:label", { parent }, undefined, body, options);
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { key: this.apiKey, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
