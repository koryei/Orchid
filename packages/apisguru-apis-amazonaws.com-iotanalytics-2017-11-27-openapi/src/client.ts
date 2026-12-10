/**
 * Zero-dependency TypeScript SDK for AWS IoT Analytics (`iotanalytics`, 2017-11-27).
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
  { method: "POST", path: "/messages/batch", operationId: "BatchPutMessage" },
  { method: "DELETE", path: "/pipelines/{pipelineName}/reprocessing/{reprocessingId}", operationId: "CancelPipelineReprocessing" },
  { method: "POST", path: "/channels", operationId: "CreateChannel" },
  { method: "GET", path: "/channels", operationId: "ListChannels" },
  { method: "POST", path: "/datasets", operationId: "CreateDataset" },
  { method: "GET", path: "/datasets", operationId: "ListDatasets" },
  { method: "POST", path: "/datasets/{datasetName}/content", operationId: "CreateDatasetContent" },
  { method: "DELETE", path: "/datasets/{datasetName}/content", operationId: "DeleteDatasetContent" },
  { method: "GET", path: "/datasets/{datasetName}/content", operationId: "GetDatasetContent" },
  { method: "POST", path: "/datastores", operationId: "CreateDatastore" },
  { method: "GET", path: "/datastores", operationId: "ListDatastores" },
  { method: "POST", path: "/pipelines", operationId: "CreatePipeline" },
  { method: "GET", path: "/pipelines", operationId: "ListPipelines" },
  { method: "DELETE", path: "/channels/{channelName}", operationId: "DeleteChannel" },
  { method: "GET", path: "/channels/{channelName}", operationId: "DescribeChannel" },
  { method: "PUT", path: "/channels/{channelName}", operationId: "UpdateChannel" },
  { method: "DELETE", path: "/datasets/{datasetName}", operationId: "DeleteDataset" },
  { method: "GET", path: "/datasets/{datasetName}", operationId: "DescribeDataset" },
  { method: "PUT", path: "/datasets/{datasetName}", operationId: "UpdateDataset" },
  { method: "DELETE", path: "/datastores/{datastoreName}", operationId: "DeleteDatastore" },
  { method: "GET", path: "/datastores/{datastoreName}", operationId: "DescribeDatastore" },
  { method: "PUT", path: "/datastores/{datastoreName}", operationId: "UpdateDatastore" },
  { method: "DELETE", path: "/pipelines/{pipelineName}", operationId: "DeletePipeline" },
  { method: "GET", path: "/pipelines/{pipelineName}", operationId: "DescribePipeline" },
  { method: "PUT", path: "/pipelines/{pipelineName}", operationId: "UpdatePipeline" },
  { method: "GET", path: "/logging", operationId: "DescribeLoggingOptions" },
  { method: "PUT", path: "/logging", operationId: "PutLoggingOptions" },
  { method: "GET", path: "/datasets/{datasetName}/contents", operationId: "ListDatasetContents" },
  { method: "GET", path: "/tags#resourceArn", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags#resourceArn", operationId: "TagResource" },
  { method: "POST", path: "/pipelineactivities/run", operationId: "RunPipelineActivity" },
  { method: "GET", path: "/channels/{channelName}/sample", operationId: "SampleChannelData" },
  { method: "POST", path: "/pipelines/{pipelineName}/reprocessing", operationId: "StartPipelineReprocessing" },
  { method: "DELETE", path: "/tags#resourceArn&tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays become repeated params). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** A decoded JSON object body. */
export type JsonObject = Record<string, unknown>;

/** Decoded response payload; `undefined` for empty (204) responses. */
export type ApiResult = JsonObject | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the regional endpoint derived from `region`. */
  baseUrl?: string;
  /** AWS region used to derive the default endpoint (default us-east-1). */
  region?: string;
  /** Static headers merged into every request (for example `Authorization`). */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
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

/** Low-level call options used by {@link OrchidClient.request}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Pagination parameters shared by every list operation. */
export interface ListQuery {
  nextToken?: string;
  maxResults?: number;
}

