/**
 * Zero-dependency TypeScript SDK for the Azure Stream Analytics Functions API
 * (`apisguru-apis-azure.com-streamanalytics-functions-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./patch-helper";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FUNCTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions";
const FUNCTION_PATH = `${FUNCTIONS_PATH}/{functionName}`;

/** 100% of the operations defined in the Stream Analytics Functions OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FUNCTIONS_PATH, operationId: "Functions_ListByStreamingJob" },
  { method: "DELETE", path: FUNCTION_PATH, operationId: "Functions_Delete" },
  { method: "GET", path: FUNCTION_PATH, operationId: "Functions_Get" },
  { method: "PATCH", path: FUNCTION_PATH, operationId: "Functions_Update" },
  { method: "PUT", path: FUNCTION_PATH, operationId: "Functions_CreateOrReplace" },
  {
    method: "POST",
    path: `${FUNCTION_PATH}/RetrieveDefaultDefinition`,
    operationId: "Functions_RetrieveDefaultDefinition",
  },
  { method: "POST", path: `${FUNCTION_PATH}/test`, operationId: "Functions_Test" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The base sub-resource model definition. */
export interface SubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Describes one input parameter of a function. */
export interface FunctionInput {
  readonly dataType?: string;
  readonly isConfigurationParameter?: boolean;
}

/** Describes the output of a function. */
export interface FunctionOutput {
  readonly dataType?: string;
}

/** The physical binding of the function. */
export interface FunctionBinding {
  readonly type?: string;
}

/** The binding properties associated with a JavaScript function. */
export interface JavaScriptFunctionBindingProperties {
  readonly script?: string;
}

/** The binding to a JavaScript function. */
export interface JavaScriptFunctionBinding extends FunctionBinding {
  readonly properties?: JavaScriptFunctionBindingProperties;
}

/** Describes an input column for the Azure Machine Learning web service endpoint. */
export interface AzureMachineLearningWebServiceInputColumn {
  readonly dataType?: string;
  readonly mapTo?: number;
  readonly name?: string;
}

/** The inputs for the Azure Machine Learning web service endpoint. */
export interface AzureMachineLearningWebServiceInputs {
  readonly columnNames?: readonly AzureMachineLearningWebServiceInputColumn[];
  readonly name?: string;
}

/** Describes an output column for the Azure Machine Learning web service endpoint. */
export interface AzureMachineLearningWebServiceOutputColumn {
  readonly dataType?: string;
  readonly name?: string;
}

/** The binding properties associated with an Azure Machine Learning web service. */
export interface AzureMachineLearningWebServiceFunctionBindingProperties {
  readonly apiKey?: string;
  readonly batchSize?: number;
  readonly endpoint?: string;
  readonly inputs?: AzureMachineLearningWebServiceInputs;
  readonly outputs?: readonly AzureMachineLearningWebServiceOutputColumn[];
}

/** The binding to an Azure Machine Learning web service. */
export interface AzureMachineLearningWebServiceFunctionBinding extends FunctionBinding {
  readonly properties?: AzureMachineLearningWebServiceFunctionBindingProperties;
}

/** Describes the configuration of a scalar function. */
export interface ScalarFunctionConfiguration {
  readonly binding?: FunctionBinding;
  readonly inputs?: readonly FunctionInput[];
  readonly output?: FunctionOutput;
}

/** The properties that are associated with a function. */
export interface FunctionProperties {
  readonly etag?: string;
  readonly type?: string;
}

/** The properties that are associated with a scalar function. */
export interface ScalarFunctionProperties extends FunctionProperties {
  readonly properties?: ScalarFunctionConfiguration;
}

/** A function object, containing all information associated with the named function. */
export interface Function extends SubResource {
  readonly properties?: FunctionProperties;
}

/** Object containing a list of functions under a streaming job. */
export interface FunctionListResult {
  readonly nextLink?: string;
  readonly value?: readonly Function[];
}

/** The function type. */
export type UdfType = "Scalar";

/** The binding retrieval properties associated with a JavaScript function. */
export interface JavaScriptFunctionBindingRetrievalProperties {
  readonly script?: string;
  readonly udfType?: UdfType;
}

/** The binding retrieval properties associated with an Azure Machine Learning web service. */
export interface AzureMachineLearningWebServiceFunctionBindingRetrievalProperties {
  readonly executeEndpoint?: string;
  readonly udfType?: UdfType;
}

/** Parameters used to specify the type of function to retrieve the default definition for. */
export interface FunctionRetrieveDefaultDefinitionParameters {
  readonly bindingType?: string;
}

