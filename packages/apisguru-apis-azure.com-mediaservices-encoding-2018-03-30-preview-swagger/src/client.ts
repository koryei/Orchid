/**
 * Zero-dependency TypeScript SDK for the Azure Media Services encoding API
 * (`apisguru-apis-azure.com-mediaservices-encoding-2018-03-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const API_VERSION = "2018-03-30-preview";
const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}";
const TRANSFORMS = `${BASE_PATH}/transforms`;
const TRANSFORM = `${TRANSFORMS}/{transformName}`;
const JOBS = `${TRANSFORM}/jobs`;
const JOB = `${JOBS}/{jobName}`;
const CANCEL_JOB = `${JOB}/cancelJob`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TRANSFORMS, operationId: "Transforms_List" },
  { method: "DELETE", path: TRANSFORM, operationId: "Transforms_Delete" },
  { method: "GET", path: TRANSFORM, operationId: "Transforms_Get" },
  { method: "PATCH", path: TRANSFORM, operationId: "Transforms_Update" },
  { method: "PUT", path: TRANSFORM, operationId: "Transforms_CreateOrUpdate" },
  { method: "GET", path: JOBS, operationId: "Jobs_List" },
  { method: "DELETE", path: JOB, operationId: "Jobs_Delete" },
  { method: "GET", path: JOB, operationId: "Jobs_Get" },
  { method: "PUT", path: JOB, operationId: "Jobs_Create" },
  { method: "POST", path: CANCEL_JOB, operationId: "Jobs_CancelJob" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON object returned by the service. */
export type JsonObject = Record<string, unknown>;

/** Error payload returned by Azure (ApiError). */
export interface ApiErrorBody {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly ApiErrorBody["error"][];
  };
}

/** A collection of Transform items. */
export interface TransformCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly Transform[];
}

/** A collection of Job items. */
export interface JobCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly Job[];
}

/** A Transform resource. */
export interface Transform {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TransformProperties;
}

/** Properties of a Transform. */
export interface TransformProperties {
  readonly created?: string;
  readonly description?: string;
  readonly lastModified?: string;
  readonly outputs?: readonly TransformOutput[];
}

/** One output of a Transform. */
export interface TransformOutput {
  readonly onError?: "StopProcessingJob" | "ContinueJob";
  readonly relativePriority?: "Low" | "Normal" | "High";
  readonly preset?: JsonObject;
}

/** A Job resource. */
export interface Job {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JobProperties;
}

/** Properties of a Job. */
export interface JobProperties {
  readonly created?: string;
  readonly description?: string;
  readonly lastModified?: string;
  readonly priority?: "Low" | "Normal" | "High";
  readonly state?: JobState;
  readonly input?: JsonObject;
  readonly outputs?: readonly JsonObject[];
}

/** State of a Job or JobOutput. */
export type JobState =
  | "Canceled"
  | "Canceling"
  | "Error"
  | "Finished"
  | "Processing"
  | "Queued"
  | "Scheduled";

/** Constructor options for {@link MediaServicesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Pagination and filtering parameters shared by list operations. */
export interface ListParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

/** Parameters identifying a single Transform. */
export interface TransformParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
  readonly transformName: string;
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

/** Parameters of `Transforms_CreateOrUpdate` / `Transforms_Update`. */
export interface TransformBodyParams extends TransformParams {
  readonly body: Transform;
}

/** Parameters of `Jobs_List`. */
export interface JobsListParams extends ListParams {
  readonly transformName: string;
}

/** Parameters identifying a single Job. */
export interface JobParams extends TransformParams {
  readonly jobName: string;
}

/** Parameters of `Jobs_Create`. */
export interface JobBodyParams extends JobParams {
  readonly body: Job;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Media Services encoding API.
 *
 * @example
 * const client = new MediaServicesClient({ accessToken: token });
 * const transforms = await client.listTransforms({ subscriptionId, resourceGroupName, accountName });
 */
export class MediaServicesClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://azure.local";
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** `GET` the Transforms collection. */
  async listTransforms(params: ListParams): Promise<TransformCollection> {
    return this.json<TransformCollection>(
      "GET",
      this.accountPath(params, "/transforms"),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` a single Transform. */
  async getTransform(params: TransformParams): Promise<Transform> {
    return this.json<Transform>(
      "GET",
      this.transformPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT` (create or replace) a Transform. */
  async createOrUpdateTransform(params: TransformBodyParams): Promise<Transform> {
    return this.json<Transform>(
      "PUT",
      this.transformPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH` (update) a Transform. */
  async updateTransform(params: TransformBodyParams): Promise<Transform> {
    return this.json<Transform>(
      "PATCH",
      this.transformPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE` a Transform. */
  async deleteTransform(params: TransformParams): Promise<undefined> {
    return this.json<undefined>(
      "DELETE",
      this.transformPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` the Jobs of a Transform. */
  async listJobs(params: JobsListParams): Promise<JobCollection> {
    return this.json<JobCollection>(
      "GET",
      `${this.transformPath(params)}/jobs`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` a single Job. */
  async getJob(params: JobParams): Promise<Job> {
    return this.json<Job>("GET", this.jobPath(params), this.query(params), undefined, params.signal);
  }

  /** `PUT` (create) a Job. */
  async createJob(params: JobBodyParams): Promise<Job> {
    return this.json<Job>(
      "PUT",
      this.jobPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE` a Job. */
  async deleteJob(params: JobParams): Promise<undefined> {
    return this.json<undefined>(
      "DELETE",
      this.jobPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST` to cancel a running Job. */
  async cancelJob(params: JobParams): Promise<undefined> {
    return this.json<undefined>(
      "POST",
      `${this.jobPath(params)}/cancelJob`,
      this.query(params),
      undefined,
      params.signal
    );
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private accountPath(params: ListParams, suffix: string): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Media/mediaServices/${encodeSegment(params.accountName, "accountName")}${suffix}`;
  }

  private transformPath(params: TransformParams): string {
    return `${this.accountPath(params, "/transforms")}/${encodeSegment(params.transformName, "transformName")}`;
  }

  private jobPath(params: JobParams): string {
    return `${this.transformPath(params)}/jobs/${encodeSegment(params.jobName, "jobName")}`;
  }

  private query(params: ListParams | TransformParams): Record<string, QueryValue> {
    const list = params as ListParams;
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: list.filter,
      $top: list.top,
      $skip: list.skip,
    };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new MediaServicesClient(options)`. */
export function createClient(options: ClientOptions = {}): MediaServicesClient {
  return new MediaServicesClient(options);
}
