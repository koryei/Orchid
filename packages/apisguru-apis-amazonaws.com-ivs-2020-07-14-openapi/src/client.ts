/**
 * Zero-dependency TypeScript SDK for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link IvsClient}. */
export interface IvsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IvsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IvsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ivs.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A map of tag keys to tag values. */
export type TagMap = Record<string, string>;

/** Channel latency mode. */
export type ChannelLatencyMode = "NORMAL" | "LOW";

/** Channel type, which determines the allowable resolution and bitrate. */
export type ChannelType = "BASIC" | "STANDARD" | "ADVANCED_SD" | "ADVANCED_HD";

/** Optional transcode preset for the channel. */
export type TranscodePreset = "HIGHER_BANDWIDTH_DELIVERY" | "CONSTRAINED_BANDWIDTH_DELIVERY";

/** The stream's health. */
export type StreamHealth = "HEALTHY" | "STARVING" | "UNKNOWN";

/** The stream's state. */
export type StreamState = "LIVE" | "OFFLINE";

/** State of a recording configuration. */
export type RecordingConfigurationState = "CREATING" | "CREATE_FAILED" | "ACTIVE";

/** Indicates which set of renditions are recorded for a stream. */
export type RenditionSelection = "ALL" | "NONE" | "CUSTOM";

/** A rendition recorded for a stream. */
export type Rendition = "FULL_HD" | "HD" | "SD" | "LOWEST_RESOLUTION";

/** Thumbnail recording mode. */
export type RecordingMode = "DISABLED" | "INTERVAL";

/** Desired resolution of recorded thumbnails. */
export type ThumbnailResolution = "FULL_HD" | "HD" | "SD" | "LOWEST_RESOLUTION";

/** Format in which thumbnails are recorded. */
export type ThumbnailStorage = "SEQUENTIAL" | "LATEST";

/** Object specifying a channel. */
export interface Channel {
  arn?: string;
  authorized?: boolean;
  ingestEndpoint?: string;
  insecureIngest?: boolean;
  latencyMode?: ChannelLatencyMode;
  name?: string;
  playbackUrl?: string;
  preset?: TranscodePreset;
  recordingConfigurationArn?: string;
  tags?: TagMap;
  type?: ChannelType;
}

/** Summary information about a channel. */
export interface ChannelSummary {
  arn?: string;
  authorized?: boolean;
  insecureIngest?: boolean;
  latencyMode?: ChannelLatencyMode;
  name?: string;
  preset?: TranscodePreset;
  recordingConfigurationArn?: string;
  tags?: TagMap;
  type?: ChannelType;
}

/** Object specifying a stream key. */
export interface StreamKey {
  arn?: string;
  channelArn?: string;
  tags?: TagMap;
  value?: string;
}

/** Summary information about a stream key. */
export interface StreamKeySummary {
  arn?: string;
  channelArn?: string;
  tags?: TagMap;
}

/** A key pair used to sign and validate a playback authorization token. */
export interface PlaybackKeyPair {
  arn?: string;
  fingerprint?: string;
  name?: string;
  tags?: TagMap;
}

/** Summary information about a playback key pair. */
export interface PlaybackKeyPairSummary {
  arn?: string;
  name?: string;
  tags?: TagMap;
}

/** An S3 destination configuration where recorded videos will be stored. */
export interface S3DestinationConfiguration {
  bucketName: string;
}

/** A complex type that describes a location where recorded videos will be stored. */
export interface DestinationConfiguration {
  s3?: S3DestinationConfiguration;
}

/** Object that describes which renditions should be recorded for a stream. */
export interface RenditionConfiguration {
  renditionSelection?: RenditionSelection;
  renditions?: Rendition[];
}

/** An object representing a configuration of thumbnails for recorded video. */
export interface ThumbnailConfiguration {
  recordingMode?: RecordingMode;
  resolution?: ThumbnailResolution;
  storage?: ThumbnailStorage[];
  targetIntervalSeconds?: number;
}

