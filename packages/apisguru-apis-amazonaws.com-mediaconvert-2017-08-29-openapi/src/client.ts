/**
 * Zero-dependency TypeScript SDK for AWS Elemental MediaConvert (2017-08-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in the OpenAPI document is
 * reachable through {@link SDK_ENDPOINTS} and a typed client method.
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

/** Values accepted for query-string parameters. */
export type QueryValue = string | number | boolean | undefined;
/** Query-string parameter bag. */
export type QueryParams = Record<string, QueryValue>;
/** Path parameter bag, keyed by the placeholder name in the path template. */
export type PathParams = Record<string, string>;

/** Configuration for {@link MediaConvertClient}. */
export interface MediaConvertClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaConvertApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "MediaConvertApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mediaconvert.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the OpenAPI document with its HTTP method and path. */
export const OPERATIONS = {
  AssociateCertificate: { method: "POST", path: "/2017-08-29/certificates" },
  CancelJob: { method: "DELETE", path: "/2017-08-29/jobs/{id}" },
  GetJob: { method: "GET", path: "/2017-08-29/jobs/{id}" },
  CreateJob: { method: "POST", path: "/2017-08-29/jobs" },
  ListJobs: { method: "GET", path: "/2017-08-29/jobs" },
  CreateJobTemplate: { method: "POST", path: "/2017-08-29/jobTemplates" },
  ListJobTemplates: { method: "GET", path: "/2017-08-29/jobTemplates" },
  CreatePreset: { method: "POST", path: "/2017-08-29/presets" },
  ListPresets: { method: "GET", path: "/2017-08-29/presets" },
  CreateQueue: { method: "POST", path: "/2017-08-29/queues" },
  ListQueues: { method: "GET", path: "/2017-08-29/queues" },
  DeleteJobTemplate: { method: "DELETE", path: "/2017-08-29/jobTemplates/{name}" },
  GetJobTemplate: { method: "GET", path: "/2017-08-29/jobTemplates/{name}" },
  UpdateJobTemplate: { method: "PUT", path: "/2017-08-29/jobTemplates/{name}" },
  DeletePolicy: { method: "DELETE", path: "/2017-08-29/policy" },
  GetPolicy: { method: "GET", path: "/2017-08-29/policy" },
  PutPolicy: { method: "PUT", path: "/2017-08-29/policy" },
  DeletePreset: { method: "DELETE", path: "/2017-08-29/presets/{name}" },
  GetPreset: { method: "GET", path: "/2017-08-29/presets/{name}" },
  UpdatePreset: { method: "PUT", path: "/2017-08-29/presets/{name}" },
  DeleteQueue: { method: "DELETE", path: "/2017-08-29/queues/{name}" },
  GetQueue: { method: "GET", path: "/2017-08-29/queues/{name}" },
  UpdateQueue: { method: "PUT", path: "/2017-08-29/queues/{name}" },
  DescribeEndpoints: { method: "POST", path: "/2017-08-29/endpoints" },
  DisassociateCertificate: { method: "DELETE", path: "/2017-08-29/certificates/{arn}" },
  ListTagsForResource: { method: "GET", path: "/2017-08-29/tags/{arn}" },
  UntagResource: { method: "PUT", path: "/2017-08-29/tags/{arn}" },
  TagResource: { method: "POST", path: "/2017-08-29/tags" },
} as const;

/** Identifier of one operation. */
export type OperationId = keyof typeof OPERATIONS;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = (Object.keys(OPERATIONS) as OperationId[]).map(
  (operationId) => ({
    method: OPERATIONS[operationId].method,
    path: OPERATIONS[operationId].path,
    operationId,
  })
);

/** Request description accepted by {@link MediaConvertClient.call}. */
export interface CallInit {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: JsonObject;
  options?: RequestOptions;
}

/** Substitutes and encodes `{placeholder}` segments of a path template. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Serializes query parameters, dropping undefined and empty values. */
export function toQueryString(query: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") {
      continue;
    }
    search.append(key, String(value));
  }
  return search.toString();
}

/**
 * Resolves `path` against `baseUrl`, refusing absolute, protocol-relative or
 * backslash-smuggled paths that would escape the configured origin.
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

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["code", "__type"]) {
      const raw = record[key];
      if (typeof raw === "string") {
        const at = raw.indexOf("#");
        return at < 0 ? raw : raw.slice(at + 1);
      }
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for AWS Elemental MediaConvert.
 *
 * Transport concerns (timeouts, abort signals, retries with backoff) live in
 * one place so each operation method stays a thin, typed wrapper.
 */
