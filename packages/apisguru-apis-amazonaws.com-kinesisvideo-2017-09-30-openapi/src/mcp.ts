/**
 * Semantic MCP server for the Amazon Kinesis Video Streams control plane API
 * (2017-09-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { KinesisVideoClient, type JsonObject } from "./client";
import { SecurityError, assertSafeJson } from "./guard";

const streamName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("The name of the stream.");

const streamArn = z
  .string()
  .min(1)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) of the stream.");

const channelName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("The name of the signaling channel.");

const channelArn = z
  .string()
  .min(1)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) of the signaling channel.");

const resourceArn = z
  .string()
  .min(1)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) of the resource.");

const version = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The resource version used as an optimistic-concurrency safeguard.");

const nextToken = z
  .string()
  .min(0)
  .max(512)
  .describe("Pagination token returned by a previous truncated call.");

const tag = z
  .object({ Key: z.string().min(1).max(128), Value: z.string().max(256) })
  .describe("A key/value pair attached to a channel or stream.");

const tagKeyList = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("The keys of the tags to remove.");

const resourceTags = z
  .record(z.string().max(256))
  .describe("A map of tag keys to tag values.");

const singleMasterConfiguration = z
  .object({
    MessageTtlSeconds: z
      .number()
      .int()
      .min(5)
      .max(120)
      .describe("Seconds a signaling channel retains undelivered messages.")
      .optional(),
  })
  .describe("Configuration for the SINGLE_MASTER channel type.");

const streamNameCondition = z
  .object({
    ComparisonOperator: z.enum(["BEGINS_WITH"]).optional(),
    ComparisonValue: streamName.optional(),
  })
  .describe("Filter streams by name prefix.");

const channelNameCondition = z
  .object({
    ComparisonOperator: z.enum(["BEGINS_WITH"]).optional(),
    ComparisonValue: channelName.optional(),
  })
  .describe("Filter channels by name prefix.");

const imageGenerationConfiguration = z
  .object({
    Status: z.enum(["ENABLED", "DISABLED"]),
    ImageSelectorType: z.enum(["SERVER_TIMESTAMP", "PRODUCER_TIMESTAMP"]),
    DestinationConfig: z.object({
      Uri: z.string().min(1).max(255),
      DestinationRegion: z.string().min(9).max(14),
    }),
    SamplingInterval: z.number().int(),
    Format: z.enum(["JPEG", "PNG"]),
    FormatConfig: z.record(z.string()).optional(),
    WidthPixels: z.number().int().min(1).max(3840).optional(),
    HeightPixels: z.number().int().min(1).max(2160).optional(),
  })
  .describe("The KVS images delivery configuration.");

const notificationConfiguration = z
  .object({
    Status: z.enum(["ENABLED", "DISABLED"]),
    DestinationConfig: z.object({ Uri: z.string().min(1).max(255) }),
  })
  .describe("The notification delivery configuration.");

const mediaStorageConfiguration = z
  .object({
    StreamARN: resourceArn.optional(),
    Status: z.enum(["ENABLED", "DISABLED"]),
  })
  .describe("Media storage configuration for a signaling channel.");

const edgeConfig = z
  .object({
    HubDeviceArn: z
      .string()
      .min(1)
      .max(1024)
      .describe("The IoT Thing ARN of the edge agent hub device."),
    RecorderConfig: z.record(z.unknown()).describe("Recorder configuration for the edge agent."),
    UploaderConfig: z.record(z.unknown()).optional(),
    DeletionConfig: z.record(z.unknown()).optional(),
  })
  .describe("Edge configuration synced with the Edge Agent IoT Greengrass component.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KinesisVideoClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: KinesisVideoClient) => Promise<unknown>;
}

let sharedClient: KinesisVideoClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KinesisVideoClient {
  if (sharedClient === null) {
    sharedClient = new KinesisVideoClient();
  }
  return sharedClient;
}

/**
 * Validates raw tool input before any schema work happens.
 *
 * Prototype-polluting keys, control characters, absurd nesting and
 * multi-megabyte strings are rejected here so a hostile payload can never
 * reach Zod, the SDK client or the network. Rejection messages contain only
 * the offending field path, never the payload itself.
 */
