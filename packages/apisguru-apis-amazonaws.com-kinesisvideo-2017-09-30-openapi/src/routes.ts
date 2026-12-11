/**
 * Compact route table for the Kinesis Video Streams control plane API.
 *
 * One row per OpenAPI operation: `"/path|bodyKeys|queryKeys"`.
 * Every operation is a POST; the operation id is derived from the path
 * (`/createStream` becomes `CreateStream`). Keeping each endpoint as a single
 * short string is what lets the SDK stay tiny while covering the whole spec.
 */
export const ROUTES: readonly string[] = [
  "/createSignalingChannel|ChannelName,ChannelType,SingleMasterConfiguration,Tags",
  "/createStream|StreamName,DeviceName,MediaType,KmsKeyId,DataRetentionInHours,Tags",
  "/deleteEdgeConfiguration|StreamName,StreamARN",
  "/deleteSignalingChannel|ChannelARN,CurrentVersion",
  "/deleteStream|StreamARN,CurrentVersion",
  "/describeEdgeConfiguration|StreamName,StreamARN",
  "/describeImageGenerationConfiguration|StreamName,StreamARN",
  "/describeMappedResourceConfiguration|StreamName,StreamARN,MaxResults,NextToken|MaxResults,NextToken",
  "/describeMediaStorageConfiguration|ChannelName,ChannelARN",
  "/describeNotificationConfiguration|StreamName,StreamARN",
  "/describeSignalingChannel|ChannelName,ChannelARN",
  "/describeStream|StreamName,StreamARN",
  "/getDataEndpoint|StreamName,StreamARN,APIName",
  "/getSignalingChannelEndpoint|ChannelARN,SingleMasterChannelEndpointConfiguration",
  "/listEdgeAgentConfigurations|HubDeviceArn,MaxResults,NextToken|MaxResults,NextToken",
  "/listSignalingChannels|MaxResults,NextToken,ChannelNameCondition|MaxResults,NextToken",
  "/listStreams|MaxResults,NextToken,StreamNameCondition|MaxResults,NextToken",
  "/ListTagsForResource|ResourceARN,NextToken",
  "/listTagsForStream|NextToken,StreamARN,StreamName",
  "/startEdgeConfigurationUpdate|StreamName,StreamARN,EdgeConfig",
  "/TagResource|ResourceARN,Tags",
  "/tagStream|StreamARN,StreamName,Tags",
  "/UntagResource|ResourceARN,TagKeyList",
  "/untagStream|StreamARN,StreamName,TagKeyList",
  "/updateDataRetention|StreamName,StreamARN,CurrentVersion,Operation,DataRetentionChangeInHours",
  "/updateImageGenerationConfiguration|StreamName,StreamARN,ImageGenerationConfiguration",
  "/updateMediaStorageConfiguration|ChannelARN,MediaStorageConfiguration",
  "/updateNotificationConfiguration|StreamName,StreamARN,NotificationConfiguration",
  "/updateSignalingChannel|ChannelARN,CurrentVersion,SingleMasterConfiguration",
  "/updateStream|StreamName,StreamARN,CurrentVersion,DeviceName,MediaType",
];
