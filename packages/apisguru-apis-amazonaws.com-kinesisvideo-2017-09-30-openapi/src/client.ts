/**
 * Zero-dependency TypeScript SDK for the Amazon Kinesis Video Streams control
 * plane API (2017-09-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-kinesisvideo-2017-09-30-openapi.json`.
 */
import { appendQuery, expandPath, resolveSameOrigin } from "./url";
import {
  SecurityError,
  assertSafeBaseUrl,
  assertSafeHeader,
  redactSecrets,
  safeStringify,
  sanitizeHeaders,
} from "./guard";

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

/** Configuration for {@link KinesisVideoClient}. */
export interface KinesisVideoClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KinesisVideoApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KinesisVideoApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kinesisvideo.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const SENSITIVE_HEADER = /authorization|token|key|secret|credential|signature/i;

/** A key/value pair attached to a signaling channel or stream. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Signaling channel type. */
export type ChannelType = "SINGLE_MASTER" | "FULL_MESH";
/** Signaling channel protocol returned by GetSignalingChannelEndpoint. */
export type ChannelProtocol = "WSS" | "HTTPS" | "WEBRTC";
/** Role requested for a SINGLE_MASTER signaling channel endpoint. */
export type ChannelRole = "MASTER" | "VIEWER";
/** Enable/disable switch shared by media and image configurations. */
export type ConfigurationStatus = "ENABLED" | "DISABLED";
/** API name for which GetDataEndpoint returns a service endpoint. */
export type APIName =
  | "PUT_MEDIA"
  | "GET_MEDIA"
  | "LIST_FRAGMENTS"
  | "GET_MEDIA_FOR_FRAGMENT_LIST"
  | "GET_HLS_STREAMING_SESSION_URL"
  | "GET_DASH_STREAMING_SESSION_URL"
  | "GET_CLIP"
  | "GET_IMAGES";
/** Direction of a data retention change. */
export type UpdateDataRetentionOperation = "INCREASE_DATA_RETENTION" | "DECREASE_DATA_RETENTION";
/** Status of a resource as reported by the service. */
export type ResourceStatus = "CREATING" | "ACTIVE" | "UPDATING" | "DELETING";

/** Configuration for the SINGLE_MASTER channel type. */
export interface SingleMasterConfiguration {
  MessageTtlSeconds?: number;
}

/** Condition used to filter channels by name prefix. */
export interface ChannelNameCondition {
  ComparisonOperator?: "BEGINS_WITH";
  ComparisonValue?: string;
}

/** Condition used to filter streams by name prefix. */
export interface StreamNameCondition {
  ComparisonOperator?: "BEGINS_WITH";
  ComparisonValue?: string;
}

/** Media storage configuration for a signaling channel. */
export interface MediaStorageConfiguration {
  StreamARN?: string;
  Status: ConfigurationStatus;
}

/** Image generation configuration for a stream. */
export interface ImageGenerationConfiguration {
  Status: ConfigurationStatus;
  ImageSelectorType: "SERVER_TIMESTAMP" | "PRODUCER_TIMESTAMP";
  DestinationConfig: { Uri: string; DestinationRegion: string };
  SamplingInterval: number;
  Format: "JPEG" | "PNG";
  FormatConfig?: Record<string, string>;
  WidthPixels?: number;
  HeightPixels?: number;
}

/** Notification configuration for a stream. */
export interface NotificationConfiguration {
  Status: ConfigurationStatus;
  DestinationConfig: { Uri: string };
}

/** Endpoint configuration for the SINGLE_MASTER channel type. */
export interface SingleMasterChannelEndpointConfiguration {
  Protocols?: ChannelProtocol[];
  Role?: ChannelRole;
}

/** Edge agent configuration synced with the IoT Greengrass component. */
export interface EdgeConfig {
  HubDeviceArn: string;
  RecorderConfig: JsonObject;
  UploaderConfig?: JsonObject;
  DeletionConfig?: JsonObject;
}

/** Metadata describing a signaling channel. */
export interface ChannelInfo {
  ChannelName?: string;
  ChannelARN?: string;
  ChannelType?: ChannelType;
  ChannelStatus?: ResourceStatus;
  CreationTime?: string;
  SingleMasterConfiguration?: SingleMasterConfiguration;
  Version?: string;
}

