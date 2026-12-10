/**
 * Zero-dependency TypeScript SDK for the AWS IoT Events control plane API
 * (2018-07-27).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iotevents-2018-07-27-openapi.json`.
 */
import { appendQuery, expandPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for the free-form AWS request/response bodies. */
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

/** Configuration for {@link IotEventsClient}. */
export interface IotEventsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Pagination parameters shared by every list operation. */
export interface Pagination {
  nextToken?: string;
  maxResults?: number;
}

/** Error thrown for every non-2xx response. */
export class IotEventsApiError extends Error {
  readonly status: number;
  readonly body: JsonObject | undefined;

  constructor(message: string, status: number, body: JsonObject | undefined) {
    super(message);
    this.name = "IotEventsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iotevents.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/alarm-models", operationId: "CreateAlarmModel" },
  { method: "GET", path: "/alarm-models", operationId: "ListAlarmModels" },
  { method: "POST", path: "/detector-models", operationId: "CreateDetectorModel" },
  { method: "GET", path: "/detector-models", operationId: "ListDetectorModels" },
  { method: "POST", path: "/inputs", operationId: "CreateInput" },
  { method: "GET", path: "/inputs", operationId: "ListInputs" },
  { method: "DELETE", path: "/alarm-models/{alarmModelName}", operationId: "DeleteAlarmModel" },
  { method: "GET", path: "/alarm-models/{alarmModelName}", operationId: "DescribeAlarmModel" },
  { method: "POST", path: "/alarm-models/{alarmModelName}", operationId: "UpdateAlarmModel" },
  {
    method: "DELETE",
    path: "/detector-models/{detectorModelName}",
    operationId: "DeleteDetectorModel",
  },
  {
    method: "GET",
    path: "/detector-models/{detectorModelName}",
    operationId: "DescribeDetectorModel",
  },
  {
    method: "POST",
    path: "/detector-models/{detectorModelName}",
    operationId: "UpdateDetectorModel",
  },
  { method: "DELETE", path: "/inputs/{inputName}", operationId: "DeleteInput" },
  { method: "GET", path: "/inputs/{inputName}", operationId: "DescribeInput" },
  { method: "PUT", path: "/inputs/{inputName}", operationId: "UpdateInput" },
  {
    method: "GET",
    path: "/analysis/detector-models/{analysisId}",
    operationId: "DescribeDetectorModelAnalysis",
  },
  { method: "GET", path: "/logging", operationId: "DescribeLoggingOptions" },
  { method: "PUT", path: "/logging", operationId: "PutLoggingOptions" },
  {
    method: "GET",
    path: "/analysis/detector-models/{analysisId}/results",
    operationId: "GetDetectorModelAnalysisResults",
  },
  {
    method: "GET",
    path: "/alarm-models/{alarmModelName}/versions",
    operationId: "ListAlarmModelVersions",
  },
  {
    method: "GET",
    path: "/detector-models/{detectorModelName}/versions",
    operationId: "ListDetectorModelVersions",
  },
  { method: "POST", path: "/input-routings", operationId: "ListInputRoutings" },
  { method: "GET", path: "/tags#resourceArn", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags#resourceArn", operationId: "TagResource" },
  { method: "POST", path: "/analysis/detector-models/", operationId: "StartDetectorModelAnalysis" },
  { method: "DELETE", path: "/tags#resourceArn&tagKeys", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBody(text: string): JsonObject | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return isJsonObject(parsed) ? parsed : { value: parsed };
  } catch {
    return { value: text };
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
 * Client for the AWS IoT Events control plane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class IotEventsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IotEventsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://iotevents.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<JsonObject | undefined> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IotEventsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof IotEventsApiError) {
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

  /** Creates an alarm model that monitors one input attribute. */
  createAlarmModel(input: { body: JsonObject }, options?: RequestOptions) {
    return this.request("CreateAlarmModel", "POST", "/alarm-models", input.body, options);
  }

  /** Lists the alarm models you created. */
  listAlarmModels(input: Pagination = {}, options?: RequestOptions) {
    return this.request(
      "ListAlarmModels",
      "GET",
      appendQuery("/alarm-models", { nextToken: input.nextToken, maxResults: input.maxResults }),
      undefined,
      options
    );
  }

  /** Creates a detector model. */
  createDetectorModel(input: { body: JsonObject }, options?: RequestOptions) {
    return this.request("CreateDetectorModel", "POST", "/detector-models", input.body, options);
  }

  /** Lists the detector models you created. */
  listDetectorModels(input: Pagination = {}, options?: RequestOptions) {
    return this.request(
      "ListDetectorModels",
      "GET",
      appendQuery("/detector-models", {
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
      undefined,
      options
    );
  }

  /** Creates an input. */
  createInput(input: { body: JsonObject }, options?: RequestOptions) {
    return this.request("CreateInput", "POST", "/inputs", input.body, options);
  }

  /** Lists the inputs you created. */
  listInputs(input: Pagination = {}, options?: RequestOptions) {
    return this.request(
      "ListInputs",
      "GET",
      appendQuery("/inputs", { nextToken: input.nextToken, maxResults: input.maxResults }),
      undefined,
      options
    );
  }

  /** Deletes an alarm model and every alarm instance created from it. */
  deleteAlarmModel(input: { alarmModelName: string }, options?: RequestOptions) {
    const path = expandPath("/alarm-models/{alarmModelName}", {
      alarmModelName: input.alarmModelName,
    });
    return this.request("DeleteAlarmModel", "DELETE", path, undefined, options);
  }

  /** Retrieves information about an alarm model. */
  describeAlarmModel(
    input: { alarmModelName: string; version?: string },
    options?: RequestOptions
  ) {
    const path = appendQuery(
      expandPath("/alarm-models/{alarmModelName}", { alarmModelName: input.alarmModelName }),
      { version: input.version }
    );
    return this.request("DescribeAlarmModel", "GET", path, undefined, options);
  }

  /** Updates an alarm model. */
  updateAlarmModel(input: { alarmModelName: string; body: JsonObject }, options?: RequestOptions) {
    const path = expandPath("/alarm-models/{alarmModelName}", {
      alarmModelName: input.alarmModelName,
    });
    return this.request("UpdateAlarmModel", "POST", path, input.body, options);
  }

  /** Deletes a detector model and its active instances. */
  deleteDetectorModel(input: { detectorModelName: string }, options?: RequestOptions) {
    const path = expandPath("/detector-models/{detectorModelName}", {
      detectorModelName: input.detectorModelName,
    });
    return this.request("DeleteDetectorModel", "DELETE", path, undefined, options);
  }

  /** Describes a detector model. */
  describeDetectorModel(
    input: { detectorModelName: string; version?: string },
    options?: RequestOptions
  ) {
    const path = appendQuery(
      expandPath("/detector-models/{detectorModelName}", {
        detectorModelName: input.detectorModelName,
      }),
      { version: input.version }
    );
    return this.request("DescribeDetectorModel", "GET", path, undefined, options);
  }

  /** Updates a detector model. */
  updateDetectorModel(
    input: { detectorModelName: string; body: JsonObject },
    options?: RequestOptions
  ) {
    const path = expandPath("/detector-models/{detectorModelName}", {
      detectorModelName: input.detectorModelName,
    });
    return this.request("UpdateDetectorModel", "POST", path, input.body, options);
  }

  /** Deletes an input. */
  deleteInput(input: { inputName: string }, options?: RequestOptions) {
    const path = expandPath("/inputs/{inputName}", { inputName: input.inputName });
    return this.request("DeleteInput", "DELETE", path, undefined, options);
  }

  /** Describes an input. */
  describeInput(input: { inputName: string }, options?: RequestOptions) {
    const path = expandPath("/inputs/{inputName}", { inputName: input.inputName });
    return this.request("DescribeInput", "GET", path, undefined, options);
  }

  /** Updates an input. */
  updateInput(input: { inputName: string; body: JsonObject }, options?: RequestOptions) {
    const path = expandPath("/inputs/{inputName}", { inputName: input.inputName });
    return this.request("UpdateInput", "PUT", path, input.body, options);
  }

  /** Retrieves runtime information about a detector model analysis. */
  describeDetectorModelAnalysis(input: { analysisId: string }, options?: RequestOptions) {
    const path = expandPath("/analysis/detector-models/{analysisId}", {
      analysisId: input.analysisId,
    });
    return this.request("DescribeDetectorModelAnalysis", "GET", path, undefined, options);
  }

  /** Retrieves the current AWS IoT Events logging settings. */
  describeLoggingOptions(options?: RequestOptions) {
    return this.request("DescribeLoggingOptions", "GET", "/logging", undefined, options);
  }

  /** Sets or updates the AWS IoT Events logging settings. */
  putLoggingOptions(input: { body: JsonObject }, options?: RequestOptions) {
    return this.request("PutLoggingOptions", "PUT", "/logging", input.body, options);
  }

  /** Retrieves one or more analysis results of a detector model. */
  getDetectorModelAnalysisResults(
    input: { analysisId: string; nextToken?: string; maxResults?: number },
    options?: RequestOptions
  ) {
    const path = appendQuery(
      expandPath("/analysis/detector-models/{analysisId}/results", {
        analysisId: input.analysisId,
      }),
      { nextToken: input.nextToken, maxResults: input.maxResults }
    );
    return this.request("GetDetectorModelAnalysisResults", "GET", path, undefined, options);
  }

  /** Lists every version of an alarm model. */
  listAlarmModelVersions(
    input: { alarmModelName: string } & Pagination,
    options?: RequestOptions
  ) {
    const path = appendQuery(
      expandPath("/alarm-models/{alarmModelName}/versions", {
        alarmModelName: input.alarmModelName,
      }),
      { nextToken: input.nextToken, maxResults: input.maxResults }
    );
    return this.request("ListAlarmModelVersions", "GET", path, undefined, options);
  }

  /** Lists every version of a detector model. */
  listDetectorModelVersions(
    input: { detectorModelName: string } & Pagination,
    options?: RequestOptions
  ) {
    const path = appendQuery(
      expandPath("/detector-models/{detectorModelName}/versions", {
        detectorModelName: input.detectorModelName,
      }),
      { nextToken: input.nextToken, maxResults: input.maxResults }
    );
    return this.request("ListDetectorModelVersions", "GET", path, undefined, options);
  }

  /** Lists one or more input routings. */
  listInputRoutings(input: { body: JsonObject }, options?: RequestOptions) {
    return this.request("ListInputRoutings", "POST", "/input-routings", input.body, options);
  }

  /** Lists the tags assigned to a resource. */
  listTagsForResource(input: { resourceArn: string }, options?: RequestOptions) {
    const path = appendQuery("/tags", { resourceArn: input.resourceArn });
    return this.request("ListTagsForResource", "GET", path, undefined, options);
  }

  /** Adds to or modifies the tags of a resource. */
  tagResource(input: { resourceArn: string; body: JsonObject }, options?: RequestOptions) {
    const path = appendQuery("/tags", { resourceArn: input.resourceArn });
    return this.request("TagResource", "POST", path, input.body, options);
  }

  /** Performs an analysis of a detector model. */
  startDetectorModelAnalysis(input: { body: JsonObject }, options?: RequestOptions) {
    return this.request(
      "StartDetectorModelAnalysis",
      "POST",
      "/analysis/detector-models/",
      input.body,
      options
    );
  }

  /** Removes the given tags from a resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ) {
    const path = appendQuery("/tags", {
      resourceArn: input.resourceArn,
      tagKeys: input.tagKeys,
    });
    return this.request("UntagResource", "DELETE", path, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IotEventsClientConfig = {}): IotEventsClient {
  return new IotEventsClient(config);
}