/** The parameters needed to retrieve the default function definition for a JavaScript function. */
export interface JavaScriptFunctionRetrieveDefaultDefinitionParameters
  extends FunctionRetrieveDefaultDefinitionParameters {
  readonly bindingRetrievalProperties?: JavaScriptFunctionBindingRetrievalProperties;
}

/** The parameters needed to retrieve the default definition for an Azure ML function. */
export interface AzureMachineLearningWebServiceFunctionRetrieveDefaultDefinitionParameters
  extends FunctionRetrieveDefaultDefinitionParameters {
  readonly bindingRetrievalProperties?: AzureMachineLearningWebServiceFunctionBindingRetrievalProperties;
}

/** Describes the status of the test operation along with error information, if applicable. */
export interface FunctionTestResult {
  readonly status?: string;
  readonly error?: { readonly code?: string; readonly message?: string };
}

/** Parameters accepted by {@link StreamAnalyticsFunctionsClient.listByStreamingJob}. */
export interface ListByStreamingJobParams {
  /** The `$select` OData query parameter; only `*` is currently accepted. */
  readonly select?: string;
}

/** Constructor options for {@link StreamAnalyticsFunctionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-03-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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
 * Typed client for the Azure Stream Analytics Functions management API.
 *
 * @example
 * const client = new StreamAnalyticsFunctionsClient({ token: process.env.AZURE_TOKEN });
 * const functions = await client.listByStreamingJob("sub", "rg", "job");
 */
export class StreamAnalyticsFunctionsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET .../functions` - lists all functions under the specified streaming job. */
  async listByStreamingJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    params: ListByStreamingJobParams = {},
    options: RequestOptions = {}
  ): Promise<FunctionListResult> {
    const path = fillPath(FUNCTIONS_PATH, { subscriptionId, resourceGroupName, jobName });
    return this.send<FunctionListResult>("GET", path, {
      query: { "$select": params.select },
      signal: options.signal,
    });
  }

  /** `GET .../functions/{functionName}` - gets details about the specified function. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    functionName: string,
    options: RequestOptions = {}
  ): Promise<Function> {
    const path = fillPath(FUNCTION_PATH, { subscriptionId, resourceGroupName, jobName, functionName });
    return this.send<Function>("GET", path, { signal: options.signal });
  }

  /** `PUT .../functions/{functionName}` - creates a function or replaces an existing one. */
  async createOrReplace(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    functionName: string,
    body: Function,
    params: { readonly ifMatch?: string; readonly ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<Function> {
    const path = fillPath(FUNCTION_PATH, { subscriptionId, resourceGroupName, jobName, functionName });
    return this.send<Function>("PUT", path, {
      headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      body,
      signal: options.signal,
    });
  }

  /** `PATCH .../functions/{functionName}` - partially updates an existing function. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    functionName: string,
    body: Function,
    params: { readonly ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<Function> {
    const path = fillPath(FUNCTION_PATH, { subscriptionId, resourceGroupName, jobName, functionName });
    return this.send<Function>("PATCH", path, {
      headers: { "If-Match": params.ifMatch },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../functions/{functionName}` - deletes a function from the streaming job. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    functionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(FUNCTION_PATH, { subscriptionId, resourceGroupName, jobName, functionName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../functions/{functionName}/RetrieveDefaultDefinition` - retrieves the default definition. */
  async retrieveDefaultDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    functionName: string,
    body: FunctionRetrieveDefaultDefinitionParameters,
    options: RequestOptions = {}
  ): Promise<Function> {
    const path = fillPath(`${FUNCTION_PATH}/RetrieveDefaultDefinition`, {
      subscriptionId,
      resourceGroupName,
      jobName,
      functionName,
    });
    return this.send<Function>("POST", path, { body, signal: options.signal });
  }

  /**
   * `POST .../functions/{functionName}/test` - tests whether the function information is valid.
   * Resolves with the test result, or `null` when the service accepts the request
   * asynchronously (`202`).
   */
  async test(
    subscriptionId: string,
    resourceGroupName: string,
    jobName: string,
    functionName: string,
    body: Function | undefined,
    options: RequestOptions = {}
  ): Promise<FunctionTestResult | null> {
    const path = fillPath(`${FUNCTION_PATH}/test`, {
      subscriptionId,
      resourceGroupName,
      jobName,
      functionName,
    });
    const result = await this.sendRaw("POST", path, { body, signal: options.signal });
    if (result.status === 202 || result.data === undefined) {
      return null;
    }
    return result.data as FunctionTestResult;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value.length > 0) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new StreamAnalyticsFunctionsClient(options)`. */
export function createClient(options: ClientOptions = {}): StreamAnalyticsFunctionsClient {
  return new StreamAnalyticsFunctionsClient(options);
}
