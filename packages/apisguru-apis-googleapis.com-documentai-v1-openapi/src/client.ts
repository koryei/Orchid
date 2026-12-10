/**
 * Zero-dependency TypeScript SDK for the Cloud Document AI API
 * (`apisguru-apis-googleapis.com-documentai-v1-openapi`).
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
  { method: "POST", path: "/v1/{humanReviewConfig}:reviewDocument", operationId: "documentai.projects.locations.processors.humanReviewConfig.reviewDocument" },
  { method: "DELETE", path: "/v1/{name}", operationId: "documentai.projects.locations.processors.processorVersions.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "documentai.projects.operations.get" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "documentai.projects.locations.list" },
  { method: "POST", path: "/v1/{name}:batchProcess", operationId: "documentai.projects.locations.processors.processorVersions.batchProcess" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "documentai.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:deploy", operationId: "documentai.projects.locations.processors.processorVersions.deploy" },
  { method: "POST", path: "/v1/{name}:disable", operationId: "documentai.projects.locations.processors.disable" },
  { method: "POST", path: "/v1/{name}:enable", operationId: "documentai.projects.locations.processors.enable" },
  { method: "POST", path: "/v1/{name}:process", operationId: "documentai.projects.locations.processors.processorVersions.process" },
  { method: "POST", path: "/v1/{name}:undeploy", operationId: "documentai.projects.locations.processors.processorVersions.undeploy" },
  { method: "GET", path: "/v1/{parent}/evaluations", operationId: "documentai.projects.locations.processors.processorVersions.evaluations.list" },
  { method: "GET", path: "/v1/{parent}/processorTypes", operationId: "documentai.projects.locations.processorTypes.list" },
  { method: "GET", path: "/v1/{parent}/processorVersions", operationId: "documentai.projects.locations.processors.processorVersions.list" },
  { method: "POST", path: "/v1/{parent}/processorVersions:train", operationId: "documentai.projects.locations.processors.processorVersions.train" },
  { method: "GET", path: "/v1/{parent}/processors", operationId: "documentai.projects.locations.processors.list" },
  { method: "POST", path: "/v1/{parent}/processors", operationId: "documentai.projects.locations.processors.create" },
  { method: "GET", path: "/v1/{parent}:fetchProcessorTypes", operationId: "documentai.projects.locations.fetchProcessorTypes" },
  { method: "POST", path: "/v1/{processorVersion}:evaluateProcessorVersion", operationId: "documentai.projects.locations.processors.processorVersions.evaluateProcessorVersion" },
  { method: "POST", path: "/v1/{processor}:setDefaultProcessorVersion", operationId: "documentai.projects.locations.processors.setDefaultProcessorVersion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter (resource names may contain slashes). */
export type PathValue = string | number;

/** Arbitrary JSON object returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** The `google.rpc.Status` error model. */
export interface RpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation (`GoogleLongrunningOperation`). */
export interface OperationResult {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: RpcStatus;
}

/** The document interchange payload produced by Document AI. */
export interface DocumentPayload {
  readonly uri?: string;
  readonly mimeType?: string;
  readonly text?: string;
  readonly content?: string;
  readonly pages?: readonly JsonObject[];
  readonly entities?: readonly JsonObject[];
  readonly revisions?: readonly JsonObject[];
  readonly error?: RpcStatus;
  readonly [key: string]: unknown;
}

/** Raw document content sent inline. */
export interface RawDocument {
  readonly content?: string;
  readonly mimeType?: string;
  readonly displayName?: string;
}

/** A document stored on Cloud Storage. */
export interface GcsDocument {
  readonly gcsUri?: string;
  readonly mimeType?: string;
}

/** Status of human review on a processed document. */
export interface HumanReviewStatus {
  readonly state?: string;
  readonly stateMessage?: string;
  readonly humanReviewOperation?: string;
}

/** Response of `process` (`GoogleCloudDocumentaiV1ProcessResponse`). */
export interface ProcessResponse {
  readonly document?: DocumentPayload;
  readonly humanReviewStatus?: HumanReviewStatus;
}

/** Request body of `process` (`GoogleCloudDocumentaiV1ProcessRequest`). */
export interface ProcessRequest {
  readonly inlineDocument?: DocumentPayload;
  readonly rawDocument?: RawDocument;
  readonly gcsDocument?: GcsDocument;
  readonly skipHumanReview?: boolean;
  readonly fieldMask?: string;
  readonly labels?: Record<string, string>;
  readonly processOptions?: JsonObject;
}

/** Request body of `batchProcess` (`GoogleCloudDocumentaiV1BatchProcessRequest`). */
export interface BatchProcessRequest {
  readonly inputDocuments?: JsonObject;
  readonly documentOutputConfig?: JsonObject;
  readonly skipHumanReview?: boolean;
  readonly labels?: Record<string, string>;
  readonly processOptions?: JsonObject;
}

