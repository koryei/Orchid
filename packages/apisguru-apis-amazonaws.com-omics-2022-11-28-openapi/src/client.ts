/**
 * Zero-dependency TypeScript SDK for Amazon Omics / AWS HealthOmics
 * (2022-11-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-omics-2022-11-28-openapi.json`.
 */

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

/** Configuration for {@link OmicsClient}. */
export interface OmicsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Values accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/**
 * Single source of truth for the API surface: operationId to
 * `[HTTP method, OpenAPI path template]`.
 */
export const OPS = {
  AbortMultipartReadSetUpload: [
    "DELETE",
    "/sequencestore/{sequenceStoreId}/upload/{uploadId}/abort",
  ],
  BatchDeleteReadSet: ["POST", "/sequencestore/{sequenceStoreId}/readset/batch/delete"],
  CancelAnnotationImportJob: ["DELETE", "/import/annotation/{jobId}"],
  GetAnnotationImportJob: ["GET", "/import/annotation/{jobId}"],
  CancelRun: ["POST", "/run/{id}/cancel"],
  CancelVariantImportJob: ["DELETE", "/import/variant/{jobId}"],
  GetVariantImportJob: ["GET", "/import/variant/{jobId}"],
  CompleteMultipartReadSetUpload: [
    "POST",
    "/sequencestore/{sequenceStoreId}/upload/{uploadId}/complete",
  ],
  CreateAnnotationStore: ["POST", "/annotationStore"],
  CreateMultipartReadSetUpload: ["POST", "/sequencestore/{sequenceStoreId}/upload"],
  CreateReferenceStore: ["POST", "/referencestore"],
  CreateRunGroup: ["POST", "/runGroup"],
  ListRunGroups: ["GET", "/runGroup"],
  CreateSequenceStore: ["POST", "/sequencestore"],
  CreateVariantStore: ["POST", "/variantStore"],
  CreateWorkflow: ["POST", "/workflow"],
  ListWorkflows: ["GET", "/workflow"],
  DeleteAnnotationStore: ["DELETE", "/annotationStore/{name}"],
  GetAnnotationStore: ["GET", "/annotationStore/{name}"],
  UpdateAnnotationStore: ["POST", "/annotationStore/{name}"],
  DeleteReference: ["DELETE", "/referencestore/{referenceStoreId}/reference/{id}"],
  DeleteReferenceStore: ["DELETE", "/referencestore/{id}"],
  GetReferenceStore: ["GET", "/referencestore/{id}"],
  DeleteRun: ["DELETE", "/run/{id}"],
  GetRun: ["GET", "/run/{id}"],
  DeleteRunGroup: ["DELETE", "/runGroup/{id}"],
  GetRunGroup: ["GET", "/runGroup/{id}"],
  UpdateRunGroup: ["POST", "/runGroup/{id}"],
  DeleteSequenceStore: ["DELETE", "/sequencestore/{id}"],
  GetSequenceStore: ["GET", "/sequencestore/{id}"],
  DeleteVariantStore: ["DELETE", "/variantStore/{name}"],
  GetVariantStore: ["GET", "/variantStore/{name}"],
  UpdateVariantStore: ["POST", "/variantStore/{name}"],
  DeleteWorkflow: ["DELETE", "/workflow/{id}"],
  GetWorkflow: ["GET", "/workflow/{id}"],
  UpdateWorkflow: ["POST", "/workflow/{id}"],
  GetReadSet: ["GET", "/sequencestore/{sequenceStoreId}/readset/{id}#partNumber"],
  GetReadSetActivationJob: ["GET", "/sequencestore/{sequenceStoreId}/activationjob/{id}"],
  GetReadSetExportJob: ["GET", "/sequencestore/{sequenceStoreId}/exportjob/{id}"],
  GetReadSetImportJob: ["GET", "/sequencestore/{sequenceStoreId}/importjob/{id}"],
  GetReadSetMetadata: ["GET", "/sequencestore/{sequenceStoreId}/readset/{id}/metadata"],
  GetReference: ["GET", "/referencestore/{referenceStoreId}/reference/{id}#partNumber"],
  GetReferenceImportJob: ["GET", "/referencestore/{referenceStoreId}/importjob/{id}"],
  GetReferenceMetadata: ["GET", "/referencestore/{referenceStoreId}/reference/{id}/metadata"],
  GetRunTask: ["GET", "/run/{id}/task/{taskId}"],
  ListAnnotationImportJobs: ["POST", "/import/annotations"],
  ListAnnotationStores: ["POST", "/annotationStores"],
  ListMultipartReadSetUploads: ["POST", "/sequencestore/{sequenceStoreId}/uploads"],
  ListReadSetActivationJobs: ["POST", "/sequencestore/{sequenceStoreId}/activationjobs"],
  ListReadSetExportJobs: ["POST", "/sequencestore/{sequenceStoreId}/exportjobs"],
  ListReadSetImportJobs: ["POST", "/sequencestore/{sequenceStoreId}/importjobs"],
  ListReadSetUploadParts: ["POST", "/sequencestore/{sequenceStoreId}/upload/{uploadId}/parts"],
  ListReadSets: ["POST", "/sequencestore/{sequenceStoreId}/readsets"],
  ListReferenceImportJobs: ["POST", "/referencestore/{referenceStoreId}/importjobs"],
  ListReferenceStores: ["POST", "/referencestores"],
  ListReferences: ["POST", "/referencestore/{referenceStoreId}/references"],
  ListRunTasks: ["GET", "/run/{id}/task"],
  ListRuns: ["GET", "/run"],
  StartRun: ["POST", "/run"],
  ListSequenceStores: ["POST", "/sequencestores"],
  ListTagsForResource: ["GET", "/tags/{resourceArn}"],
  TagResource: ["POST", "/tags/{resourceArn}"],
  ListVariantImportJobs: ["POST", "/import/variants"],
  ListVariantStores: ["POST", "/variantStores"],
  StartAnnotationImportJob: ["POST", "/import/annotation"],
  StartReadSetActivationJob: ["POST", "/sequencestore/{sequenceStoreId}/activationjob"],
  StartReadSetExportJob: ["POST", "/sequencestore/{sequenceStoreId}/exportjob"],
  StartReadSetImportJob: ["POST", "/sequencestore/{sequenceStoreId}/importjob"],
  StartReferenceImportJob: ["POST", "/referencestore/{referenceStoreId}/importjob"],
  StartVariantImportJob: ["POST", "/import/variant"],
  UntagResource: ["DELETE", "/tags/{resourceArn}#tagKeys"],
  UploadReadSetPart: [
    "PUT",
    "/sequencestore/{sequenceStoreId}/upload/{uploadId}/part#partSource&partNumber",
  ],
} as const satisfies Record<string, readonly [string, string]>;