export function validateToolInput<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown
): z.infer<S> {
  assertSafeJson(input);
  const result = schema.safeParse(input);
  if (!result.success) {
    const path = result.error.issues
      .map((issue) => issue.path.join(".") || "(root)")
      .slice(0, 5)
      .join(", ");
    throw new SecurityError(`Invalid MCP tool input at: ${path}`);
  }
  return result.data as z.infer<S>;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: KinesisVideoClient): Promise<unknown> => {
      const parsed = validateToolInput(spec.inputSchema, input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const streamTarget = { StreamName: streamName.optional(), StreamARN: streamArn.optional() };

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateSignalingChannel",
    description: "Creates a signaling channel of type SINGLE_MASTER or FULL_MESH.",
    method: "POST",
    path: "/createSignalingChannel",
    inputSchema: z.object({
      ChannelName: channelName,
      ChannelType: z.enum(["SINGLE_MASTER", "FULL_MESH"]).optional(),
      SingleMasterConfiguration: singleMasterConfiguration.optional(),
      Tags: z.array(tag).min(0).max(50).optional(),
    }),
    handler: (input, client) => client.createSignalingChannel(input),
  }),
  defineTool({
    name: "CreateStream",
    description: "Creates a new Kinesis video stream and returns its ARN.",
    method: "POST",
    path: "/createStream",
    inputSchema: z.object({
      StreamName: streamName,
      DeviceName: z.string().min(1).max(128).optional(),
      MediaType: z.string().min(1).max(128).optional(),
      KmsKeyId: z.string().min(1).max(2048).optional(),
      DataRetentionInHours: z.number().int().min(0).optional(),
      Tags: resourceTags.optional(),
    }),
    handler: (input, client) => client.createStream(input),
  }),
  defineTool({
    name: "DeleteEdgeConfiguration",
    description: "Deletes a stream's edge configuration and the corresponding edge media.",
    method: "POST",
    path: "/deleteEdgeConfiguration",
    inputSchema: z.object(streamTarget),
    handler: (input, client) => client.deleteEdgeConfiguration(input),
  }),
  defineTool({
    name: "DeleteSignalingChannel",
    description: "Deletes a signaling channel, optionally pinning the current version.",
    method: "POST",
    path: "/deleteSignalingChannel",
    inputSchema: z.object({ ChannelARN: channelArn, CurrentVersion: version.optional() }),
    handler: (input, client) => client.deleteSignalingChannel(input),
  }),
  defineTool({
    name: "DeleteStream",
    description: "Deletes a Kinesis video stream and the data contained in it.",
    method: "POST",
    path: "/deleteStream",
    inputSchema: z.object({ StreamARN: streamArn, CurrentVersion: version.optional() }),
    handler: (input, client) => client.deleteStream(input),
  }),
  defineTool({
    name: "DescribeEdgeConfiguration",
    description: "Describes a stream's edge configuration and the latest edge agent status.",
    method: "POST",
    path: "/describeEdgeConfiguration",
    inputSchema: z.object(streamTarget),
    handler: (input, client) => client.describeEdgeConfiguration(input),
  }),
  defineTool({
    name: "DescribeImageGenerationConfiguration",
    description: "Gets the image generation configuration for a stream.",
    method: "POST",
    path: "/describeImageGenerationConfiguration",
    inputSchema: z.object(streamTarget),
    handler: (input, client) => client.describeImageGenerationConfiguration(input),
  }),
  defineTool({
    name: "DescribeMappedResourceConfiguration",
    description: "Returns the mapped resource configuration for a stream.",
    method: "POST",
    path: "/describeMappedResourceConfiguration",
    inputSchema: z.object({
      ...streamTarget,
      MaxResults: z.number().int().min(1).max(1).optional(),
      NextToken: nextToken.optional(),
    }),
    handler: (input, client) => client.describeMappedResourceConfiguration(input),
  }),
  defineTool({
    name: "DescribeMediaStorageConfiguration",
    description: "Returns the media storage configuration of a signaling channel.",
    method: "POST",
    path: "/describeMediaStorageConfiguration",
    inputSchema: z.object({
      ChannelName: channelName.optional(),
      ChannelARN: channelArn.optional(),
    }),
    handler: (input, client) => client.describeMediaStorageConfiguration(input),
  }),
  defineTool({
    name: "DescribeNotificationConfiguration",
    description: "Gets the notification configuration for a stream.",
    method: "POST",
    path: "/describeNotificationConfiguration",
    inputSchema: z.object(streamTarget),
    handler: (input, client) => client.describeNotificationConfiguration(input),
  }),
  defineTool({
    name: "DescribeSignalingChannel",
    description: "Returns the most current information about a signaling channel.",
    method: "POST",
    path: "/describeSignalingChannel",
    inputSchema: z.object({
      ChannelName: channelName.optional(),
      ChannelARN: channelArn.optional(),
    }),
    handler: (input, client) => client.describeSignalingChannel(input),
  }),
  defineTool({
    name: "DescribeStream",
    description: "Returns the most current information about a stream.",
    method: "POST",
    path: "/describeStream",
    inputSchema: z.object(streamTarget),
    handler: (input, client) => client.describeStream(input),
  }),
  defineTool({
    name: "GetDataEndpoint",
    description: "Gets a data endpoint for reading from or writing to a stream.",
    method: "POST",
    path: "/getDataEndpoint",
    inputSchema: z.object({
      ...streamTarget,
      APIName: z
        .enum([
          "PUT_MEDIA",
          "GET_MEDIA",
          "LIST_FRAGMENTS",
          "GET_MEDIA_FOR_FRAGMENT_LIST",
          "GET_HLS_STREAMING_SESSION_URL",
          "GET_DASH_STREAMING_SESSION_URL",
          "GET_CLIP",
          "GET_IMAGES",
        ])
        .describe("The API action for which to get an endpoint."),
    }),
    handler: (input, client) => client.getDataEndpoint(input),
  }),
  defineTool({
    name: "GetSignalingChannelEndpoint",
    description: "Provides a WSS, HTTPS or WEBRTC endpoint for a signaling channel.",
    method: "POST",
    path: "/getSignalingChannelEndpoint",
    inputSchema: z.object({
      ChannelARN: channelArn,
      SingleMasterChannelEndpointConfiguration: z
        .object({
          Protocols: z.array(z.enum(["WSS", "HTTPS", "WEBRTC"])).min(1).max(5).optional(),
          Role: z.enum(["MASTER", "VIEWER"]).optional(),
        })
        .optional(),
    }),
    handler: (input, client) => client.getSignalingChannelEndpoint(input),
  }),
  defineTool({
    name: "ListEdgeAgentConfigurations",
    description: "Returns edge configurations associated with the specified edge agent.",
    method: "POST",
    path: "/listEdgeAgentConfigurations",
    inputSchema: z.object({
      HubDeviceArn: z.string().min(1).max(1024).describe("The IoT Thing ARN of the edge agent."),
      MaxResults: z.number().int().min(1).max(10).optional(),
      NextToken: nextToken.optional(),
    }),
    handler: (input, client) => client.listEdgeAgentConfigurations(input),
  }),
  defineTool({
    name: "ListSignalingChannels",
    description: "Returns an array of ChannelInfo objects describing signaling channels.",
    method: "POST",
    path: "/listSignalingChannels",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(10000).optional(),
      NextToken: nextToken.optional(),
      ChannelNameCondition: channelNameCondition.optional(),
    }),
    handler: (input, client) => client.listSignalingChannels(input),
  }),
  defineTool({
    name: "ListStreams",
    description: "Returns an array of StreamInfo objects describing streams.",
    method: "POST",
    path: "/listStreams",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(10000).optional(),
      NextToken: nextToken.optional(),
      StreamNameCondition: streamNameCondition.optional(),
    }),
    handler: (input, client) => client.listStreams(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags associated with a signaling channel.",
    method: "POST",
    path: "/ListTagsForResource",
    inputSchema: z.object({ ResourceARN: resourceArn, NextToken: nextToken.optional() }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "ListTagsForStream",
    description: "Returns the tags associated with a stream.",
    method: "POST",
    path: "/listTagsForStream",
    inputSchema: z.object({
      ...streamTarget,
      NextToken: nextToken.optional(),
    }),
    handler: (input, client) => client.listTagsForStream(input),
  }),
  defineTool({
    name: "StartEdgeConfigurationUpdate",
    description: "Updates a stream's edge configuration and syncs it with the edge agent.",
    method: "POST",
    path: "/startEdgeConfigurationUpdate",
    inputSchema: z.object({ ...streamTarget, EdgeConfig: edgeConfig }),
    handler: (input, client) => client.startEdgeConfigurationUpdate(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to a signaling channel.",
    method: "POST",
    path: "/TagResource",
    inputSchema: z.object({
      ResourceARN: resourceArn,
      Tags: z.array(tag).min(1).max(50),
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "TagStream",
    description: "Adds one or more tags to a stream.",
    method: "POST",
    path: "/tagStream",
    inputSchema: z.object({ ...streamTarget, Tags: resourceTags }),
    handler: (input, client) => client.tagStream(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a signaling channel.",
    method: "POST",
    path: "/UntagResource",
    inputSchema: z.object({ ResourceARN: resourceArn, TagKeyList: tagKeyList }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UntagStream",
    description: "Removes one or more tags from a stream.",
    method: "POST",
    path: "/untagStream",
    inputSchema: z.object({ ...streamTarget, TagKeyList: tagKeyList }),
    handler: (input, client) => client.untagStream(input),
  }),
  defineTool({
    name: "UpdateDataRetention",
    description: "Increases or decreases a stream's data retention period.",
    method: "POST",
    path: "/updateDataRetention",
    inputSchema: z.object({
      ...streamTarget,
      CurrentVersion: version,
      Operation: z.enum(["INCREASE_DATA_RETENTION", "DECREASE_DATA_RETENTION"]),
      DataRetentionChangeInHours: z.number().int().min(1),
    }),
    handler: (input, client) => client.updateDataRetention(input),
  }),
  defineTool({
    name: "UpdateImageGenerationConfiguration",
    description: "Updates the image generation configuration of a stream.",
    method: "POST",
    path: "/updateImageGenerationConfiguration",
    inputSchema: z.object({
      ...streamTarget,
      ImageGenerationConfiguration: imageGenerationConfiguration.optional(),
    }),
    handler: (input, client) => client.updateImageGenerationConfiguration(input),
  }),
  defineTool({
    name: "UpdateMediaStorageConfiguration",
    description: "Associates a signaling channel with a stream to store media.",
    method: "POST",
    path: "/updateMediaStorageConfiguration",
    inputSchema: z.object({
      ChannelARN: channelArn,
      MediaStorageConfiguration: mediaStorageConfiguration,
    }),
    handler: (input, client) => client.updateMediaStorageConfiguration(input),
  }),
  defineTool({
    name: "UpdateNotificationConfiguration",
    description: "Updates the notification configuration of a stream.",
    method: "POST",
    path: "/updateNotificationConfiguration",
    inputSchema: z.object({
      ...streamTarget,
      NotificationConfiguration: notificationConfiguration.optional(),
    }),
    handler: (input, client) => client.updateNotificationConfiguration(input),
  }),
  defineTool({
    name: "UpdateSignalingChannel",
    description: "Updates an existing signaling channel.",
    method: "POST",
    path: "/updateSignalingChannel",
    inputSchema: z.object({
      ChannelARN: channelArn,
      CurrentVersion: version,
      SingleMasterConfiguration: singleMasterConfiguration.optional(),
    }),
    handler: (input, client) => client.updateSignalingChannel(input),
  }),
  defineTool({
    name: "UpdateStream",
    description: "Updates stream metadata such as the device name and media type.",
    method: "POST",
    path: "/updateStream",
    inputSchema: z.object({
      ...streamTarget,
      CurrentVersion: version,
      DeviceName: z.string().min(1).max(128).optional(),
      MediaType: z.string().min(1).max(128).optional(),
    }),
    handler: (input, client) => client.updateStream(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: KinesisVideoClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
