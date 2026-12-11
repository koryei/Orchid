/**
 * Zero-dependency TypeScript SDK for the Amazon Kinesis Video Streams control
 * plane API (2017-09-30).
 *
 * Every operation is one row in the compact route table from `./routes`. The
 * typed methods are declared on the merged `KinesisVideoClient` interface and
 * installed at runtime from that table, so each route string ships once.
 */
import { ROUTES } from "./routes";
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

/** Request/response pair for every generated SDK method. */
interface Operations {
  createSignalingChannel: [CreateSignalingChannelRequest, CreateSignalingChannelResponse];
  createStream: [CreateStreamRequest, CreateStreamResponse];
  deleteEdgeConfiguration: [StreamTargetRequest, EmptyResponse];
  deleteSignalingChannel: [DeleteSignalingChannelRequest, EmptyResponse];
  deleteStream: [DeleteStreamRequest, EmptyResponse];
  describeEdgeConfiguration: [StreamTargetRequest, DescribeEdgeConfigurationResponse];
  describeImageGenerationConfiguration: [
    StreamTargetRequest,
    DescribeImageGenerationConfigurationResponse,
  ];
  describeMappedResourceConfiguration: [
    MappedResourceConfigurationRequest,
    DescribeMappedResourceConfigurationResponse,
  ];
  describeMediaStorageConfiguration: [
    ChannelTargetRequest,
    DescribeMediaStorageConfigurationResponse,
  ];
  describeNotificationConfiguration: [
    StreamTargetRequest,
    DescribeNotificationConfigurationResponse,
  ];
  describeSignalingChannel: [ChannelTargetRequest, DescribeSignalingChannelResponse];
  describeStream: [StreamTargetRequest, DescribeStreamResponse];
  getDataEndpoint: [GetDataEndpointRequest, GetDataEndpointResponse];
  getSignalingChannelEndpoint: [
    GetSignalingChannelEndpointRequest,
    GetSignalingChannelEndpointResponse,
  ];
  listEdgeAgentConfigurations: [
    ListEdgeAgentConfigurationsRequest,
    ListEdgeAgentConfigurationsResponse,
  ];
  listSignalingChannels: [ListSignalingChannelsRequest, ListSignalingChannelsResponse];
  listStreams: [ListStreamsRequest, ListStreamsResponse];
  listTagsForResource: [ListTagsForResourceRequest, ListTagsResponse];
  listTagsForStream: [ListTagsForStreamRequest, ListTagsResponse];
  startEdgeConfigurationUpdate: [
    StartEdgeConfigurationUpdateRequest,
    StartEdgeConfigurationUpdateResponse,
  ];
  tagResource: [TagResourceRequest, EmptyResponse];
  tagStream: [TagStreamRequest, EmptyResponse];
  untagResource: [UntagResourceRequest, EmptyResponse];
  untagStream: [UntagStreamRequest, EmptyResponse];
  updateDataRetention: [UpdateDataRetentionRequest, EmptyResponse];
  updateImageGenerationConfiguration: [UpdateImageGenerationConfigurationRequest, EmptyResponse];
  updateMediaStorageConfiguration: [UpdateMediaStorageConfigurationRequest, EmptyResponse];
  updateNotificationConfiguration: [UpdateNotificationConfigurationRequest, EmptyResponse];
  updateSignalingChannel: [UpdateSignalingChannelRequest, EmptyResponse];
  updateStream: [UpdateStreamRequest, EmptyResponse];
}

/** Typed signatures installed at runtime from {@link ROUTES}. */
export type EndpointMethods = {
  [K in keyof Operations]: (
    input: Operations[K][0],
    options?: RequestOptions
  ) => Promise<Operations[K][1]>;
};

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const path = row.split("|")[0] ?? "";
  const bare = path.slice(1);
  return {
    method: "POST",
    path,
    operationId: bare.charAt(0).toUpperCase() + bare.slice(1),
  };
});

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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const SENSITIVE_HEADER = /authorization|token|key|secret|credential|signature/i;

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
 * place; every endpoint method is a generated thin wrapper around it.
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

  /** Sends one request with retry, timeout and secret redaction. */
  async request<T>(
    operationId: string,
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
          method: "POST",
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
}

/** Adds every generated endpoint method to the client interface. */
export interface KinesisVideoClient extends EndpointMethods {}

function isQueryValue(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function installRoute(row: string): void {
  const parts = row.split("|");
  const path = parts[0] ?? "";
  const bodyKeys = parts[1] ? parts[1].split(",") : [];
  const queryKeys = parts[2] ? parts[2].split(",") : [];
  const bare = path.slice(1);
  const operationId = bare.charAt(0).toUpperCase() + bare.slice(1);
  const name = bare.charAt(0).toLowerCase() + bare.slice(1);

  const impl = function (
    this: KinesisVideoClient,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<unknown> {
    const body: JsonObject = {};
    for (const key of bodyKeys) {
      const value = input[key];
      if (value !== undefined) {
        body[key] = value;
      }
    }
    let pathname = path;
    if (queryKeys.length > 0) {
      const query: Record<string, string | number | boolean | undefined> = {};
      for (const key of queryKeys) {
        const value = input[key];
        if (isQueryValue(value)) {
          query[key] = value;
        }
      }
      pathname = appendQuery(path, query);
    }
    return this.request(operationId, pathname, body, options);
  };

  (KinesisVideoClient.prototype as unknown as Record<string, unknown>)[name] = impl;
}

for (const row of ROUTES) {
  installRoute(row);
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

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;
