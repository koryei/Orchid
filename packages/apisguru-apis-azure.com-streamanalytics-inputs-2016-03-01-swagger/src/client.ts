/**
 * Zero-dependency TypeScript SDK for the Azure Stream Analytics Inputs API
 * (`apisguru-apis-azure.com-streamanalytics-inputs-2016-03-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs",
    operationId: "Inputs_ListByStreamingJob",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}",
    operationId: "Inputs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}",
    operationId: "Inputs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}",
    operationId: "Inputs_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}",
    operationId: "Inputs_CreateOrReplace",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}/test",
    operationId: "Inputs_Test",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The base sub-resource model definition. */
export interface SubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Specifies the encoding of the incoming data. */
export type Encoding = "UTF8";

/** Specifies the format of the JSON the output will be written in. */
export type JsonOutputSerializationFormat = "LineSeparated" | "Array";

/** Properties shared by the supported serialization types. */
export interface SerializationProperties {
  readonly encoding?: Encoding;
  readonly fieldDelimiter?: string;
  readonly format?: JsonOutputSerializationFormat;
}

/** Describes how data from an input is serialized. */
export interface Serialization {
  readonly type: string;
  readonly properties?: SerializationProperties;
}

/** Describes how data is serialized in CSV format. */
export interface CsvSerialization extends Serialization {
  readonly type: "Csv";
}

/** Describes how data is serialized in JSON format. */
export interface JsonSerialization extends Serialization {
  readonly type: "Json";
}

/** Describes how data is serialized in Avro format. */
export interface AvroSerialization extends Serialization {
  readonly type: "Avro";
}

/** An Azure Storage account used by a blob data source. */
export interface StorageAccount {
  readonly accountKey?: string;
  readonly accountName?: string;
}

/** Properties associated with a blob data source. */
export interface BlobDataSourceProperties {
  readonly container?: string;
  readonly dateFormat?: string;
  readonly pathPattern?: string;
  readonly storageAccounts?: readonly StorageAccount[];
  readonly timeFormat?: string;
}

/** Describes an input data source containing stream data. */
export interface StreamInputDataSource {
  readonly type: string;
  readonly properties?: object;
}

/** Describes an input data source containing reference data. */
export interface ReferenceInputDataSource {
  readonly type: string;
  readonly properties?: object;
}

/** Describes a blob input data source containing stream data. */
export interface BlobStreamInputDataSource extends StreamInputDataSource {
  readonly type: "Microsoft.Storage/Blob";
  readonly properties?: BlobDataSourceProperties & { readonly sourcePartitionCount?: number };
}

/** Describes a blob input data source containing reference data. */
export interface BlobReferenceInputDataSource extends ReferenceInputDataSource {
  readonly type: "Microsoft.Storage/Blob";
  readonly properties?: BlobDataSourceProperties;
}

/** Common properties of Service Bus data sources. */
export interface ServiceBusDataSourceProperties {
  readonly serviceBusNamespace?: string;
  readonly sharedAccessPolicyKey?: string;
  readonly sharedAccessPolicyName?: string;
}

/** Describes an Event Hub input data source containing stream data. */
export interface EventHubStreamInputDataSource extends StreamInputDataSource {
  readonly type: "Microsoft.ServiceBus/EventHub";
  readonly properties?: ServiceBusDataSourceProperties & {
    readonly eventHubName?: string;
    readonly consumerGroupName?: string;
  };
}

/** Describes an IoT Hub input data source containing stream data. */
export interface IoTHubStreamInputDataSource extends StreamInputDataSource {
  readonly type: "Microsoft.Devices/IotHubs";
  readonly properties?: {
    readonly consumerGroupName?: string;
    readonly endpoint?: string;
    readonly iotHubNamespace?: string;
    readonly sharedAccessPolicyKey?: string;
    readonly sharedAccessPolicyName?: string;
  };
}

/** Every data source shape an input can point at. */
export type InputDataSource =
  | BlobStreamInputDataSource
  | BlobReferenceInputDataSource
  | EventHubStreamInputDataSource
  | IoTHubStreamInputDataSource
  | StreamInputDataSource
  | ReferenceInputDataSource;

/** A condition applicable to a resource that warrants customer attention. */
export interface DiagnosticCondition {
  readonly code?: string;
  readonly message?: string;
  readonly since?: string;
}

/** Conditions applicable to an input or job. */
export interface Diagnostics {
  readonly conditions?: readonly DiagnosticCondition[];
}

/** Properties associated with an input. */
export interface InputProperties {
  readonly diagnostics?: Diagnostics;
  readonly etag?: string;
  readonly serialization?: Serialization;
  readonly type?: string;
  readonly datasource?: InputDataSource;
}

