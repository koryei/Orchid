/**
 * Zero-dependency TypeScript SDK for the Azure Stream Analytics Outputs API
 * (`apisguru-apis-azure.com-streamanalytics-outputs-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OUTPUTS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs";
const OUTPUT_PATH = `${OUTPUTS_PATH}/{outputName}`;
const OUTPUT_TEST_PATH = `${OUTPUT_PATH}/test`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OUTPUTS_PATH, operationId: "Outputs_ListByStreamingJob" },
  { method: "DELETE", path: OUTPUT_PATH, operationId: "Outputs_Delete" },
  { method: "GET", path: OUTPUT_PATH, operationId: "Outputs_Get" },
  { method: "PATCH", path: OUTPUT_PATH, operationId: "Outputs_Update" },
  { method: "PUT", path: OUTPUT_PATH, operationId: "Outputs_CreateOrReplace" },
  { method: "POST", path: OUTPUT_TEST_PATH, operationId: "Outputs_Test" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The base sub-resource model definition. */
export interface SubResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Describes the data source that output will be written to. */
export interface OutputDataSource {
  type?: string;
  properties?: Record<string, unknown>;
}

/** Describes how data is serialized when written to an output. */
export interface Serialization {
  type?: string;
  properties?: Record<string, unknown>;
}

/** Condition applicable to the resource that warrants customer attention. */
export interface DiagnosticsCondition {
  code?: string;
  message?: string;
  since?: string;
}

/** Diagnostics block attached to an output. */
export interface OutputDiagnostics {
  conditions?: DiagnosticsCondition[];
}

/** The properties that are associated with an output. */
export interface OutputProperties {
  datasource?: OutputDataSource;
  diagnostics?: OutputDiagnostics;
  etag?: string;
  serialization?: Serialization;
}

/** An output object, containing all information associated with the named output. */
export interface Output extends SubResource {
  properties?: OutputProperties;
}

/** Object containing a list of outputs under a streaming job. */
export interface OutputListResult {
  nextLink?: string;
  value?: Output[];
}

/** Status of an output connection test. */
export interface OutputTestResult {
  status?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

/** Path parameters shared by the single-output operations. */
export interface OutputPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  jobName: string;
  outputName: string;
}

/** Path parameters of the collection operation. */
export interface JobPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  jobName: string;
}

/** Parameters accepted by {@link OrchidClient.listOutputs}. */
export interface ListOutputsParams extends JobPathParams {
  /** OData `$select` query parameter, currently only `*` is valid. */
  select?: string;
  /** Overrides the default `api-version` query parameter. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getOutput}. */
export interface GetOutputParams extends OutputPathParams {
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.deleteOutput}. */
export interface DeleteOutputParams extends OutputPathParams {
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.updateOutput}. */
export interface UpdateOutputParams extends OutputPathParams {
  /** Partial output definition applied with PATCH. */
  output: Output;
  /** Optimistic-concurrency ETag sent as `If-Match`. */
  ifMatch?: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.createOrReplaceOutput}. */
export interface CreateOrReplaceOutputParams extends OutputPathParams {
  /** Full output definition applied with PUT. */
  output: Output;
  /** Optimistic-concurrency ETag sent as `If-Match`. */
  ifMatch?: string;
  /** `*` creates only when the output does not exist yet; sent as `If-None-Match`. */
  ifNoneMatch?: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.testOutput}. */
export interface TestOutputParams extends OutputPathParams {
  /** Optional output definition overriding the stored one during the test. */
  output?: Output;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (2016-03-01). */
  apiVersion?: string;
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
  /** Bearer token provider for Azure Active Directory authentication. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..") || /%(2e|2f|5c)/i.test(value)) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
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

interface RequestSetup {
  method: string;
  pathTemplate: string;
  pathParams: Record<string, string>;
  query: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  options?: RequestOptions;
}

/**
 * Typed client for the Azure Stream Analytics Outputs management API.
 *
 * @example
 * const client = new OrchidClient({ getAccessToken: () => token });
 * const outputs = await client.listOutputs({ subscriptionId, resourceGroupName, jobName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getAccessToken = options.getAccessToken;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(key, value);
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

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs` */
  async listOutputs(params: ListOutputsParams, options: RequestOptions = {}): Promise<OutputListResult> {
    return this.request<OutputListResult>({
      method: "GET",
      pathTemplate: OUTPUTS_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        jobName: params.jobName,
      },
      query: {
        "$select": params.select,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}` */
  async deleteOutput(params: DeleteOutputParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>({
      method: "DELETE",
      pathTemplate: OUTPUT_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        jobName: params.jobName,
        outputName: params.outputName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}` */
  async getOutput(params: GetOutputParams, options: RequestOptions = {}): Promise<Output> {
    return this.request<Output>({
      method: "GET",
      pathTemplate: OUTPUT_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        jobName: params.jobName,
        outputName: params.outputName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}` */
  async updateOutput(params: UpdateOutputParams, options: RequestOptions = {}): Promise<Output> {
    return this.request<Output>({
      method: "PATCH",
      pathTemplate: OUTPUT_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        jobName: params.jobName,
        outputName: params.outputName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.output,
      headers: params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      options,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}` */
  async createOrReplaceOutput(
    params: CreateOrReplaceOutputParams,
    options: RequestOptions = {}
  ): Promise<Output> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    if (params.ifNoneMatch !== undefined) {
      headers["If-None-Match"] = params.ifNoneMatch;
    }
    return this.request<Output>({
      method: "PUT",
      pathTemplate: OUTPUT_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        jobName: params.jobName,
        outputName: params.outputName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.output,
      headers,
      options,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}/test` */
  async testOutput(
    params: TestOutputParams,
    options: RequestOptions = {}
  ): Promise<OutputTestResult | undefined> {
    return this.request<OutputTestResult | undefined>({
      method: "POST",
      pathTemplate: OUTPUT_TEST_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        jobName: params.jobName,
        outputName: params.outputName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.output,
      options,
    });
  }

  private async request<T>(setup: RequestSetup): Promise<T> {
    const url = this.buildUrl(setup.pathTemplate, setup.pathParams, setup.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      setup.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(setup.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.getAccessToken) {
          const token = await this.getAccessToken();
          if (token) {
            headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
          }
        }
        let payload: string | undefined;
        if (setup.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(setup.body);
        }

        const response = await this.fetchFn(url, {
          method: setup.method,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${setup.method} ${setup.pathTemplate}`, response.status, parsed);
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
        setup.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${setup.method} ${setup.pathTemplate}`);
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