/** Parameters of `ListDatasetContents`. */
export interface DatasetContentsQuery extends ListQuery {
  scheduledOnOrAfter?: string;
  scheduledBefore?: string;
}

/** Parameters of `GetDatasetContent` and `DeleteDatasetContent`. */
export interface DatasetContentQuery {
  versionId?: string;
}

/** Parameters of `DescribeChannel` and `DescribeDatastore`. */
export interface DescribeQuery {
  includeStatistics?: boolean;
}

/** Parameters of `SampleChannelData`. */
export interface SampleQuery {
  maxMessages?: number;
  startTime?: string;
  endTime?: string;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function endpointForRegion(region: string): string {
  const suffix = region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com";
  return `https://iotanalytics.${region}.${suffix}`;
}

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

function parseBody(text: string, ok: boolean): ApiResult {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return undefined;
  }
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as JsonObject;
  }
  return { data: parsed };
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string): string => {
    const greedy = rawKey.endsWith("+");
    const key = greedy ? rawKey.slice(0, -1) : rawKey;
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    return greedy ? text.split("/").map(encodeURIComponent).join("/") : encodeURIComponent(text);
  });
}

function isPresent(value: QueryValue): value is string | number | boolean | readonly (string | number)[] {
  return value !== undefined && value !== null && value !== "";
}

