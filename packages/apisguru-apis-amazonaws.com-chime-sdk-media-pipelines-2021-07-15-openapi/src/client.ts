/**
 * Zero-dependency TypeScript SDK for the Amazon Chime SDK Media Pipelines API
 * (2021-07-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation in
 * `specs/valid/apisguru-apis-amazonaws.com-chime-sdk-media-pipelines-2021-07-15-openapi.json`
 * is exposed as a typed method and declared in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, pathOnly, resolveSameOrigin } from "./url";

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

/** Configuration for {@link MediaPipelinesClient}. */
export interface MediaPipelinesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaPipelinesApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MediaPipelinesApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://media-pipelines-chime.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Pagination options shared by the list operations. */
export interface PaginationOptions {
  "next-token"?: string;
  "max-results"?: number;
  MaxResults?: string;
  NextToken?: string;
}

/** Page of media capture pipelines. */
export interface ListMediaCapturePipelinesResponse extends JsonObject {
  MediaCapturePipelines?: JsonObject[];
  NextToken?: string;
}

/** Page of media insights pipeline configurations. */
export interface ListMediaInsightsPipelineConfigurationsResponse extends JsonObject {
  MediaInsightsPipelineConfigurations?: JsonObject[];
  NextToken?: string;
}

/** Page of media pipelines. */
export interface ListMediaPipelinesResponse extends JsonObject {
  MediaPipelines?: JsonObject[];
  NextToken?: string;
}

/** Tags attached to one media pipeline resource. */
export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Array<{ Key?: string; Value?: string }>;
}

/** Body for {@link MediaPipelinesClient.tagResource}. */
export interface TagResourceRequest extends JsonObject {
  ResourceARN: string;
  Tags: Array<{ Key: string; Value: string }>;
}

/** Body for {@link MediaPipelinesClient.untagResource}. */
export interface UntagResourceRequest extends JsonObject {
  ResourceARN: string;
  TagKeys: string[];
}