/** An object representing a configuration to record a channel stream. */
export interface RecordingConfiguration {
  arn: string;
  destinationConfiguration: DestinationConfiguration;
  name?: string;
  recordingReconnectWindowSeconds?: number;
  renditionConfiguration?: RenditionConfiguration;
  state: RecordingConfigurationState;
  tags?: TagMap;
  thumbnailConfiguration?: ThumbnailConfiguration;
}

/** Summary information about a recording configuration. */
export interface RecordingConfigurationSummary {
  arn: string;
  destinationConfiguration: DestinationConfiguration;
  name?: string;
  state: RecordingConfigurationState;
  tags?: TagMap;
}

/** Specifies a live video stream that has been ingested and distributed. */
export interface Stream {
  channelArn?: string;
  health?: StreamHealth;
  playbackUrl?: string;
  startTime?: string;
  state?: StreamState;
  streamId?: string;
  viewerCount?: number;
}

/** Summary information about a stream. */
export interface StreamSummary {
  channelArn?: string;
  health?: StreamHealth;
  startTime?: string;
  state?: StreamState;
  streamId?: string;
  viewerCount?: number;
}

/** Object specifying a stream's audio configuration. */
export interface AudioConfiguration {
  channels?: number;
  codec?: string;
  sampleRate?: number;
  targetBitrate?: number;
}

/** Object specifying a stream's video configuration. */
export interface VideoConfiguration {
  avcLevel?: string;
  avcProfile?: string;
  codec?: string;
  encoder?: string;
  targetBitrate?: number;
  targetFramerate?: number;
  videoHeight?: number;
  videoWidth?: number;
}

/** Object specifying the ingest configuration set up by the broadcaster. */
export interface IngestConfiguration {
  audio?: AudioConfiguration;
  video?: VideoConfiguration;
}

/** Object specifying a stream's events. */
export interface StreamEvent {
  eventTime?: string;
  name?: string;
  type?: string;
}

/** Object capturing the configuration and events of a stream session. */
export interface StreamSession {
  channel?: Channel;
  endTime?: string;
  ingestConfiguration?: IngestConfiguration;
  recordingConfiguration?: RecordingConfiguration;
  startTime?: string;
  streamId?: string;
  truncatedEvents?: StreamEvent[];
}

/** Summary information about a stream session. */
export interface StreamSessionSummary {
  endTime?: string;
  hasErrorEvent?: boolean;
  startTime?: string;
  streamId?: string;
}

/** Error related to a specific channel, specified by its ARN. */
export interface BatchError {
  arn?: string;
  code?: string;
  message?: string;
}

/** Error for one channel-ARN and viewer-ID pair of a batch revocation. */
export interface BatchStartViewerSessionRevocationError {
  channelArn: string;
  code?: string;
  message?: string;
  viewerId: string;
}

/** A viewer session to revoke in a batch call. */
export interface BatchStartViewerSessionRevocationViewerSession {
  channelArn: string;
  viewerId: string;
  viewerSessionVersionsLessThanOrEqualTo?: number;
}

/** Object specifying the stream attribute on which to filter. */
export interface StreamFilters {
  health?: StreamHealth;
}

/** Request body of BatchGetChannel. */
export interface BatchGetChannelRequest extends JsonObject {
  arns: string[];
}

/** Request body of BatchGetStreamKey. */
export interface BatchGetStreamKeyRequest extends JsonObject {
  arns: string[];
}

/** Request body of BatchStartViewerSessionRevocation. */
export interface BatchStartViewerSessionRevocationRequest extends JsonObject {
  viewerSessions: BatchStartViewerSessionRevocationViewerSession[];
}

/** Request body of CreateChannel. */
export interface CreateChannelRequest extends JsonObject {
  authorized?: boolean;
  insecureIngest?: boolean;
  latencyMode?: ChannelLatencyMode;
  name?: string;
  preset?: TranscodePreset;
  recordingConfigurationArn?: string;
  tags?: TagMap;
  type?: ChannelType;
}

/** Request body of CreateRecordingConfiguration. */
export interface CreateRecordingConfigurationRequest extends JsonObject {
  destinationConfiguration: DestinationConfiguration;
  name?: string;
  recordingReconnectWindowSeconds?: number;
  renditionConfiguration?: RenditionConfiguration;
  tags?: TagMap;
  thumbnailConfiguration?: ThumbnailConfiguration;
}