/**
 * Typed client for AWS IoT Analytics.
 *
 * @example
 * const client = new OrchidClient({ region: "eu-west-1" });
 * const channels = await client.listChannels({ maxResults: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? endpointForRegion(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative.replace(/#/g, "%23")}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (!isPresent(value)) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation against a path template. */
  async request(method: string, pathTemplate: string, call: CallOptions = {}): Promise<ApiResult> {
    const path = fillPath(pathTemplate, call.pathParams ?? {});
    const url = this.buildUrl(path, call.query ?? {});
    const upperMethod = method.toUpperCase();
    const payload = call.body === undefined ? undefined : JSON.stringify(call.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `POST /messages/batch` */
  batchPutMessage(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/messages/batch", { body, ...options });
  }

  /** `DELETE /pipelines/{pipelineName}/reprocessing/{reprocessingId}` */
  cancelPipelineReprocessing(
    pipelineName: string,
    reprocessingId: string,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DELETE", "/pipelines/{pipelineName}/reprocessing/{reprocessingId}", {
      pathParams: { pipelineName, reprocessingId },
      ...options,
    });
  }

  /** `POST /channels` */
  createChannel(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/channels", { body, ...options });
  }

  /** `GET /channels` */
  listChannels(query: ListQuery = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/channels", { query: { ...query }, ...options });
  }

  /** `POST /datasets` */
  createDataset(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/datasets", { body, ...options });
  }

  /** `GET /datasets` */
  listDatasets(query: ListQuery = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/datasets", { query: { ...query }, ...options });
  }

  /** `POST /datasets/{datasetName}/content` */
  createDatasetContent(
    datasetName: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("POST", "/datasets/{datasetName}/content", {
      pathParams: { datasetName },
      body,
      ...options,
    });
  }

  /** `DELETE /datasets/{datasetName}/content` */
  deleteDatasetContent(
    datasetName: string,
    query: DatasetContentQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DELETE", "/datasets/{datasetName}/content", {
      pathParams: { datasetName },
      query: { ...query },
      ...options,
    });
  }

  /** `GET /datasets/{datasetName}/content` */
  getDatasetContent(
    datasetName: string,
    query: DatasetContentQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("GET", "/datasets/{datasetName}/content", {
      pathParams: { datasetName },
      query: { ...query },
      ...options,
    });
  }

  /** `POST /datastores` */
  createDatastore(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/datastores", { body, ...options });
  }

  /** `GET /datastores` */
  listDatastores(query: ListQuery = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/datastores", { query: { ...query }, ...options });
  }

  /** `POST /pipelines` */
  createPipeline(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/pipelines", { body, ...options });
  }

  /** `GET /pipelines` */
  listPipelines(query: ListQuery = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/pipelines", { query: { ...query }, ...options });
  }

  /** `DELETE /channels/{channelName}` */
  deleteChannel(channelName: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("DELETE", "/channels/{channelName}", { pathParams: { channelName }, ...options });
  }

  /** `GET /channels/{channelName}` */
  describeChannel(
    channelName: string,
    query: DescribeQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("GET", "/channels/{channelName}", {
      pathParams: { channelName },
      query: { ...query },
      ...options,
    });
  }

  /** `PUT /channels/{channelName}` */
  updateChannel(channelName: string, body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("PUT", "/channels/{channelName}", { pathParams: { channelName }, body, ...options });
  }

  /** `DELETE /datasets/{datasetName}` */
  deleteDataset(datasetName: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("DELETE", "/datasets/{datasetName}", { pathParams: { datasetName }, ...options });
  }

  /** `GET /datasets/{datasetName}` */
  describeDataset(datasetName: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/datasets/{datasetName}", { pathParams: { datasetName }, ...options });
  }

  /** `PUT /datasets/{datasetName}` */
  updateDataset(datasetName: string, body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("PUT", "/datasets/{datasetName}", { pathParams: { datasetName }, body, ...options });
  }

  /** `DELETE /datastores/{datastoreName}` */
  deleteDatastore(datastoreName: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("DELETE", "/datastores/{datastoreName}", { pathParams: { datastoreName }, ...options });
  }

  /** `GET /datastores/{datastoreName}` */
  describeDatastore(
    datastoreName: string,
    query: DescribeQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("GET", "/datastores/{datastoreName}", {
      pathParams: { datastoreName },
      query: { ...query },
      ...options,
    });
  }

  /** `PUT /datastores/{datastoreName}` */
  updateDatastore(
    datastoreName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PUT", "/datastores/{datastoreName}", {
      pathParams: { datastoreName },
      body,
      ...options,
    });
  }

  /** `DELETE /pipelines/{pipelineName}` */
  deletePipeline(pipelineName: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("DELETE", "/pipelines/{pipelineName}", { pathParams: { pipelineName }, ...options });
  }

  /** `GET /pipelines/{pipelineName}` */
  describePipeline(pipelineName: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/pipelines/{pipelineName}", { pathParams: { pipelineName }, ...options });
  }

  /** `PUT /pipelines/{pipelineName}` */
  updatePipeline(pipelineName: string, body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("PUT", "/pipelines/{pipelineName}", {
      pathParams: { pipelineName },
      body,
      ...options,
    });
  }

  /** `GET /logging` */
  describeLoggingOptions(options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/logging", { ...options });
  }

  /** `PUT /logging` */
  putLoggingOptions(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("PUT", "/logging", { body, ...options });
  }

  /** `GET /datasets/{datasetName}/contents` */
  listDatasetContents(
    datasetName: string,
    query: DatasetContentsQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("GET", "/datasets/{datasetName}/contents", {
      pathParams: { datasetName },
      query: { ...query },
      ...options,
    });
  }

  /** `GET /tags#resourceArn` */
  listTagsForResource(resourceArn: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("GET", "/tags#resourceArn", { query: { resourceArn }, ...options });
  }

  /** `POST /tags#resourceArn` */
  tagResource(resourceArn: string, body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/tags#resourceArn", { query: { resourceArn }, body, ...options });
  }

  /** `POST /pipelineactivities/run` */
  runPipelineActivity(body: JsonObject, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("POST", "/pipelineactivities/run", { body, ...options });
  }

  /** `GET /channels/{channelName}/sample` */
  sampleChannelData(
    channelName: string,
    query: SampleQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("GET", "/channels/{channelName}/sample", {
      pathParams: { channelName },
      query: { ...query },
      ...options,
    });
  }

  /** `POST /pipelines/{pipelineName}/reprocessing` */
  startPipelineReprocessing(
    pipelineName: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("POST", "/pipelines/{pipelineName}/reprocessing", {
      pathParams: { pipelineName },
      body,
      ...options,
    });
  }

  /** `DELETE /tags#resourceArn&tagKeys` */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DELETE", "/tags#resourceArn&tagKeys", {
      query: { resourceArn, tagKeys },
      ...options,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