/** Properties of a stream input. */
export interface StreamInputProperties extends InputProperties {
  readonly type: "Stream";
}

/** Properties of a reference input. */
export interface ReferenceInputProperties extends InputProperties {
  readonly type: "Reference";
}

/** An input object, containing all information associated with the named input. */
export interface Input extends SubResource {
  readonly properties?: InputProperties;
}

/** Object containing a list of inputs under a streaming job. */
export interface InputListResult {
  readonly nextLink?: string;
  readonly value?: readonly Input[];
}

/** Describes the error that occurred. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Describes the status of the test operation along with error information. */
export interface ResourceTestStatus {
  readonly error?: ErrorResponse;
  readonly status?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one input under a streaming job. */
export interface InputParams {
  readonly resourceGroupName: string;
  readonly jobName: string;
  readonly inputName: string;
}

/** Parameters identifying the inputs collection of one streaming job. */
export interface JobParams {
  readonly resourceGroupName: string;
  readonly jobName: string;
}

/** Options for the inputs listing operation. */
export interface ListInputsOptions extends RequestOptions {
  /** The `$select` OData query parameter; only `*` is currently accepted. */
  readonly select?: string;
}

/** Options for the create-or-replace operation. */
export interface CreateOrReplaceOptions extends RequestOptions {
  readonly ifMatch?: string;
  readonly ifNoneMatch?: string;
}

/** Options for the update operation. */
export interface UpdateOptions extends RequestOptions {
  readonly ifMatch?: string;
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
const DEFAULT_API_VERSION = "2016-03-01";
const JOB_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}";
const INPUTS_PATH = `${JOB_PATH}/inputs`;
const INPUT_PATH = `${INPUTS_PATH}/{inputName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Stream Analytics Inputs API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const inputs = await client.listByStreamingJob({ resourceGroupName: "rg", jobName: "job" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../inputs` — lists all inputs under the specified streaming job. */
  async listByStreamingJob(params: JobParams, options: ListInputsOptions = {}): Promise<InputListResult> {
    return this.request<InputListResult>(
      "GET",
      INPUTS_PATH,
      { resourceGroupName: params.resourceGroupName, jobName: params.jobName },
      undefined,
      options,
      {},
      { $select: options.select, "api-version": options.apiVersion ?? this.apiVersion }
    );
  }

  /** `GET .../inputs/{inputName}` — gets details about the specified input. */
  async get(params: InputParams, options: RequestOptions = {}): Promise<Input> {
    return this.request<Input>("GET", INPUT_PATH, this.pathParams(params), undefined, options);
  }

  /** `PUT .../inputs/{inputName}` — creates or replaces an input. */
  async createOrReplace(params: InputParams, body: Input, options: CreateOrReplaceOptions = {}): Promise<Input> {
    return this.request<Input>(
      "PUT",
      INPUT_PATH,
      this.pathParams(params),
      body,
      options,
      this.conditionalHeaders(options)
    );
  }

  /** `PATCH .../inputs/{inputName}` — partially updates an existing input. */
  async update(params: InputParams, body: Input, options: UpdateOptions = {}): Promise<Input> {
    return this.request<Input>(
      "PATCH",
      INPUT_PATH,
      this.pathParams(params),
      body,
      options,
      this.conditionalHeaders(options)
    );
  }

  /** `DELETE .../inputs/{inputName}` — deletes an input from the streaming job. */
  async delete(params: InputParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", INPUT_PATH, this.pathParams(params), undefined, options);
  }

  /** `POST .../inputs/{inputName}/test` — tests whether an input's datasource is reachable. */
  async test(params: InputParams, body?: Input, options: RequestOptions = {}): Promise<ResourceTestStatus> {
    const result = await this.request<ResourceTestStatus | undefined>(
      "POST",
      `${INPUT_PATH}/test`,
      this.pathParams(params),
      body,
      options
    );
    return result ?? { status: "TestSucceeded" };
  }

  private pathParams(params: InputParams): Record<string, PathValue> {
    return {
      resourceGroupName: params.resourceGroupName,
      jobName: params.jobName,
      inputName: params.inputName,
    };
  }

  private conditionalHeaders(options: UpdateOptions & CreateOrReplaceOptions): Record<string, string> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    if (options.ifNoneMatch !== undefined) {
      headers["If-None-Match"] = options.ifNoneMatch;
    }
    return headers;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {},
    queryOverride?: Record<string, QueryValue>
  ): Promise<T> {
    const url = this.buildUrl(
      pathTemplate,
      pathParams,
      queryOverride ?? { "api-version": options.apiVersion ?? this.apiVersion }
    );
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
