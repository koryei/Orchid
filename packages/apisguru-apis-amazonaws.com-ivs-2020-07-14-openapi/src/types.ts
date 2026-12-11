/**
 * Type surface of the Amazon Interactive Video Service SDK (ivs, 2020-07-14).
 *
 * Everything here is a TypeScript type, interface or union, so it is erased at
 * build time and contributes nothing to the shipped bundle.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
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

/** Configuration for the IVS client. */
export interface IvsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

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

/** Query parameters shared by the paginated list operations. */
export interface PaginationQuery {
  maxResults?: number;
  nextToken?: string;
}

/** Path parameters of the tag operations. */
export interface ResourceArnPath {
  resourceArn: string;
}

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: readonly string[];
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