/** Every operationId exposed by this SDK. */
export type OperationId = keyof typeof OPS;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (Object.keys(OPS) as OperationId[]).map(
  (operationId) => {
    const [method, path] = OPS[operationId];
    return { method, path, operationId };
  }
);

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://omics.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Error thrown for every non-2xx response. */
export class OmicsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OmicsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Arguments accepted by {@link OmicsClient.call}. */
export interface CallArgs {
  path?: Record<string, string>;
  query?: QueryParams;
  body?: JsonObject;
  options?: RequestOptions;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Substitutes `{name}` placeholders with URI-encoded values. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : encodeURIComponent(value);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * values are dropped and array values are repeated.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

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
 * Client for the Amazon Omics API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class OmicsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: OmicsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://omics.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Executes one operation from {@link OPS} with typed path, query and body
   * arguments, retrying transient failures with exponential backoff.
   */
  async call<T = JsonObject>(id: OperationId, args: CallArgs = {}): Promise<T> {
    const [method, template] = OPS[id];
    let path = fillPath(template, args.path ?? {});
    if (args.query !== undefined) {
      path = appendQuery(path, args.query);
    }
    const url = this.buildUrl(path);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const external = args.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `Omics.${id}`);
        for (const [key, value] of Object.entries(args.options?.headers ?? {})) {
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
          await sleep(backoffMs(attempt, 25, response.headers.get("Retry-After")));
          continue;
        }
        throw new OmicsApiError(`HTTP ${response.status} for ${id}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof OmicsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 25, null));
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
export function createClient(config: OmicsClientConfig = {}): OmicsClient {
  return new OmicsClient(config);
}