export class MediaConvertClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaConvertClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mediaconvert.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const qs = query === undefined ? "" : toQueryString(query);
    return resolveSameOrigin(this.baseUrl, qs.length === 0 ? path : `${path}?${qs}`);
  }

  /** Path of one operation, with placeholders substituted. */
  operationPath(operationId: OperationId, pathParams: PathParams = {}): string {
    return fillPath(OPERATIONS[operationId].path, pathParams);
  }

  /** Runs one operation and returns its parsed JSON response. */
  async call<T>(operationId: OperationId, init: CallInit = {}): Promise<T> {
    const spec = OPERATIONS[operationId];
    const path = fillPath(spec.path, init.pathParams ?? {});
    const url = this.buildUrl(path, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = init.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaConvertApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaConvertApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Associates an ACM certificate ARN with a MediaConvert resource. */
  associateCertificate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("AssociateCertificate", { body, options });
  }

  /** Permanently cancels a job. */
  cancelJob(id: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CancelJob", { pathParams: { id }, options });
  }

  /** Retrieves one job by ID. */
  getJob(id: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GetJob", { pathParams: { id }, options });
  }

  /** Creates a new transcoding job. */
  createJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateJob", { body, options });
  }

  /** Lists jobs, newest first, with optional filters and pagination. */
  listJobs(query: QueryParams = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ListJobs", { query, options });
  }

  /** Creates a new job template. */
  createJobTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateJobTemplate", { body, options });
  }

  /** Lists job templates. */
  listJobTemplates(query: QueryParams = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ListJobTemplates", { query, options });
  }

  /** Creates a new preset. */
  createPreset(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreatePreset", { body, options });
  }

  /** Lists presets. */
  listPresets(query: QueryParams = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ListPresets", { query, options });
  }

  /** Creates a new transcoding queue. */
  createQueue(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateQueue", { body, options });
  }

  /** Lists queues. */
  listQueues(query: QueryParams = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ListQueues", { query, options });
  }

  /** Deletes a job template by name. */
  deleteJobTemplate(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteJobTemplate", { pathParams: { name }, options });
  }

  /** Retrieves one job template by name. */
  getJobTemplate(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GetJobTemplate", { pathParams: { name }, options });
  }

  /** Modifies an existing job template. */
  updateJobTemplate(
    name: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("UpdateJobTemplate", { pathParams: { name }, body, options });
  }

  /** Deletes the account policy. */
  deletePolicy(options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeletePolicy", { options });
  }

  /** Retrieves the account policy. */
  getPolicy(options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GetPolicy", { options });
  }

  /** Creates or replaces the account policy. */
  putPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("PutPolicy", { body, options });
  }

  /** Deletes a preset by name. */
  deletePreset(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeletePreset", { pathParams: { name }, options });
  }

  /** Retrieves one preset by name. */
  getPreset(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GetPreset", { pathParams: { name }, options });
  }

  /** Modifies an existing preset. */
  updatePreset(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("UpdatePreset", { pathParams: { name }, body, options });
  }

  /** Deletes a queue by name. */
  deleteQueue(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteQueue", { pathParams: { name }, options });
  }

  /** Retrieves one queue by name. */
  getQueue(name: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("GetQueue", { pathParams: { name }, options });
  }

  /** Modifies an existing queue. */
  updateQueue(name: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("UpdateQueue", { pathParams: { name }, body, options });
  }

  /** Resolves the account API endpoint for a region. */
  describeEndpoints(
    body: JsonObject = {},
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call<JsonObject>("DescribeEndpoints", { body, query, options });
  }

  /** Removes the association between a certificate ARN and a resource. */
  disassociateCertificate(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DisassociateCertificate", { pathParams: { arn }, options });
  }

  /** Lists the tags of a resource. */
  listTagsForResource(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ListTagsForResource", { pathParams: { arn }, options });
  }

  /** Removes tags from a resource. */
  untagResource(arn: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("UntagResource", { pathParams: { arn }, body, options });
  }

  /** Adds tags to a resource. */
  tagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("TagResource", { body, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaConvertClientConfig = {}): MediaConvertClient {
  return new MediaConvertClient(config);
}