/** Metadata describing a Kinesis video stream. */
export interface StreamInfo {
  DeviceName?: string;
  StreamName?: string;
  StreamARN?: string;
  MediaType?: string;
  KmsKeyId?: string;
  Version?: string;
  Status?: ResourceStatus;
  CreationTime?: string;
  DataRetentionInHours?: number;
}

/** One endpoint returned by GetSignalingChannelEndpoint. */
export interface ResourceEndpointListItem {
  Protocol?: ChannelProtocol;
  ResourceEndpoint?: string;
}

/** One mapped resource for a stream. */
export interface MappedResourceConfigurationListItem {
  Type?: string;
  ARN?: string;
}

export interface CreateSignalingChannelRequest {
  ChannelName: string;
  ChannelType?: ChannelType;
  SingleMasterConfiguration?: SingleMasterConfiguration;
  Tags?: Tag[];
}

export interface CreateStreamRequest {
  StreamName: string;
  DeviceName?: string;
  MediaType?: string;
  KmsKeyId?: string;
  DataRetentionInHours?: number;
  Tags?: Record<string, string>;
}

export interface StreamTargetRequest {
  StreamName?: string;
  StreamARN?: string;
}

export interface DeleteSignalingChannelRequest {
  ChannelARN: string;
  CurrentVersion?: string;
}

export interface DeleteStreamRequest {
  StreamARN: string;
  CurrentVersion?: string;
}

export interface MappedResourceConfigurationRequest extends StreamTargetRequest {
  MaxResults?: number;
  NextToken?: string;
}

export interface ChannelTargetRequest {
  ChannelName?: string;
  ChannelARN?: string;
}

export interface GetDataEndpointRequest extends StreamTargetRequest {
  APIName: APIName;
}

export interface GetSignalingChannelEndpointRequest {
  ChannelARN: string;
  SingleMasterChannelEndpointConfiguration?: SingleMasterChannelEndpointConfiguration;
}

export interface ListEdgeAgentConfigurationsRequest {
  HubDeviceArn: string;
  MaxResults?: number;
  NextToken?: string;
}

export interface ListSignalingChannelsRequest {
  MaxResults?: number;
  NextToken?: string;
  ChannelNameCondition?: ChannelNameCondition;
}

export interface ListStreamsRequest {
  MaxResults?: number;
  NextToken?: string;
  StreamNameCondition?: StreamNameCondition;
}

export interface ListTagsForResourceRequest {
  ResourceARN: string;
  NextToken?: string;
}

export interface ListTagsForStreamRequest {
  NextToken?: string;
  StreamARN?: string;
  StreamName?: string;
}

export interface StartEdgeConfigurationUpdateRequest extends StreamTargetRequest {
  EdgeConfig: EdgeConfig;
}

export interface TagResourceRequest {
  ResourceARN: string;
  Tags: Tag[];
}

export interface TagStreamRequest extends StreamTargetRequest {
  Tags: Record<string, string>;
}

export interface UntagResourceRequest {
  ResourceARN: string;
  TagKeyList: string[];
}

export interface UntagStreamRequest extends StreamTargetRequest {
  TagKeyList: string[];
}

export interface UpdateDataRetentionRequest extends StreamTargetRequest {
  CurrentVersion: string;
  Operation: UpdateDataRetentionOperation;
  DataRetentionChangeInHours: number;
}

export interface UpdateImageGenerationConfigurationRequest extends StreamTargetRequest {
  ImageGenerationConfiguration?: ImageGenerationConfiguration;
}

export interface UpdateMediaStorageConfigurationRequest {
  ChannelARN: string;
  MediaStorageConfiguration: MediaStorageConfiguration;
}

export interface UpdateNotificationConfigurationRequest extends StreamTargetRequest {
  NotificationConfiguration?: NotificationConfiguration;
}

export interface UpdateSignalingChannelRequest {
  ChannelARN: string;
  CurrentVersion: string;
  SingleMasterConfiguration?: SingleMasterConfiguration;
}

export interface UpdateStreamRequest extends StreamTargetRequest {
  CurrentVersion: string;
  DeviceName?: string;
  MediaType?: string;
}

export interface CreateSignalingChannelResponse extends JsonObject {
  ChannelARN?: string;
}

export interface CreateStreamResponse extends JsonObject {
  StreamARN?: string;
}

export interface DescribeSignalingChannelResponse extends JsonObject {
  ChannelInfo?: ChannelInfo;
}