/** Request body of CreateStreamKey. */
export interface CreateStreamKeyRequest extends JsonObject {
  channelArn: string;
  tags?: TagMap;
}

/** Request body of DeleteChannel. */
export interface DeleteChannelRequest extends JsonObject {
  arn: string;
}

/** Request body of DeletePlaybackKeyPair. */
export interface DeletePlaybackKeyPairRequest extends JsonObject {
  arn: string;
}

/** Request body of DeleteRecordingConfiguration. */
export interface DeleteRecordingConfigurationRequest extends JsonObject {
  arn: string;
}

/** Request body of DeleteStreamKey. */
export interface DeleteStreamKeyRequest extends JsonObject {
  arn: string;
}

/** Request body of GetChannel. */
export interface GetChannelRequest extends JsonObject {
  arn: string;
}

/** Request body of GetPlaybackKeyPair. */
export interface GetPlaybackKeyPairRequest extends JsonObject {
  arn: string;
}

/** Request body of GetRecordingConfiguration. */
export interface GetRecordingConfigurationRequest extends JsonObject {
  arn: string;
}

/** Request body of GetStream. */
export interface GetStreamRequest extends JsonObject {
  channelArn: string;
}

/** Request body of GetStreamKey. */
export interface GetStreamKeyRequest extends JsonObject {
  arn: string;
}

/** Request body of GetStreamSession. */
export interface GetStreamSessionRequest extends JsonObject {
  channelArn: string;
  streamId?: string;
}

/** Request body of ImportPlaybackKeyPair. */
export interface ImportPlaybackKeyPairRequest extends JsonObject {
  name?: string;
  publicKeyMaterial: string;
  tags?: TagMap;
}

/** Request body of ListChannels. */
export interface ListChannelsRequest extends JsonObject {
  filterByName?: string;
  filterByRecordingConfigurationArn?: string;
  maxResults?: number;
  nextToken?: string;
}

/** Request body of ListPlaybackKeyPairs. */
export interface ListPlaybackKeyPairsRequest extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body of ListRecordingConfigurations. */
export interface ListRecordingConfigurationsRequest extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body of ListStreamKeys. */
export interface ListStreamKeysRequest extends JsonObject {
  channelArn: string;
  maxResults?: number;
  nextToken?: string;
}

/** Request body of ListStreamSessions. */
export interface ListStreamSessionsRequest extends JsonObject {
  channelArn: string;
  maxResults?: number;
  nextToken?: string;
}

/** Request body of ListStreams. */
export interface ListStreamsRequest extends JsonObject {
  filterBy?: StreamFilters;
  maxResults?: number;
  nextToken?: string;
}

/** Request body of PutMetadata. */
export interface PutMetadataRequest extends JsonObject {
  channelArn: string;
  metadata: string;
}

/** Request body of StartViewerSessionRevocation. */
export interface StartViewerSessionRevocationRequest extends JsonObject {
  channelArn: string;
  viewerId: string;
  viewerSessionVersionsLessThanOrEqualTo?: number;
}

/** Request body of StopStream. */
export interface StopStreamRequest extends JsonObject {
  channelArn: string;
}

/** Request body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

/** Request body of UpdateChannel. */
export interface UpdateChannelRequest extends JsonObject {
  arn: string;
  authorized?: boolean;
  insecureIngest?: boolean;
  latencyMode?: ChannelLatencyMode;
  name?: string;
  preset?: TranscodePreset;
  recordingConfigurationArn?: string;
  type?: ChannelType;
}

/** Query parameters shared by the paginated list operations. */
export interface PaginationQuery {
  maxResults?: number;
  nextToken?: string;
}

/** Query parameters of the GET /tags/{resourceArn} operation. */
export interface ResourceArnPath {
  resourceArn: string;
}

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: readonly string[];
}

/** Response of BatchGetChannel. */
export interface BatchGetChannelResponse extends JsonObject {
  channels?: Channel[];
  errors?: BatchError[];
}