/** Request body of `reviewDocument` (`GoogleCloudDocumentaiV1ReviewDocumentRequest`). */
export interface ReviewDocumentRequest {
  readonly inlineDocument?: DocumentPayload;
  readonly documentSchema?: JsonObject;
  readonly enableSchemaValidation?: boolean;
  readonly priority?: string;
}

/** Request body of `train` (`GoogleCloudDocumentaiV1TrainProcessorVersionRequest`). */
export interface TrainProcessorVersionRequest {
  readonly processorVersion?: ProcessorVersion;
  readonly documentSchema?: JsonObject;
  readonly inputData?: JsonObject;
  readonly baseProcessorVersion?: string;
  readonly customDocumentExtractionOptions?: JsonObject;
}

/** Request body of `evaluateProcessorVersion`. */
export interface EvaluateProcessorVersionRequest {
  readonly evaluationDocuments?: JsonObject;
}

/** Request body of `setDefaultProcessorVersion`. */
export interface SetDefaultProcessorVersionRequest {
  readonly defaultProcessorVersion?: string;
}

/** A Document AI processor. */
export interface Processor {
  readonly name?: string;
  readonly type?: string;
  readonly displayName?: string;
  readonly state?: string;
  readonly defaultProcessorVersion?: string;
  readonly processEndpoint?: string;
  readonly createTime?: string;
  readonly kmsKeyName?: string;
  readonly [key: string]: unknown;
}

/** A processor version. */
export interface ProcessorVersion {
  readonly name?: string;
  readonly displayName?: string;
  readonly state?: string;
  readonly createTime?: string;
  readonly modelType?: string;
  readonly googleManaged?: boolean;
  readonly [key: string]: unknown;
}

/** A processor type definition. */
export interface ProcessorType {
  readonly name?: string;
  readonly type?: string;
  readonly category?: string;
  readonly allowCreation?: boolean;
  readonly launchStage?: string;
  readonly [key: string]: unknown;
}

/** An evaluation of a processor version. */
export interface Evaluation {
  readonly name?: string;
  readonly createTime?: string;
  readonly [key: string]: unknown;
}

/** A Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly [key: string]: unknown;
}

/** Response of `listLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `listProcessors`. */
export interface ListProcessorsResponse {
  readonly processors?: readonly Processor[];
  readonly nextPageToken?: string;
}

/** Response of `listProcessorVersions`. */
export interface ListProcessorVersionsResponse {
  readonly processorVersions?: readonly ProcessorVersion[];
  readonly nextPageToken?: string;
}

/** Response of `listProcessorTypes`. */
export interface ListProcessorTypesResponse {
  readonly processorTypes?: readonly ProcessorType[];
  readonly nextPageToken?: string;
}

/** Response of `listEvaluations`. */
export interface ListEvaluationsResponse {
  readonly evaluations?: readonly Evaluation[];
  readonly nextPageToken?: string;
}

/** Response of `fetchProcessorTypes`. */
export interface FetchProcessorTypesResponse {
  readonly processorTypes?: readonly ProcessorType[];
}

/** Constructor options for {@link DocumentAiClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://documentai.googleapis.com`. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** OAuth 2.0 bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Dynamic bearer token provider consulted before each request. */
  getAccessToken?: () => string | Promise<string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  query?: Record<string, QueryValue>;
}

/** Per-call options for paginated list methods. */
export interface ListOptions extends RequestOptions {
  pageSize?: number;
  pageToken?: string;
  filter?: string;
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

const DEFAULT_BASE_URL = "https://documentai.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function encodePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      const decoded = decodeSegment(segment);
      if (decoded === "" || decoded === "." || decoded === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      if (decoded.includes("/") || decoded.includes("\\")) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return {
    ...options.query,
    pageSize: options.pageSize,
    pageToken: options.pageToken,
    filter: options.filter,
  };
}

/**
 * Typed client for the Cloud Document AI API.
 *
 * @example
 * const client = new DocumentAiClient({ accessToken: token });
 * const result = await client.processDocument("projects/p/locations/us/processors/x", {
 *   rawDocument: { content, mimeType: "application/pdf" },
 * });
 */
export class DocumentAiClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** POST `/v1/{humanReviewConfig}:reviewDocument` — send a document for human review. */
  async reviewDocument(
    humanReviewConfig: string,
    body: ReviewDocumentRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{humanReviewConfig}:reviewDocument", { humanReviewConfig }, options, body);
  }

  /** DELETE `/v1/{name}` — delete a processor version and its artifacts. */
  async deleteProcessorVersion(name: string, options: RequestOptions = {}): Promise<OperationResult> {
    return this.request("DELETE", "/v1/{name}", { name }, options);
  }