export interface DescribeStreamResponse extends JsonObject {
  StreamInfo?: StreamInfo;
}

export interface DescribeMediaStorageConfigurationResponse extends JsonObject {
  MediaStorageConfiguration?: MediaStorageConfiguration;
}

export interface DescribeMappedResourceConfigurationResponse extends JsonObject {
  MappedResourceConfigurationList?: MappedResourceConfigurationListItem[];
  NextToken?: string;
}

export interface DescribeEdgeConfigurationResponse extends JsonObject {
  StreamName?: string;
  StreamARN?: string;
  SyncStatus?: string;
}

export interface DescribeImageGenerationConfigurationResponse extends JsonObject {
  ImageGenerationConfiguration?: ImageGenerationConfiguration;
}

export interface DescribeNotificationConfigurationResponse extends JsonObject {
  NotificationConfiguration?: NotificationConfiguration;
}

export interface GetDataEndpointResponse extends JsonObject {
  DataEndpoint?: string;
}

export interface GetSignalingChannelEndpointResponse extends JsonObject {
  ResourceEndpointList?: ResourceEndpointListItem[];
}

export interface ListEdgeAgentConfigurationsResponse extends JsonObject {
  EdgeConfigs?: JsonObject[];
  NextToken?: string;
}

export interface ListSignalingChannelsResponse extends JsonObject {
  ChannelInfoList?: ChannelInfo[];
  NextToken?: string;
}

export interface ListStreamsResponse extends JsonObject {
  StreamInfoList?: StreamInfo[];
  NextToken?: string;
}

export interface ListTagsResponse extends JsonObject {
  NextToken?: string;
  Tags?: Record<string, string>;
}

export interface StartEdgeConfigurationUpdateResponse extends JsonObject {
  StreamName?: string;
  StreamARN?: string;
  SyncStatus?: string;
}