/** Response of BatchGetStreamKey. */
export interface BatchGetStreamKeyResponse extends JsonObject {
  errors?: BatchError[];
  streamKeys?: StreamKey[];
}

/** Response of BatchStartViewerSessionRevocation. */
export interface BatchStartViewerSessionRevocationResponse extends JsonObject {
  errors?: BatchStartViewerSessionRevocationError[];
}

/** Response of CreateChannel. */
export interface CreateChannelResponse extends JsonObject {
  channel?: Channel;
  streamKey?: StreamKey;
}

/** Response of CreateRecordingConfiguration. */
export interface CreateRecordingConfigurationResponse extends JsonObject {
  recordingConfiguration?: RecordingConfiguration;
}

/** Response of CreateStreamKey. */
export interface CreateStreamKeyResponse extends JsonObject {
  streamKey?: StreamKey;
}

/** Response of DeletePlaybackKeyPair. */
export type DeletePlaybackKeyPairResponse = JsonObject;

/** Response of GetChannel. */
export interface GetChannelResponse extends JsonObject {
  channel?: Channel;
}

/** Response of GetPlaybackKeyPair. */
export interface GetPlaybackKeyPairResponse extends JsonObject {
  keyPair?: PlaybackKeyPair;
}

/** Response of GetRecordingConfiguration. */
export interface GetRecordingConfigurationResponse extends JsonObject {
  recordingConfiguration?: RecordingConfiguration;
}

/** Response of GetStream. */
export interface GetStreamResponse extends JsonObject {
  stream?: Stream;
}

/** Response of GetStreamKey. */
export interface GetStreamKeyResponse extends JsonObject {
  streamKey?: StreamKey;
}

/** Response of GetStreamSession. */
export interface GetStreamSessionResponse extends JsonObject {
  streamSession?: StreamSession;
}

/** Response of ImportPlaybackKeyPair. */
export interface ImportPlaybackKeyPairResponse extends JsonObject {
  keyPair?: PlaybackKeyPair;
}

/** Response of ListChannels. */
export interface ListChannelsResponse extends JsonObject {
  channels: ChannelSummary[];
  nextToken?: string;
}

/** Response of ListPlaybackKeyPairs. */
export interface ListPlaybackKeyPairsResponse extends JsonObject {
  keyPairs: PlaybackKeyPairSummary[];
  nextToken?: string;
}

/** Response of ListRecordingConfigurations. */
export interface ListRecordingConfigurationsResponse extends JsonObject {
  nextToken?: string;
  recordingConfigurations: RecordingConfigurationSummary[];
}

/** Response of ListStreamKeys. */
export interface ListStreamKeysResponse extends JsonObject {
  nextToken?: string;
  streamKeys: StreamKeySummary[];
}

/** Response of ListStreamSessions. */
export interface ListStreamSessionsResponse extends JsonObject {
  nextToken?: string;
  streamSessions: StreamSessionSummary[];
}

/** Response of ListStreams. */
export interface ListStreamsResponse extends JsonObject {
  nextToken?: string;
  streams: StreamSummary[];
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags: TagMap;
}

/** Response of StartViewerSessionRevocation. */
export type StartViewerSessionRevocationResponse = JsonObject;

/** Response of StopStream. */
export type StopStreamResponse = JsonObject;

/** Response of TagResource. */
export type TagResourceResponse = JsonObject;

/** Response of UntagResource. */
export type UntagResourceResponse = JsonObject;

/** Response of UpdateChannel. */
export interface UpdateChannelResponse extends JsonObject {
  channel?: Channel;
}

