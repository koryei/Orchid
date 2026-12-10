/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Encoding API
 * (`apisguru-apis-azure.com-mediaservices-encoding-2018-07-01-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms",
    operationId: "Transforms_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}",
    operationId: "Transforms_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}",
    operationId: "Transforms_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}",
    operationId: "Transforms_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}",
    operationId: "Transforms_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}/jobs",
    operationId: "Jobs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}/jobs/{jobName}",
    operationId: "Jobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}/jobs/{jobName}",
    operationId: "Jobs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}/jobs/{jobName}",
    operationId: "Jobs_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}/jobs/{jobName}",
    operationId: "Jobs_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/transforms/{transformName}/jobs/{jobName}/cancelJob",
    operationId: "Jobs_CancelJob",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Job / JobOutput state reported by the service. */
export type JobState =
  | "Canceled"
  | "Canceling"
  | "Error"
  | "Finished"
  | "Processing"
  | "Queued"
  | "Scheduled";

/** Processing priority of a Job or TransformOutput. */
export type Priority = "Low" | "Normal" | "High";

/** Behaviour when one TransformOutput fails. */
export type OnErrorType = "StopProcessingJob" | "ContinueJob";

/** Discriminated base of every preset. */
export interface Preset {
  "@odata.type": string;
  [key: string]: unknown;
}

/** Built-in Standard Encoder preset. */
export interface BuiltInStandardEncoderPreset extends Preset {
  "@odata.type": "#Microsoft.Media.BuiltInStandardEncoderPreset";
  presetName: string;
}

/** One output rule of a Transform. */
export interface TransformOutput {
  onError?: OnErrorType;
  preset: Preset;
  relativePriority?: Priority;
}

/** Properties of a Transform resource. */
export interface TransformProperties {
  created?: string;
  description?: string;
  lastModified?: string;
  outputs: TransformOutput[];
}

/** A Transform resource. */
export interface Transform {
  id?: string;
  name?: string;
  type?: string;
  properties?: TransformProperties;
}

/** A collection of Transform items. */
export interface TransformCollection {
  "@odata.nextLink"?: string;
  value?: Transform[];
}

/** Base class of Job inputs. */
export interface JobInput {
  "@odata.type": string;
  [key: string]: unknown;
}

/** Asset based Job input. */
export interface JobInputAsset extends JobInput {
  "@odata.type": "#Microsoft.Media.JobInputAsset";
  assetName: string;
}

/** One output of a Job. */
export interface JobOutput {
  "@odata.type": string;
  error?: JobError;
  label?: string;
  progress?: number;
  state?: JobState;
  [key: string]: unknown;
}

/** Asset based Job output. */
export interface JobOutputAsset extends JobOutput {
  "@odata.type": "#Microsoft.Media.JobOutputAsset";
  assetName: string;
}

/** Properties of a Job resource. */
export interface JobProperties {
  correlationData?: Record<string, string>;
  created?: string;
  description?: string;
  input: JobInput;
  lastModified?: string;
  outputs: JobOutput[];
  priority?: Priority;
  state?: JobState;
}

/** A Job resource. */
export interface Job {
  id?: string;
  name?: string;
  type?: string;
  properties?: JobProperties;
}

/** A collection of Job items. */
export interface JobCollection {
  "@odata.nextLink"?: string;
  value?: Job[];
}

/** Details of one JobOutput error. */
export interface JobErrorDetail {
  code?: string;
  message?: string;
}

/** Details of JobOutput errors. */
export interface JobError {
  category?: string;
  code?: string;
  details?: JobErrorDetail[];
  message?: string;
  retry?: string;
}

/** Information about an OData error. */
export interface ODataError {
  code?: string;
  details?: ODataError[];
  message?: string;
  target?: string;
}

/** The API error envelope. */
export interface ApiErrorBody {
  error?: ODataError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by every operation. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Options accepted by `Transforms_List`. */
export interface TransformsListParams extends AccountParams {
  filter?: string;
  orderby?: string;
}

/** Options accepted by `Transforms_Get` and `Transforms_Delete`. */
export interface TransformParams extends AccountParams {
  transformName: string;
}

/** Options accepted by `Transforms_Update` and `Transforms_CreateOrUpdate`. */
export interface TransformBodyParams extends TransformParams {
  body: Transform;
}

/** Options accepted by `Jobs_List`. */
export interface JobsListParams extends TransformParams {
  filter?: string;
  orderby?: string;
}

/** Options accepted by `Jobs_Get` and `Jobs_Delete`. */
export interface JobParams extends TransformParams {
  jobName: string;
}

/** Options accepted by `Jobs_Update` and `Jobs_Create`. */
export interface JobBodyParams extends JobParams {
  body: Job;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";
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
 * Typed client for the Azure Media Services Encoding API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const transforms = await client.transformsList({ subscriptionId, resourceGroupName, accountName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../transforms` — lists the Transforms in the account. */
  async transformsList(
    params: TransformsListParams,
    options: RequestOptions = {}
  ): Promise<TransformCollection> {
    return this.request<TransformCollection>(
      "GET",
      this.transformsPath(params),
      this.query(params, { $filter: params.filter, $orderby: params.orderby }),
      undefined,
      options
    );
  }

  /** `GET .../transforms/{transformName}` — gets a Transform. */
  async transformsGet(params: TransformParams, options: RequestOptions = {}): Promise<Transform> {
    return this.request<Transform>(
      "GET",
      this.transformPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../transforms/{transformName}` — creates or updates a Transform. */
  async transformsCreateOrUpdate(
    params: TransformBodyParams,
    options: RequestOptions = {}
  ): Promise<Transform> {
    return this.request<Transform>(
      "PUT",
      this.transformPath(params),
      this.query(params),
      params.body,
      options
    );
  }

  /** `PATCH .../transforms/{transformName}` — updates a Transform. */
  async transformsUpdate(
    params: TransformBodyParams,
    options: RequestOptions = {}
  ): Promise<Transform> {
    return this.request<Transform>(
      "PATCH",
      this.transformPath(params),
      this.query(params),
      params.body,
      options
    );
  }

  /** `DELETE .../transforms/{transformName}` — deletes a Transform. */
  async transformsDelete(params: TransformParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.transformPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../transforms/{transformName}/jobs` — lists the Jobs of a Transform. */
  async jobsList(params: JobsListParams, options: RequestOptions = {}): Promise<JobCollection> {
    return this.request<JobCollection>(
      "GET",
      `${this.transformPath(params)}/jobs`,
      this.query(params, { $filter: params.filter, $orderby: params.orderby }),
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobName}` — gets a Job. */
  async jobsGet(params: JobParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("GET", this.jobPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../jobs/{jobName}` — creates a Job. */
  async jobsCreate(params: JobBodyParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("PUT", this.jobPath(params), this.query(params), params.body, options);
  }

  /** `PATCH .../jobs/{jobName}` — updates the description and priority of a Job. */
  async jobsUpdate(params: JobBodyParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>(
      "PATCH",
      this.jobPath(params),
      this.query(params),
      params.body,
      options
    );
  }

  /** `DELETE .../jobs/{jobName}` — deletes a Job. */
  async jobsDelete(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.jobPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobName}/cancelJob` — cancels a Job. */
  async jobsCancelJob(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.jobPath(params)}/cancelJob`,
      this.query(params),
      undefined,
      options
    );
  }

  private accountPath(params: AccountParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Media/mediaServices/${encodeSegment(params.accountName, "accountName")}`
    );
  }

  private transformsPath(params: AccountParams): string {
    return `${this.accountPath(params)}/transforms`;
  }

  private transformPath(params: TransformParams): string {
    return `${this.transformsPath(params)}/${encodeSegment(params.transformName, "transformName")}`;
  }

  private jobPath(params: JobParams): string {
    return `${this.transformPath(params)}/jobs/${encodeSegment(params.jobName, "jobName")}`;
  }

  private query(
    params: { apiVersion?: string },
    extra: Record<string, QueryValue> = {}
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