  /** GET `/v1/{name}` — get the latest state of a long-running operation. */
  async getOperation(name: string, options: ListOptions = {}): Promise<OperationResult> {
    return this.request("GET", "/v1/{name}", { name }, { ...options, query: listQuery(options) });
  }

  /** GET `/v1/{name}/locations` — list the supported locations for this service. */
  async listLocations(name: string, options: ListOptions = {}): Promise<ListLocationsResponse> {
    return this.request("GET", "/v1/{name}/locations", { name }, { ...options, query: listQuery(options) });
  }

  /** POST `/v1/{name}:batchProcess` — batch process many documents. */
  async batchProcess(
    name: string,
    body: BatchProcessRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{name}:batchProcess", { name }, options, body);
  }

  /** POST `/v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1/{name}:cancel", { name }, options);
  }

  /** POST `/v1/{name}:deploy` — deploy a processor version. */
  async deployProcessorVersion(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{name}:deploy", { name }, options, body);
  }

  /** POST `/v1/{name}:disable` — disable a processor. */
  async disableProcessor(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{name}:disable", { name }, options, body);
  }

  /** POST `/v1/{name}:enable` — enable a processor. */
  async enableProcessor(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{name}:enable", { name }, options, body);
  }

  /** POST `/v1/{name}:process` — process a single document. */
  async processDocument(
    name: string,
    body: ProcessRequest,
    options: RequestOptions = {}
  ): Promise<ProcessResponse> {
    return this.request("POST", "/v1/{name}:process", { name }, options, body);
  }

  /** POST `/v1/{name}:undeploy` — undeploy a processor version. */
  async undeployProcessorVersion(
    name: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{name}:undeploy", { name }, options, body);
  }

  /** GET `/v1/{parent}/evaluations` — list evaluations for a processor version. */
  async listEvaluations(parent: string, options: ListOptions = {}): Promise<ListEvaluationsResponse> {
    return this.request("GET", "/v1/{parent}/evaluations", { parent }, { ...options, query: listQuery(options) });
  }

  /** GET `/v1/{parent}/processorTypes` — list the processor types that exist. */
  async listProcessorTypes(
    parent: string,
    options: ListOptions = {}
  ): Promise<ListProcessorTypesResponse> {
    return this.request("GET", "/v1/{parent}/processorTypes", { parent }, { ...options, query: listQuery(options) });
  }

  /** GET `/v1/{parent}/processorVersions` — list all versions of a processor. */
  async listProcessorVersions(
    parent: string,
    options: ListOptions = {}
  ): Promise<ListProcessorVersionsResponse> {
    return this.request("GET", "/v1/{parent}/processorVersions", { parent }, { ...options, query: listQuery(options) });
  }

  /** POST `/v1/{parent}/processorVersions:train` — train a new processor version. */
  async trainProcessorVersion(
    parent: string,
    body: TrainProcessorVersionRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request("POST", "/v1/{parent}/processorVersions:train", { parent }, options, body);
  }

  /** GET `/v1/{parent}/processors` — list processors in a project. */
  async listProcessors(parent: string, options: ListOptions = {}): Promise<ListProcessorsResponse> {
    return this.request("GET", "/v1/{parent}/processors", { parent }, { ...options, query: listQuery(options) });
  }

  /** POST `/v1/{parent}/processors` — create a processor from a processor type. */
  async createProcessor(
    parent: string,
    body: Processor,
    options: RequestOptions = {}
  ): Promise<Processor> {
    return this.request("POST", "/v1/{parent}/processors", { parent }, options, body);
  }

  /** GET `/v1/{parent}:fetchProcessorTypes` — fetch processor types without pagination. */
  async fetchProcessorTypes(
    parent: string,
    options: RequestOptions = {}
  ): Promise<FetchProcessorTypesResponse> {
    return this.request("GET", "/v1/{parent}:fetchProcessorTypes", { parent }, options);
  }

  /** POST `/v1/{processorVersion}:evaluateProcessorVersion` — evaluate a processor version. */
  async evaluateProcessorVersion(
    processorVersion: string,
    body: EvaluateProcessorVersionRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request(
      "POST",
      "/v1/{processorVersion}:evaluateProcessorVersion",
      { processorVersion },
      options,
      body
    );
  }

  /** POST `/v1/{processor}:setDefaultProcessorVersion` — set the default version of a processor. */
  async setDefaultProcessorVersion(
    processor: string,
    body: SetDefaultProcessorVersionRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request(
      "POST",
      "/v1/{processor}:setDefaultProcessorVersion",
      { processor },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    const token = this.tokenProvider ? await this.tokenProvider() : this.accessToken;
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
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new DocumentAiClient(options)`. */
export function createClient(options: ClientOptions = {}): DocumentAiClient {
  return new DocumentAiClient(options);
}