/** Body for {@link MediaPipelinesClient.updateMediaInsightsPipelineStatus}. */
export interface UpdateMediaInsightsPipelineStatusRequest extends JsonObject {
  UpdateStatus: "Pause" | "Resume";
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

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/sdk-media-capture-pipelines",
    operationId: "CreateMediaCapturePipeline",
  },
  {
    method: "GET",
    path: "/sdk-media-capture-pipelines",
    operationId: "ListMediaCapturePipelines",
  },
  {
    method: "POST",
    path: "/sdk-media-concatenation-pipelines",
    operationId: "CreateMediaConcatenationPipeline",
  },
  {
    method: "POST",
    path: "/media-insights-pipelines",
    operationId: "CreateMediaInsightsPipeline",
  },
  {
    method: "POST",
    path: "/media-insights-pipeline-configurations",
    operationId: "CreateMediaInsightsPipelineConfiguration",
  },
  {
    method: "GET",
    path: "/media-insights-pipeline-configurations",
    operationId: "ListMediaInsightsPipelineConfigurations",
  },
  {
    method: "POST",
    path: "/sdk-media-live-connector-pipelines",
    operationId: "CreateMediaLiveConnectorPipeline",
  },
  {
    method: "DELETE",
    path: "/sdk-media-capture-pipelines/{mediaPipelineId}",
    operationId: "DeleteMediaCapturePipeline",
  },
  {
    method: "GET",
    path: "/sdk-media-capture-pipelines/{mediaPipelineId}",
    operationId: "GetMediaCapturePipeline",
  },
  {
    method: "DELETE",
    path: "/media-insights-pipeline-configurations/{identifier}",
    operationId: "DeleteMediaInsightsPipelineConfiguration",
  },
  {
    method: "GET",
    path: "/media-insights-pipeline-configurations/{identifier}",
    operationId: "GetMediaInsightsPipelineConfiguration",
  },
  {
    method: "PUT",
    path: "/media-insights-pipeline-configurations/{identifier}",
    operationId: "UpdateMediaInsightsPipelineConfiguration",
  },
  {
    method: "DELETE",
    path: "/sdk-media-pipelines/{mediaPipelineId}",
    operationId: "DeleteMediaPipeline",
  },
  {
    method: "GET",
    path: "/sdk-media-pipelines/{mediaPipelineId}",
    operationId: "GetMediaPipeline",
  },
  { method: "GET", path: "/sdk-media-pipelines", operationId: "ListMediaPipelines" },
  { method: "GET", path: "/tags#arn", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags#operation=tag-resource", operationId: "TagResource" },
  { method: "POST", path: "/tags#operation=untag-resource", operationId: "UntagResource" },
  {
    method: "PUT",
    path: "/media-insights-pipeline-status/{identifier}",
    operationId: "UpdateMediaInsightsPipelineStatus",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Amazon Chime SDK Media Pipelines API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MediaPipelinesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaPipelinesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://media-pipelines-chime.${region}.amazonaws.com`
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

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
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
        headers.set("X-Amz-Target", operationId);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaPipelinesApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaPipelinesApiError) {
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

  private page(path: string, params: PaginationOptions): string {
    return appendQuery(path, {
      "next-token": params["next-token"],
      "max-results": params["max-results"],
      MaxResults: params.MaxResults,
      NextToken: params.NextToken,
    });
  }

  /** Creates a media capture pipeline. */
  createMediaCapturePipeline(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateMediaCapturePipeline",
      "POST",
      "/sdk-media-capture-pipelines",
      body,
      options
    );
  }

  /** Returns a list of media capture pipelines. */
  listMediaCapturePipelines(
    params: PaginationOptions = {},
    options?: RequestOptions
  ): Promise<ListMediaCapturePipelinesResponse> {
    return this.request<ListMediaCapturePipelinesResponse>(
      "ListMediaCapturePipelines",
      "GET",
      this.page("/sdk-media-capture-pipelines", params),
      undefined,
      options
    );
  }

  /** Creates a media concatenation pipeline. */
  createMediaConcatenationPipeline(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateMediaConcatenationPipeline",
      "POST",
      "/sdk-media-concatenation-pipelines",
      body,
      options
    );
  }

  /** Creates a media insights pipeline. */
  createMediaInsightsPipeline(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateMediaInsightsPipeline",
      "POST",
      "/media-insights-pipelines",
      body,
      options
    );
  }

  /** Creates the static configuration for a media insights pipeline. */
  createMediaInsightsPipelineConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateMediaInsightsPipelineConfiguration",
      "POST",
      "/media-insights-pipeline-configurations",
      body,
      options
    );
  }

  /** Lists the available media insights pipeline configurations. */
  listMediaInsightsPipelineConfigurations(
    params: PaginationOptions = {},
    options?: RequestOptions
  ): Promise<ListMediaInsightsPipelineConfigurationsResponse> {
    return this.request<ListMediaInsightsPipelineConfigurationsResponse>(
      "ListMediaInsightsPipelineConfigurations",
      "GET",
      this.page("/media-insights-pipeline-configurations", params),
      undefined,
      options
    );
  }

  /** Creates a media live connector pipeline. */
  createMediaLiveConnectorPipeline(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateMediaLiveConnectorPipeline",
      "POST",
      "/sdk-media-live-connector-pipelines",
      body,
      options
    );
  }

  /** Deletes a media capture pipeline. */
  deleteMediaCapturePipeline(mediaPipelineId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DeleteMediaCapturePipeline",
      "DELETE",
      `/sdk-media-capture-pipelines/${encodePathSegment(mediaPipelineId)}`,
      undefined,
      options
    );
  }

  /** Gets an existing media capture pipeline. */
  getMediaCapturePipeline(mediaPipelineId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetMediaCapturePipeline",
      "GET",
      `/sdk-media-capture-pipelines/${encodePathSegment(mediaPipelineId)}`,
      undefined,
      options
    );
  }

  /** Deletes the specified media insights pipeline configuration. */
  deleteMediaInsightsPipelineConfiguration(
    identifier: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DeleteMediaInsightsPipelineConfiguration",
      "DELETE",
      `/media-insights-pipeline-configurations/${encodePathSegment(identifier)}`,
      undefined,
      options
    );
  }

  /** Gets the configuration settings for a media insights pipeline. */
  getMediaInsightsPipelineConfiguration(
    identifier: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetMediaInsightsPipelineConfiguration",
      "GET",
      `/media-insights-pipeline-configurations/${encodePathSegment(identifier)}`,
      undefined,
      options
    );
  }

  /** Updates a media insights pipeline's configuration settings. */
  updateMediaInsightsPipelineConfiguration(
    identifier: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateMediaInsightsPipelineConfiguration",
      "PUT",
      `/media-insights-pipeline-configurations/${encodePathSegment(identifier)}`,
      body,
      options
    );
  }

  /** Deletes a media pipeline. */
  deleteMediaPipeline(mediaPipelineId: string, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DeleteMediaPipeline",
      "DELETE",
      `/sdk-media-pipelines/${encodePathSegment(mediaPipelineId)}`,
      undefined,
      options
    );
  }

  /** Gets an existing media pipeline. */
  getMediaPipeline(mediaPipelineId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetMediaPipeline",
      "GET",
      `/sdk-media-pipelines/${encodePathSegment(mediaPipelineId)}`,
      undefined,
      options
    );
  }

  /** Returns a list of media pipelines. */
  listMediaPipelines(
    params: PaginationOptions = {},
    options?: RequestOptions
  ): Promise<ListMediaPipelinesResponse> {
    return this.request<ListMediaPipelinesResponse>(
      "ListMediaPipelines",
      "GET",
      this.page("/sdk-media-pipelines", params),
      undefined,
      options
    );
  }

  /** Lists the tags available for a media pipeline. */
  listTagsForResource(arn: string, options?: RequestOptions): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      appendQuery(pathOnly("/tags#arn"), { arn }),
      undefined,
      options
    );
  }

  /** Tags a media pipeline resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "TagResource",
      "POST",
      appendQuery(pathOnly("/tags#operation=tag-resource"), { operation: "tag-resource" }),
      body,
      options
    );
  }

  /** Removes tags from a media pipeline resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UntagResource",
      "POST",
      appendQuery(pathOnly("/tags#operation=untag-resource"), { operation: "untag-resource" }),
      body,
      options
    );
  }

  /** Updates the status of a media insights pipeline. */
  updateMediaInsightsPipelineStatus(
    identifier: string,
    body: UpdateMediaInsightsPipelineStatusRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "UpdateMediaInsightsPipelineStatus",
      "PUT",
      `/media-insights-pipeline-status/${encodePathSegment(identifier)}`,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaPipelinesClientConfig = {}): MediaPipelinesClient {
  return new MediaPipelinesClient(config);
}
