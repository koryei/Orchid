/**
 * Declared SDK method surface for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14).
 *
 * Every member is implemented at runtime by the table-driven dispatch in
 * `client.ts`; this interface only gives each generated method its typed
 * request and response so callers get full inference.
 */
import type * as T from "./types";

/** Methods generated from the endpoint table: one per JSON-body operation. */
export interface GeneratedMethods {
  batchGetChannel(
    b: T.BatchGetChannelRequest,
    o?: T.RequestOptions
  ): Promise<T.BatchGetChannelResponse>;
  batchGetStreamKey(
    b: T.BatchGetStreamKeyRequest,
    o?: T.RequestOptions
  ): Promise<T.BatchGetStreamKeyResponse>;
  batchStartViewerSessionRevocation(
    b: T.BatchStartViewerSessionRevocationRequest,
    o?: T.RequestOptions
  ): Promise<T.BatchStartViewerSessionRevocationResponse>;
  createChannel(b?: T.CreateChannelRequest, o?: T.RequestOptions): Promise<T.CreateChannelResponse>;
  createRecordingConfiguration(
    b: T.CreateRecordingConfigurationRequest,
    o?: T.RequestOptions
  ): Promise<T.CreateRecordingConfigurationResponse>;
  createStreamKey(
    b: T.CreateStreamKeyRequest,
    o?: T.RequestOptions
  ): Promise<T.CreateStreamKeyResponse>;
  deleteChannel(b: T.DeleteChannelRequest, o?: T.RequestOptions): Promise<T.EmptyResponse>;
  deletePlaybackKeyPair(
    b: T.DeletePlaybackKeyPairRequest,
    o?: T.RequestOptions
  ): Promise<T.DeletePlaybackKeyPairResponse>;
  deleteRecordingConfiguration(
    b: T.DeleteRecordingConfigurationRequest,
    o?: T.RequestOptions
  ): Promise<T.EmptyResponse>;
  deleteStreamKey(b: T.DeleteStreamKeyRequest, o?: T.RequestOptions): Promise<T.EmptyResponse>;
  getChannel(b: T.GetChannelRequest, o?: T.RequestOptions): Promise<T.GetChannelResponse>;
  getPlaybackKeyPair(
    b: T.GetPlaybackKeyPairRequest,
    o?: T.RequestOptions
  ): Promise<T.GetPlaybackKeyPairResponse>;
  getRecordingConfiguration(
    b: T.GetRecordingConfigurationRequest,
    o?: T.RequestOptions
  ): Promise<T.GetRecordingConfigurationResponse>;
  getStream(b: T.GetStreamRequest, o?: T.RequestOptions): Promise<T.GetStreamResponse>;
  getStreamKey(b: T.GetStreamKeyRequest, o?: T.RequestOptions): Promise<T.GetStreamKeyResponse>;
  getStreamSession(
    b: T.GetStreamSessionRequest,
    o?: T.RequestOptions
  ): Promise<T.GetStreamSessionResponse>;
  importPlaybackKeyPair(
    b: T.ImportPlaybackKeyPairRequest,
    o?: T.RequestOptions
  ): Promise<T.ImportPlaybackKeyPairResponse>;
  listChannels(b?: T.ListChannelsRequest, o?: T.RequestOptions): Promise<T.ListChannelsResponse>;
  listPlaybackKeyPairs(
    b?: T.ListPlaybackKeyPairsRequest,
    o?: T.RequestOptions
  ): Promise<T.ListPlaybackKeyPairsResponse>;
  listRecordingConfigurations(
    b?: T.ListRecordingConfigurationsRequest,
    o?: T.RequestOptions
  ): Promise<T.ListRecordingConfigurationsResponse>;
  listStreamKeys(
    b: T.ListStreamKeysRequest,
    o?: T.RequestOptions
  ): Promise<T.ListStreamKeysResponse>;
  listStreamSessions(
    b: T.ListStreamSessionsRequest,
    o?: T.RequestOptions
  ): Promise<T.ListStreamSessionsResponse>;
  listStreams(b?: T.ListStreamsRequest, o?: T.RequestOptions): Promise<T.ListStreamsResponse>;
  putMetadata(b: T.PutMetadataRequest, o?: T.RequestOptions): Promise<T.EmptyResponse>;
  startViewerSessionRevocation(
    b: T.StartViewerSessionRevocationRequest,
    o?: T.RequestOptions
  ): Promise<T.StartViewerSessionRevocationResponse>;
  stopStream(b: T.StopStreamRequest, o?: T.RequestOptions): Promise<T.StopStreamResponse>;
  updateChannel(
    b: T.UpdateChannelRequest,
    o?: T.RequestOptions
  ): Promise<T.UpdateChannelResponse>;
}
