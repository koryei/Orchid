/**
 * Zero-dependency TypeScript SDK for the Amazon Augmented AI Runtime API
 * (2019-11-07).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-sagemaker-a2i-runtime-2019-11-07-openapi.json`
 * is exposed as one typed method.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link A2iRuntimeClient}. */
export interface A2iRuntimeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class A2iRuntimeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "A2iRuntimeApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://a2i-runtime.sagemaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a human loop: lowercase alphanumerics and hyphens, 1-63 chars. */
export type HumanLoopName = string;
/** Amazon Resource Name of a flow definition. */
export type FlowDefinitionArn = string;
/** Amazon Resource Name of a human loop. */
export type HumanLoopArn = string;
/** ISO 8601 timestamp. */
export type Timestamp = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Status of a human loop. */
export type HumanLoopStatus = "InProgress" | "Failed" | "Completed" | "Stopped" | "Stopping";
/** Order in which list results are returned. */
export type SortOrder = "Ascending" | "Descending";
/** Declaration about the content of the data being reviewed. */
export type ContentClassifier = "FreeOfPersonallyIdentifiableInformation" | "FreeOfAdultContent";

/** Serialized input from the human loop, at most 3 MiB. */
export interface HumanLoopInput {
  InputContent: string;
}

/** Attributes describing the data to be labeled. */
export interface HumanLoopDataAttributes {
  ContentClassifiers: ContentClassifier[];
}

/** Request body of {@link A2iRuntimeClient.startHumanLoop}. */
export interface StartHumanLoopRequest extends JsonObject {
  HumanLoopName: HumanLoopName;
  FlowDefinitionArn: FlowDefinitionArn;
  HumanLoopInput: HumanLoopInput;
  DataAttributes?: HumanLoopDataAttributes;
}

/** Request body of {@link A2iRuntimeClient.stopHumanLoop}. */
export interface StopHumanLoopRequest extends JsonObject {
  HumanLoopName: HumanLoopName;
}

/** Query parameters of {@link A2iRuntimeClient.listHumanLoops}. */
export interface ListHumanLoopsQuery {
  FlowDefinitionArn: FlowDefinitionArn;
  CreationTimeAfter?: Timestamp;
  CreationTimeBefore?: Timestamp;
  SortOrder?: SortOrder;
  NextToken?: NextToken;
  MaxResults?: number;
}

/** Where Amazon A2I stores the human loop output. */
export interface HumanLoopOutput {
  OutputS3Uri: string;
}

/** Summary information about one human loop. */
export interface HumanLoopSummary {
  HumanLoopName?: HumanLoopName;
  HumanLoopStatus?: HumanLoopStatus;
  CreationTime?: Timestamp;
  FailureReason?: string;
  FlowDefinitionArn?: FlowDefinitionArn;
}

export interface DeleteHumanLoopResponse extends JsonObject {}

export interface DescribeHumanLoopResponse extends JsonObject {
  CreationTime: Timestamp;
  HumanLoopStatus: HumanLoopStatus;
  HumanLoopName: HumanLoopName;
  HumanLoopArn: HumanLoopArn;
  FlowDefinitionArn: FlowDefinitionArn;
  FailureReason?: string;
  FailureCode?: string;
  HumanLoopOutput?: HumanLoopOutput;
}

export interface ListHumanLoopsResponse extends JsonObject {
  HumanLoopSummaries: HumanLoopSummary[];
  NextToken?: NextToken;
}

export interface StartHumanLoopResponse extends JsonObject {
  HumanLoopArn?: HumanLoopArn;
}

export interface StopHumanLoopResponse extends JsonObject {}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "DELETE", path: "/human-loops/{HumanLoopName}", operationId: "DeleteHumanLoop" },
  { method: "GET", path: "/human-loops/{HumanLoopName}", operationId: "DescribeHumanLoop" },
  { method: "GET", path: "/human-loops#FlowDefinitionArn", operationId: "ListHumanLoops" },
  { method: "POST", path: "/human-loops", operationId: "StartHumanLoop" },
  { method: "POST", path: "/human-loops/stop", operationId: "StopHumanLoop" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface RequestSpec {
  method: string;
  path: string;
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | readonly string[] | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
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
 * Client for the Amazon Augmented AI Runtime API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class A2iRuntimeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: A2iRuntimeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://a2i-runtime.sagemaker.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Builds the final request URL for a path template, path params and query. */
  buildRequestUrl(spec: {
    path: string;
    pathParams?: Record<string, string | number | boolean>;
    query?: Record<string, string | number | readonly string[] | undefined>;
  }): string {
    const filled = spec.pathParams === undefined ? spec.path : fillPath(spec.path, spec.pathParams);
    const withQuery = spec.query === undefined ? filled : appendQuery(filled, spec.query);
    return this.buildUrl(withQuery);
  }

  private async request<T>(operationId: string, spec: RequestSpec): Promise<T> {
    const url = this.buildRequestUrl(spec);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = spec.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
          headers.set(key, value);
        }
        if (payload === undefined) {
          headers.delete("Content-Type");
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new A2iRuntimeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof A2iRuntimeApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Deletes the specified human loop for a flow definition. */
  deleteHumanLoop(
    humanLoopName: HumanLoopName,
    options?: RequestOptions
  ): Promise<DeleteHumanLoopResponse> {
    return this.request<DeleteHumanLoopResponse>("DeleteHumanLoop", {
      method: "DELETE",
      path: "/human-loops/{HumanLoopName}",
      pathParams: { HumanLoopName: humanLoopName },
      options,
    });
  }

  /** Returns information about the specified human loop. */
  describeHumanLoop(
    humanLoopName: HumanLoopName,
    options?: RequestOptions
  ): Promise<DescribeHumanLoopResponse> {
    return this.request<DescribeHumanLoopResponse>("DescribeHumanLoop", {
      method: "GET",
      path: "/human-loops/{HumanLoopName}",
      pathParams: { HumanLoopName: humanLoopName },
      options,
    });
  }

  /** Returns information about human loops for a flow definition. */
  listHumanLoops(
    query: ListHumanLoopsQuery,
    options?: RequestOptions
  ): Promise<ListHumanLoopsResponse> {
    return this.request<ListHumanLoopsResponse>("ListHumanLoops", {
      method: "GET",
      path: "/human-loops#FlowDefinitionArn",
      query: {
        FlowDefinitionArn: query.FlowDefinitionArn,
        CreationTimeAfter: query.CreationTimeAfter,
        CreationTimeBefore: query.CreationTimeBefore,
        SortOrder: query.SortOrder,
        NextToken: query.NextToken,
        MaxResults: query.MaxResults,
      },
      options,
    });
  }

  /** Starts a human loop, provided that at least one activation condition is met. */
  startHumanLoop(
    body: StartHumanLoopRequest,
    options?: RequestOptions
  ): Promise<StartHumanLoopResponse> {
    return this.request<StartHumanLoopResponse>("StartHumanLoop", {
      method: "POST",
      path: "/human-loops",
      body,
      options,
    });
  }

  /** Stops the specified human loop. */
  stopHumanLoop(
    body: StopHumanLoopRequest,
    options?: RequestOptions
  ): Promise<StopHumanLoopResponse> {
    return this.request<StopHumanLoopResponse>("StopHumanLoop", {
      method: "POST",
      path: "/human-loops/stop",
      body,
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: A2iRuntimeClientConfig = {}): A2iRuntimeClient {
  return new A2iRuntimeClient(config);
}