/** Response of the operations that answer with an empty 204 body. */
export type EmptyResponse = undefined;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/BatchGetChannel", operationId: "BatchGetChannel" },
  { method: "POST", path: "/BatchGetStreamKey", operationId: "BatchGetStreamKey" },
  {
    method: "POST",
    path: "/BatchStartViewerSessionRevocation",
    operationId: "BatchStartViewerSessionRevocation",
  },
  { method: "POST", path: "/CreateChannel", operationId: "CreateChannel" },
  {
    method: "POST",
    path: "/CreateRecordingConfiguration",
    operationId: "CreateRecordingConfiguration",
  },
  { method: "POST", path: "/CreateStreamKey", operationId: "CreateStreamKey" },
  { method: "POST", path: "/DeleteChannel", operationId: "DeleteChannel" },
  { method: "POST", path: "/DeletePlaybackKeyPair", operationId: "DeletePlaybackKeyPair" },
  {
    method: "POST",
    path: "/DeleteRecordingConfiguration",
    operationId: "DeleteRecordingConfiguration",
  },
  { method: "POST", path: "/DeleteStreamKey", operationId: "DeleteStreamKey" },
  { method: "POST", path: "/GetChannel", operationId: "GetChannel" },
  { method: "POST", path: "/GetPlaybackKeyPair", operationId: "GetPlaybackKeyPair" },
  { method: "POST", path: "/GetRecordingConfiguration", operationId: "GetRecordingConfiguration" },
  { method: "POST", path: "/GetStream", operationId: "GetStream" },
  { method: "POST", path: "/GetStreamKey", operationId: "GetStreamKey" },
  { method: "POST", path: "/GetStreamSession", operationId: "GetStreamSession" },
  { method: "POST", path: "/ImportPlaybackKeyPair", operationId: "ImportPlaybackKeyPair" },
  { method: "POST", path: "/ListChannels", operationId: "ListChannels" },
  { method: "POST", path: "/ListPlaybackKeyPairs", operationId: "ListPlaybackKeyPairs" },
  {
    method: "POST",
    path: "/ListRecordingConfigurations",
    operationId: "ListRecordingConfigurations",
  },
  { method: "POST", path: "/ListStreamKeys", operationId: "ListStreamKeys" },
  { method: "POST", path: "/ListStreamSessions", operationId: "ListStreamSessions" },
  { method: "POST", path: "/ListStreams", operationId: "ListStreams" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/PutMetadata", operationId: "PutMetadata" },
  {
    method: "POST",
    path: "/StartViewerSessionRevocation",
    operationId: "StartViewerSessionRevocation",
  },
  { method: "POST", path: "/StopStream", operationId: "StopStream" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateChannel", operationId: "UpdateChannel" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Encodes a single path segment so it can never escape its slot. */
function segment(value: string): string {
  return encodeURIComponent(value);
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
 * Client for the Amazon Interactive Video Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class IvsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IvsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ivs.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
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
        throw new IvsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof IvsApiError) {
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

  /** Performs GetChannel on multiple ARNs simultaneously. */
  batchGetChannel(
    body: BatchGetChannelRequest,
    options?: RequestOptions
  ): Promise<BatchGetChannelResponse> {
    return this.request<BatchGetChannelResponse>(
      "BatchGetChannel",
      "POST",
      "/BatchGetChannel",
      body,
      options
    );
  }

  /** Performs GetStreamKey on multiple ARNs simultaneously. */
  batchGetStreamKey(
    body: BatchGetStreamKeyRequest,
    options?: RequestOptions
  ): Promise<BatchGetStreamKeyResponse> {
    return this.request<BatchGetStreamKeyResponse>(
      "BatchGetStreamKey",
      "POST",
      "/BatchGetStreamKey",
      body,
      options
    );
  }

  /** Performs StartViewerSessionRevocation on multiple channel ARN and viewer ID pairs. */
  batchStartViewerSessionRevocation(
    body: BatchStartViewerSessionRevocationRequest,
    options?: RequestOptions
  ): Promise<BatchStartViewerSessionRevocationResponse> {
    return this.request<BatchStartViewerSessionRevocationResponse>(
      "BatchStartViewerSessionRevocation",
      "POST",
      "/BatchStartViewerSessionRevocation",
      body,
      options
    );
  }

  /** Creates a new channel and an associated stream key to start streaming. */
  createChannel(
    body: CreateChannelRequest = {},
    options?: RequestOptions
  ): Promise<CreateChannelResponse> {
    return this.request<CreateChannelResponse>("CreateChannel", "POST", "/CreateChannel", body, options);
  }

  /** Creates a new recording configuration, used to enable recording to Amazon S3. */
  createRecordingConfiguration(
    body: CreateRecordingConfigurationRequest,
    options?: RequestOptions
  ): Promise<CreateRecordingConfigurationResponse> {
    return this.request<CreateRecordingConfigurationResponse>(
      "CreateRecordingConfiguration",
      "POST",
      "/CreateRecordingConfiguration",
      body,
      options
    );
  }

  /** Creates a stream key for the specified channel ARN. */
  createStreamKey(
    body: CreateStreamKeyRequest,
    options?: RequestOptions
  ): Promise<CreateStreamKeyResponse> {
    return this.request<CreateStreamKeyResponse>(
      "CreateStreamKey",
      "POST",
      "/CreateStreamKey",
      body,
      options
    );
  }

  /** Deletes the specified channel and its associated stream keys. */
  deleteChannel(body: DeleteChannelRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteChannel", "POST", "/DeleteChannel", body, options);
  }

  /** Deletes a specified authorization key pair. */
  deletePlaybackKeyPair(
    body: DeletePlaybackKeyPairRequest,
    options?: RequestOptions
  ): Promise<DeletePlaybackKeyPairResponse> {
    return this.request<DeletePlaybackKeyPairResponse>(
      "DeletePlaybackKeyPair",
      "POST",
      "/DeletePlaybackKeyPair",
      body,
      options
    );
  }

  /** Deletes the recording configuration for the specified ARN. */
  deleteRecordingConfiguration(
    body: DeleteRecordingConfigurationRequest,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteRecordingConfiguration",
      "POST",
      "/DeleteRecordingConfiguration",
      body,
      options
    );
  }

  /** Deletes the stream key for the specified ARN. */
  deleteStreamKey(body: DeleteStreamKeyRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteStreamKey", "POST", "/DeleteStreamKey", body, options);
  }

  /** Gets the channel configuration for the specified channel ARN. */
  getChannel(body: GetChannelRequest, options?: RequestOptions): Promise<GetChannelResponse> {
    return this.request<GetChannelResponse>("GetChannel", "POST", "/GetChannel", body, options);
  }

  /** Gets a specified playback authorization key pair. */
  getPlaybackKeyPair(
    body: GetPlaybackKeyPairRequest,
    options?: RequestOptions
  ): Promise<GetPlaybackKeyPairResponse> {
    return this.request<GetPlaybackKeyPairResponse>(
      "GetPlaybackKeyPair",
      "POST",
      "/GetPlaybackKeyPair",
      body,
      options
    );
  }

  /** Gets the recording configuration for the specified ARN. */
  getRecordingConfiguration(
    body: GetRecordingConfigurationRequest,
    options?: RequestOptions
  ): Promise<GetRecordingConfigurationResponse> {
    return this.request<GetRecordingConfigurationResponse>(
      "GetRecordingConfiguration",
      "POST",
      "/GetRecordingConfiguration",
      body,
      options
    );
  }

  /** Gets information about the active stream on a specified channel. */
  getStream(body: GetStreamRequest, options?: RequestOptions): Promise<GetStreamResponse> {
    return this.request<GetStreamResponse>("GetStream", "POST", "/GetStream", body, options);
  }

  /** Gets stream-key information for a specified ARN. */
  getStreamKey(body: GetStreamKeyRequest, options?: RequestOptions): Promise<GetStreamKeyResponse> {
    return this.request<GetStreamKeyResponse>("GetStreamKey", "POST", "/GetStreamKey", body, options);
  }

  /** Gets metadata on a specified stream. */
  getStreamSession(
    body: GetStreamSessionRequest,
    options?: RequestOptions
  ): Promise<GetStreamSessionResponse> {
    return this.request<GetStreamSessionResponse>(
      "GetStreamSession",
      "POST",
      "/GetStreamSession",
      body,
      options
    );
  }

  /** Imports the public portion of a new key pair. */
  importPlaybackKeyPair(
    body: ImportPlaybackKeyPairRequest,
    options?: RequestOptions
  ): Promise<ImportPlaybackKeyPairResponse> {
    return this.request<ImportPlaybackKeyPairResponse>(
      "ImportPlaybackKeyPair",
      "POST",
      "/ImportPlaybackKeyPair",
      body,
      options
    );
  }

  /** Gets summary information about all channels in your account. */
  listChannels(
    body: ListChannelsRequest = {},
    options?: RequestOptions
  ): Promise<ListChannelsResponse> {
    return this.request<ListChannelsResponse>("ListChannels", "POST", "/ListChannels", body, options);
  }

  /** Gets summary information about playback key pairs. */
  listPlaybackKeyPairs(
    body: ListPlaybackKeyPairsRequest = {},
    options?: RequestOptions
  ): Promise<ListPlaybackKeyPairsResponse> {
    return this.request<ListPlaybackKeyPairsResponse>(
      "ListPlaybackKeyPairs",
      "POST",
      "/ListPlaybackKeyPairs",
      body,
      options
    );
  }

  /** Gets summary information about all recording configurations. */
  listRecordingConfigurations(
    body: ListRecordingConfigurationsRequest = {},
    options?: RequestOptions
  ): Promise<ListRecordingConfigurationsResponse> {
    return this.request<ListRecordingConfigurationsResponse>(
      "ListRecordingConfigurations",
      "POST",
      "/ListRecordingConfigurations",
      body,
      options
    );
  }

  /** Gets summary information about stream keys for the specified channel. */
  listStreamKeys(
    body: ListStreamKeysRequest,
    options?: RequestOptions
  ): Promise<ListStreamKeysResponse> {
    return this.request<ListStreamKeysResponse>(
      "ListStreamKeys",
      "POST",
      "/ListStreamKeys",
      body,
      options
    );
  }

  /** Gets a summary of current and previous streams for a specified channel. */
  listStreamSessions(
    body: ListStreamSessionsRequest,
    options?: RequestOptions
  ): Promise<ListStreamSessionsResponse> {
    return this.request<ListStreamSessionsResponse>(
      "ListStreamSessions",
      "POST",
      "/ListStreamSessions",
      body,
      options
    );
  }

  /** Gets summary information about live streams in your account. */
  listStreams(body: ListStreamsRequest = {}, options?: RequestOptions): Promise<ListStreamsResponse> {
    return this.request<ListStreamsResponse>("ListStreams", "POST", "/ListStreams", body, options);
  }

  /** Gets information about Amazon Web Services tags for the specified ARN. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      `/tags/${segment(resourceArn)}`,
      undefined,
      options
    );
  }

  /** Adds or updates tags for the Amazon Web Services resource with the specified ARN. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      "POST",
      `/tags/${segment(resourceArn)}`,
      body,
      options
    );
  }

  /** Inserts metadata into the active stream of the specified channel. */
  putMetadata(body: PutMetadataRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("PutMetadata", "POST", "/PutMetadata", body, options);
  }

  /** Starts the process of revoking the viewer session for a channel and viewer. */
  startViewerSessionRevocation(
    body: StartViewerSessionRevocationRequest,
    options?: RequestOptions
  ): Promise<StartViewerSessionRevocationResponse> {
    return this.request<StartViewerSessionRevocationResponse>(
      "StartViewerSessionRevocation",
      "POST",
      "/StartViewerSessionRevocation",
      body,
      options
    );
  }

  /** Disconnects the incoming RTMPS stream for the specified channel. */
  stopStream(
    body: StopStreamRequest,
    options?: RequestOptions
  ): Promise<StopStreamResponse> {
    return this.request<StopStreamResponse>("StopStream", "POST", "/StopStream", body, options);
  }

  /** Removes tags from the resource with the specified ARN. */
  untagResource(
    resourceArn: string,
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const path = appendQuery(`/tags/${segment(resourceArn)}#tagKeys`, {
      tagKeys: query.tagKeys,
    });
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Updates a channel's configuration. */
  updateChannel(
    body: UpdateChannelRequest,
    options?: RequestOptions
  ): Promise<UpdateChannelResponse> {
    return this.request<UpdateChannelResponse>("UpdateChannel", "POST", "/UpdateChannel", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IvsClientConfig = {}): IvsClient {
  return new IvsClient(config);
}