export interface EmptyResponse extends JsonObject {}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/createSignalingChannel", operationId: "CreateSignalingChannel" },
  { method: "POST", path: "/createStream", operationId: "CreateStream" },
  { method: "POST", path: "/deleteEdgeConfiguration", operationId: "DeleteEdgeConfiguration" },
  { method: "POST", path: "/deleteSignalingChannel", operationId: "DeleteSignalingChannel" },
  { method: "POST", path: "/deleteStream", operationId: "DeleteStream" },
  { method: "POST", path: "/describeEdgeConfiguration", operationId: "DescribeEdgeConfiguration" },
  {
    method: "POST",
    path: "/describeImageGenerationConfiguration",
    operationId: "DescribeImageGenerationConfiguration",
  },
  {
    method: "POST",
    path: "/describeMappedResourceConfiguration",
    operationId: "DescribeMappedResourceConfiguration",
  },
  {
    method: "POST",
    path: "/describeMediaStorageConfiguration",
    operationId: "DescribeMediaStorageConfiguration",
  },
  {
    method: "POST",
    path: "/describeNotificationConfiguration",
    operationId: "DescribeNotificationConfiguration",
  },
  { method: "POST", path: "/describeSignalingChannel", operationId: "DescribeSignalingChannel" },
  { method: "POST", path: "/describeStream", operationId: "DescribeStream" },
  { method: "POST", path: "/getDataEndpoint", operationId: "GetDataEndpoint" },
  {
    method: "POST",
    path: "/getSignalingChannelEndpoint",
    operationId: "GetSignalingChannelEndpoint",
  },
  {
    method: "POST",
    path: "/listEdgeAgentConfigurations",
    operationId: "ListEdgeAgentConfigurations",
  },
  { method: "POST", path: "/listSignalingChannels", operationId: "ListSignalingChannels" },
  { method: "POST", path: "/listStreams", operationId: "ListStreams" },
  { method: "POST", path: "/ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/listTagsForStream", operationId: "ListTagsForStream" },
  {
    method: "POST",
    path: "/startEdgeConfigurationUpdate",
    operationId: "StartEdgeConfigurationUpdate",
  },
  { method: "POST", path: "/TagResource", operationId: "TagResource" },
  { method: "POST", path: "/tagStream", operationId: "TagStream" },
  { method: "POST", path: "/UntagResource", operationId: "UntagResource" },
  { method: "POST", path: "/untagStream", operationId: "UntagStream" },
  { method: "POST", path: "/updateDataRetention", operationId: "UpdateDataRetention" },
  {
    method: "POST",
    path: "/updateImageGenerationConfiguration",
    operationId: "UpdateImageGenerationConfiguration",
  },
  {
    method: "POST",
    path: "/updateMediaStorageConfiguration",
    operationId: "UpdateMediaStorageConfiguration",
  },
  {
    method: "POST",
    path: "/updateNotificationConfiguration",
    operationId: "UpdateNotificationConfiguration",
  },
  { method: "POST", path: "/updateSignalingChannel", operationId: "UpdateSignalingChannel" },
  { method: "POST", path: "/updateStream", operationId: "UpdateStream" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Copies the defined keys of `source` into a fresh JSON request body. */
function pick<T extends object>(source: T, keys: readonly (keyof T & string)[]): JsonObject {
  const out: JsonObject = {};
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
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

/** Collects the header values that must never appear in a log or error. */
function secretValues(headers: Record<string, string>): string[] {
  const secrets: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    if (SENSITIVE_HEADER.test(name) && value.length >= 4) {
      secrets.push(value);
    }
  }
  return secrets;
}

/**
 * Client for the Amazon Kinesis Video Streams control plane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class KinesisVideoClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KinesisVideoClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const rawBase = (config.baseUrl ?? `https://kinesisvideo.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.baseUrl = assertSafeBaseUrl(rawBase).origin;
    this.defaultHeaders = sanitizeHeaders({ Accept: "application/json", ...config.headers });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Header values known to be sensitive for this client. */
  private secrets(extra?: Record<string, string>): string[] {
    return [...secretValues(this.defaultHeaders), ...secretValues(extra ?? {})];
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : safeStringify(body);
    const extraHeaders = options?.headers ?? {};
    for (const [key, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(key, value);
    }
    const secrets = this.secrets(extraHeaders);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new KinesisVideoApiError(
          redactSecrets(`HTTP ${response.status} for ${operationId}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KinesisVideoApiError || error instanceof SecurityError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecrets(message, secrets));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Serialises the whitelisted keys of `input` and sends one POST request.
   *
   * Centralising this keeps every endpoint method a one-line descriptor and
   * guarantees the same validation, redaction and retry behaviour everywhere.
   */
  private post<T>(
    operationId: string,
    path: string,
    input: object,
    keys: readonly string[],
    options?: RequestOptions
  ): Promise<T> {
    const record = input as Record<string, unknown>;
    const body: JsonObject = {};
    for (const key of keys) {
      const value = record[key];
      if (value !== undefined) {
        body[key] = value;
      }
    }
    return this.request<T>(operationId, "POST", path, body, options);
  }

  /** Creates a signaling channel. */
  createSignalingChannel(
    input: CreateSignalingChannelRequest,
    options?: RequestOptions
  ): Promise<CreateSignalingChannelResponse> {
    return this.post(
      "CreateSignalingChannel",
      "/createSignalingChannel",
      input,
      ["ChannelName", "ChannelType", "SingleMasterConfiguration", "Tags"],
      options
    );
  }

  /** Creates a new Kinesis video stream. */
  createStream(
    input: CreateStreamRequest,
    options?: RequestOptions
  ): Promise<CreateStreamResponse> {
    return this.post(
      "CreateStream",
      "/createStream",
      input,
      ["StreamName", "DeviceName", "MediaType", "KmsKeyId", "DataRetentionInHours", "Tags"],
      options
    );
  }

  /** Deletes a stream's edge configuration and the corresponding edge media. */
  deleteEdgeConfiguration(
    input: StreamTargetRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "DeleteEdgeConfiguration",
      "/deleteEdgeConfiguration",
      input,
      ["StreamName", "StreamARN"],
      options
    );
  }

  /** Deletes a signaling channel. */
  deleteSignalingChannel(
    input: DeleteSignalingChannelRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "DeleteSignalingChannel",
      "/deleteSignalingChannel",
      input,
      ["ChannelARN", "CurrentVersion"],
      options
    );
  }

  /** Deletes a Kinesis video stream and the data contained in it. */
  deleteStream(input: DeleteStreamRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.post(
      "DeleteStream",
      "/deleteStream",
      input,
      ["StreamARN", "CurrentVersion"],
      options
    );
  }

  /** Describes a stream's edge configuration and the health of its edge agent. */
  describeEdgeConfiguration(
    input: StreamTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeEdgeConfigurationResponse> {
    return this.post(
      "DescribeEdgeConfiguration",
      "/describeEdgeConfiguration",
      input,
      ["StreamName", "StreamARN"],
      options
    );
  }

  /** Gets the image generation configuration for a stream. */
  describeImageGenerationConfiguration(
    input: StreamTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeImageGenerationConfigurationResponse> {
    return this.post(
      "DescribeImageGenerationConfiguration",
      "/describeImageGenerationConfiguration",
      input,
      ["StreamName", "StreamARN"],
      options
    );
  }

  /** Returns the mapped resource configuration for a stream. */
  describeMappedResourceConfiguration(
    input: MappedResourceConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeMappedResourceConfigurationResponse> {
    const path = appendQuery("/describeMappedResourceConfiguration", {
      MaxResults: input.MaxResults,
      NextToken: input.NextToken,
    });
    return this.post(
      "DescribeMappedResourceConfiguration",
      path,
      input,
      ["StreamName", "StreamARN", "MaxResults", "NextToken"],
      options
    );
  }

  /** Returns the media storage configuration for a channel. */
  describeMediaStorageConfiguration(
    input: ChannelTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeMediaStorageConfigurationResponse> {
    return this.post(
      "DescribeMediaStorageConfiguration",
      "/describeMediaStorageConfiguration",
      input,
      ["ChannelName", "ChannelARN"],
      options
    );
  }

  /** Gets the notification configuration for a stream. */
  describeNotificationConfiguration(
    input: StreamTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeNotificationConfigurationResponse> {
    return this.post(
      "DescribeNotificationConfiguration",
      "/describeNotificationConfiguration",
      input,
      ["StreamName", "StreamARN"],
      options
    );
  }

  /** Returns the most current information about a signaling channel. */
  describeSignalingChannel(
    input: ChannelTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeSignalingChannelResponse> {
    return this.post(
      "DescribeSignalingChannel",
      "/describeSignalingChannel",
      input,
      ["ChannelName", "ChannelARN"],
      options
    );
  }

  /** Returns the most current information about a stream. */
  describeStream(
    input: StreamTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeStreamResponse> {
    return this.post(
      "DescribeStream",
      "/describeStream",
      input,
      ["StreamName", "StreamARN"],
      options
    );
  }

  /** Gets a data endpoint for reading from or writing to a stream. */
  getDataEndpoint(
    input: GetDataEndpointRequest,
    options?: RequestOptions
  ): Promise<GetDataEndpointResponse> {
    return this.post(
      "GetDataEndpoint",
      "/getDataEndpoint",
      input,
      ["StreamName", "StreamARN", "APIName"],
      options
    );
  }

  /** Provides an endpoint for a signaling channel to send and receive messages. */
  getSignalingChannelEndpoint(
    input: GetSignalingChannelEndpointRequest,
    options?: RequestOptions
  ): Promise<GetSignalingChannelEndpointResponse> {
    return this.post(
      "GetSignalingChannelEndpoint",
      "/getSignalingChannelEndpoint",
      input,
      ["ChannelARN", "SingleMasterChannelEndpointConfiguration"],
      options
    );
  }

  /** Returns edge configurations associated with the specified edge agent. */
  listEdgeAgentConfigurations(
    input: ListEdgeAgentConfigurationsRequest,
    options?: RequestOptions
  ): Promise<ListEdgeAgentConfigurationsResponse> {
    const path = appendQuery("/listEdgeAgentConfigurations", {
      MaxResults: input.MaxResults,
      NextToken: input.NextToken,
    });
    return this.post(
      "ListEdgeAgentConfigurations",
      path,
      input,
      ["HubDeviceArn", "MaxResults", "NextToken"],
      options
    );
  }

  /** Returns an array of ChannelInfo objects. */
  listSignalingChannels(
    input: ListSignalingChannelsRequest,
    options?: RequestOptions
  ): Promise<ListSignalingChannelsResponse> {
    const path = appendQuery("/listSignalingChannels", {
      MaxResults: input.MaxResults,
      NextToken: input.NextToken,
    });
    return this.post(
      "ListSignalingChannels",
      path,
      input,
      ["MaxResults", "NextToken", "ChannelNameCondition"],
      options
    );
  }

  /** Returns an array of StreamInfo objects. */
  listStreams(input: ListStreamsRequest, options?: RequestOptions): Promise<ListStreamsResponse> {
    const path = appendQuery("/listStreams", {
      MaxResults: input.MaxResults,
      NextToken: input.NextToken,
    });
    return this.post(
      "ListStreams",
      path,
      input,
      ["MaxResults", "NextToken", "StreamNameCondition"],
      options
    );
  }

  /** Returns the tags associated with a signaling channel. */
  listTagsForResource(
    input: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsResponse> {
    return this.post(
      "ListTagsForResource",
      "/ListTagsForResource",
      input,
      ["ResourceARN", "NextToken"],
      options
    );
  }

  /** Returns the tags associated with a stream. */
  listTagsForStream(
    input: ListTagsForStreamRequest,
    options?: RequestOptions
  ): Promise<ListTagsResponse> {
    return this.post(
      "ListTagsForStream",
      "/listTagsForStream",
      input,
      ["NextToken", "StreamARN", "StreamName"],
      options
    );
  }

  /** Updates a stream's edge configuration. */
  startEdgeConfigurationUpdate(
    input: StartEdgeConfigurationUpdateRequest,
    options?: RequestOptions
  ): Promise<StartEdgeConfigurationUpdateResponse> {
    return this.post(
      "StartEdgeConfigurationUpdate",
      "/startEdgeConfigurationUpdate",
      input,
      ["StreamName", "StreamARN", "EdgeConfig"],
      options
    );
  }

  /** Adds one or more tags to a signaling channel. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.post("TagResource", "/TagResource", input, ["ResourceARN", "Tags"], options);
  }

  /** Adds one or more tags to a stream. */
  tagStream(input: TagStreamRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.post(
      "TagStream",
      "/tagStream",
      input,
      ["StreamARN", "StreamName", "Tags"],
      options
    );
  }

  /** Removes one or more tags from a signaling channel. */
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.post(
      "UntagResource",
      "/UntagResource",
      input,
      ["ResourceARN", "TagKeyList"],
      options
    );
  }

  /** Removes one or more tags from a stream. */
  untagStream(input: UntagStreamRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.post(
      "UntagStream",
      "/untagStream",
      input,
      ["StreamARN", "StreamName", "TagKeyList"],
      options
    );
  }

  /** Increases or decreases a stream's data retention period. */
  updateDataRetention(
    input: UpdateDataRetentionRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "UpdateDataRetention",
      "/updateDataRetention",
      input,
      ["StreamName", "StreamARN", "CurrentVersion", "Operation", "DataRetentionChangeInHours"],
      options
    );
  }

  /** Updates the image generation configuration of a stream. */
  updateImageGenerationConfiguration(
    input: UpdateImageGenerationConfigurationRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "UpdateImageGenerationConfiguration",
      "/updateImageGenerationConfiguration",
      input,
      ["StreamName", "StreamARN", "ImageGenerationConfiguration"],
      options
    );
  }

  /** Associates a signaling channel with a stream to store media. */
  updateMediaStorageConfiguration(
    input: UpdateMediaStorageConfigurationRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "UpdateMediaStorageConfiguration",
      "/updateMediaStorageConfiguration",
      input,
      ["ChannelARN", "MediaStorageConfiguration"],
      options
    );
  }

  /** Updates the notification configuration of a stream. */
  updateNotificationConfiguration(
    input: UpdateNotificationConfigurationRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "UpdateNotificationConfiguration",
      "/updateNotificationConfiguration",
      input,
      ["StreamName", "StreamARN", "NotificationConfiguration"],
      options
    );
  }

  /** Updates an existing signaling channel. */
  updateSignalingChannel(
    input: UpdateSignalingChannelRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.post(
      "UpdateSignalingChannel",
      "/updateSignalingChannel",
      input,
      ["ChannelARN", "CurrentVersion", "SingleMasterConfiguration"],
      options
    );
  }

  /** Updates stream metadata such as device name and media type. */
  updateStream(input: UpdateStreamRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.post(
      "UpdateStream",
      "/updateStream",
      input,
      ["StreamName", "StreamARN", "CurrentVersion", "DeviceName", "MediaType"],
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: KinesisVideoClientConfig = {}): KinesisVideoClient {
  return new KinesisVideoClient(config);
}

export { appendQuery, expandPath, resolveSameOrigin };

export {
  SecurityError,
  assertSafeJson,
  redactSecrets,
  safeStringify,
  sanitizeHeaders,
  singleFlight,
} from "./guard";
