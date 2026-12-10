/**
 * Semantic MCP server for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  IvsClient,
  type BatchGetChannelRequest,
  type BatchGetStreamKeyRequest,
  type BatchStartViewerSessionRevocationRequest,
  type CreateChannelRequest,
  type CreateRecordingConfigurationRequest,
  type CreateStreamKeyRequest,
  type DestinationConfiguration,
  type GetStreamSessionRequest,
  type ImportPlaybackKeyPairRequest,
  type JsonObject,
  type ListChannelsRequest,
  type ListPlaybackKeyPairsRequest,
  type ListRecordingConfigurationsRequest,
  type ListStreamKeysRequest,
  type ListStreamSessionsRequest,
  type ListStreamsRequest,
  type PutMetadataRequest,
  type StartViewerSessionRevocationRequest,
  type TagResourceRequest,
  type UpdateChannelRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("An Amazon Resource Name (ARN) identifying the target resource.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The ARN of the resource, URL-encoded when it contains reserved characters.");

const tagMapSchema = z
  .record(z.string().min(0).max(128), z.string().max(256))
  .describe("A map of at most 50 tag keys to tag values.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in this page (1-100).");

const nextTokenSchema = z
  .string()
  .min(0)
  .max(1024)
  .describe("Pagination token returned by a previous truncated list response.");

const channelArnSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("ARN of the channel, e.g. arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG.");

const viewerIdSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("Opaque ID of the viewer whose session is revoked (never personal data).");

const latencyModeSchema = z
  .enum(["NORMAL", "LOW"])
  .describe("Channel latency mode: NORMAL for Full HD delivery, LOW for near-real-time.");

const channelTypeSchema = z
  .enum(["BASIC", "STANDARD", "ADVANCED_SD", "ADVANCED_HD"])
  .describe("Channel type, which determines the allowable resolution and bitrate.");

const presetSchema = z
  .enum(["HIGHER_BANDWIDTH_DELIVERY", "CONSTRAINED_BANDWIDTH_DELIVERY"])
  .describe("Optional transcode preset, selectable only for ADVANCED channel types.");

const channelNameSchema = z
  .string()
  .min(0)
  .max(128)
  .regex(/^[a-zA-Z0-9-_]*$/)
  .describe("Channel name, up to 128 characters of letters, digits, hyphens and underscores.");

const recordingConfigurationArnSchema = z
  .string()
  .min(0)
  .max(128)
  .describe("Recording-configuration ARN, or an empty string to disable recording.");

const destinationConfigurationSchema = z
  .object({
    s3: z
      .object({
        bucketName: z
          .string()
          .min(3)
          .max(63)
          .regex(/^[a-z0-9-.]+$/)
          .describe("Location (S3 bucket name) where recorded videos will be stored."),
      })
      .describe("An S3 destination configuration where recorded videos will be stored.")
      .optional(),
  })
  .describe("A complex type that describes where recorded videos will be stored.");

const renditionConfigurationSchema = z
  .object({
    renditionSelection: z
      .enum(["ALL", "NONE", "CUSTOM"])
      .describe("Which set of renditions are recorded for a stream.")
      .optional(),
    renditions: z
      .array(z.enum(["FULL_HD", "HD", "SD", "LOWEST_RESOLUTION"]))
      .describe("Renditions recorded when renditionSelection is CUSTOM.")
      .optional(),
  })
  .describe("Object that describes which renditions should be recorded for a stream.");

const thumbnailConfigurationSchema = z
  .object({
    recordingMode: z
      .enum(["DISABLED", "INTERVAL"])
      .describe("Thumbnail recording mode.")
      .optional(),
    resolution: z
      .enum(["FULL_HD", "HD", "SD", "LOWEST_RESOLUTION"])
      .describe("Desired resolution of recorded thumbnails.")
      .optional(),
    storage: z
      .array(z.enum(["SEQUENTIAL", "LATEST"]))
      .describe("Format in which thumbnails are recorded.")
      .optional(),
    targetIntervalSeconds: z
      .number()
      .int()
      .min(1)
      .max(60)
      .describe("Targeted thumbnail-generation interval in seconds (1-60).")
      .optional(),
  })
  .describe("Configuration of thumbnails for recorded video.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: IvsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: IvsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: IvsClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: IvsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IvsClient {
  if (sharedClient === null) {
    sharedClient = new IvsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: IvsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const tagsPath = "/tags/{resourceArn}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchGetChannel",
    description: "Performs GetChannel on multiple channel ARNs simultaneously.",
    method: "POST",
    path: "/BatchGetChannel",
    inputSchema: z.object({
      arns: z.array(arnSchema).min(1).max(50).describe("Array of ARNs, one per channel."),
    }),
    handler: (input, client) => {
      const body: BatchGetChannelRequest = { arns: input.arns };
      return client.batchGetChannel(body);
    },
  }),
  defineTool({
    name: "BatchGetStreamKey",
    description: "Performs GetStreamKey on multiple stream-key ARNs simultaneously.",
    method: "POST",
    path: "/BatchGetStreamKey",
    inputSchema: z.object({
      arns: z.array(arnSchema).min(1).max(50).describe("Array of ARNs, one per stream key."),
    }),
    handler: (input, client) => {
      const body: BatchGetStreamKeyRequest = { arns: input.arns };
      return client.batchGetStreamKey(body);
    },
  }),
  defineTool({
    name: "BatchStartViewerSessionRevocation",
    description:
      "Performs StartViewerSessionRevocation on multiple channel ARN and viewer ID pairs simultaneously.",
    method: "POST",
    path: "/BatchStartViewerSessionRevocation",
    inputSchema: z.object({
      viewerSessions: z
        .array(
          z.object({
            channelArn: channelArnSchema,
            viewerId: viewerIdSchema,
            viewerSessionVersionsLessThanOrEqualTo: z
              .number()
              .int()
              .min(0)
              .describe("Revoke all viewer session versions less than or equal to this one.")
              .optional(),
          })
        )
        .min(1)
        .max(20)
        .describe("Array of viewer sessions, one per channel-ARN and viewer-ID pair."),
    }),
    handler: (input, client) => {
      const body: BatchStartViewerSessionRevocationRequest = {
        viewerSessions: input.viewerSessions.map((session) => ({
          channelArn: session.channelArn,
          viewerId: session.viewerId,
          ...(session.viewerSessionVersionsLessThanOrEqualTo === undefined
            ? {}
            : {
                viewerSessionVersionsLessThanOrEqualTo:
                  session.viewerSessionVersionsLessThanOrEqualTo,
              }),
        })),
      };
      return client.batchStartViewerSessionRevocation(body);
    },
  }),
  defineTool({
    name: "CreateChannel",
    description: "Creates a new channel and an associated stream key to start streaming.",
    method: "POST",
    path: "/CreateChannel",
    inputSchema: z.object({
      authorized: z
        .boolean()
        .describe("Whether the channel is private (enabled for playback authorization).")
        .optional(),
      insecureIngest: z
        .boolean()
        .describe("Whether the channel allows insecure RTMP ingest.")
        .optional(),
      latencyMode: latencyModeSchema.optional(),
      name: channelNameSchema.optional(),
      preset: presetSchema.optional(),
      recordingConfigurationArn: recordingConfigurationArnSchema.optional(),
      tags: tagMapSchema.optional(),
      type: channelTypeSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateChannelRequest = {};
      if (input.authorized !== undefined) body.authorized = input.authorized;
      if (input.insecureIngest !== undefined) body.insecureIngest = input.insecureIngest;
      if (input.latencyMode !== undefined) body.latencyMode = input.latencyMode;
      if (input.name !== undefined) body.name = input.name;
      if (input.preset !== undefined) body.preset = input.preset;
      if (input.recordingConfigurationArn !== undefined) {
        body.recordingConfigurationArn = input.recordingConfigurationArn;
      }
      if (input.tags !== undefined) body.tags = input.tags;
      if (input.type !== undefined) body.type = input.type;
      return client.createChannel(body);
    },
  }),
  defineTool({
    name: "CreateRecordingConfiguration",
    description: "Creates a new recording configuration, used to enable recording to Amazon S3.",
    method: "POST",
    path: "/CreateRecordingConfiguration",
    inputSchema: z.object({
      destinationConfiguration: destinationConfigurationSchema,
      name: channelNameSchema.describe("Recording-configuration name.").optional(),
      recordingReconnectWindowSeconds: z
        .number()
        .int()
        .min(0)
        .max(300)
        .describe("Reconnect window in seconds; reconnects inside it merge into one broadcast.")
        .optional(),
      renditionConfiguration: renditionConfigurationSchema.optional(),
      tags: tagMapSchema.optional(),
      thumbnailConfiguration: thumbnailConfigurationSchema.optional(),
    }),
    handler: (input, client) => {
      const destination: DestinationConfiguration = input.destinationConfiguration.s3
        ? { s3: { bucketName: input.destinationConfiguration.s3.bucketName } }
        : {};
      const body: CreateRecordingConfigurationRequest = {
        destinationConfiguration: destination,
      };
      if (input.name !== undefined) body.name = input.name;
      if (input.recordingReconnectWindowSeconds !== undefined) {
        body.recordingReconnectWindowSeconds = input.recordingReconnectWindowSeconds;
      }
      if (input.renditionConfiguration !== undefined) {
        body.renditionConfiguration = input.renditionConfiguration;
      }
      if (input.tags !== undefined) body.tags = input.tags;
      if (input.thumbnailConfiguration !== undefined) {
        body.thumbnailConfiguration = input.thumbnailConfiguration;
      }
      return client.createRecordingConfiguration(body);
    },
  }),
  defineTool({
    name: "CreateStreamKey",
    description: "Creates a stream key, used to initiate a stream, for the specified channel ARN.",
    method: "POST",
    path: "/CreateStreamKey",
    inputSchema: z.object({ channelArn: channelArnSchema, tags: tagMapSchema.optional() }),
    handler: (input, client) => {
      const body: CreateStreamKeyRequest = { channelArn: input.channelArn };
      if (input.tags !== undefined) body.tags = input.tags;
      return client.createStreamKey(body);
    },
  }),
  defineTool({
    name: "DeleteChannel",
    description: "Deletes the specified channel and its associated stream keys.",
    method: "POST",
    path: "/DeleteChannel",
    inputSchema: z.object({ arn: arnSchema.describe("ARN of the channel to be deleted.") }),
    handler: (input, client) => client.deleteChannel({ arn: input.arn }),
  }),
  defineTool({
    name: "DeletePlaybackKeyPair",
    description: "Deletes a specified playback authorization key pair.",
    method: "POST",
    path: "/DeletePlaybackKeyPair",
    inputSchema: z.object({ arn: arnSchema.describe("ARN of the key pair to be deleted.") }),
    handler: (input, client) => client.deletePlaybackKeyPair({ arn: input.arn }),
  }),
  defineTool({
    name: "DeleteRecordingConfiguration",
    description: "Deletes the recording configuration for the specified ARN.",
    method: "POST",
    path: "/DeleteRecordingConfiguration",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the recording configuration to be deleted."),
    }),
    handler: (input, client) => client.deleteRecordingConfiguration({ arn: input.arn }),
  }),
  defineTool({
    name: "DeleteStreamKey",
    description: "Deletes the stream key for the specified ARN, so it can no longer be used to stream.",
    method: "POST",
    path: "/DeleteStreamKey",
    inputSchema: z.object({ arn: arnSchema.describe("ARN of the stream key to be deleted.") }),
    handler: (input, client) => client.deleteStreamKey({ arn: input.arn }),
  }),
  defineTool({
    name: "GetChannel",
    description: "Gets the channel configuration for the specified channel ARN.",
    method: "POST",
    path: "/GetChannel",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the channel for which the configuration is retrieved."),
    }),
    handler: (input, client) => client.getChannel({ arn: input.arn }),
  }),
  defineTool({
    name: "GetPlaybackKeyPair",
    description: "Gets a specified playback authorization key pair and returns its ARN and fingerprint.",
    method: "POST",
    path: "/GetPlaybackKeyPair",
    inputSchema: z.object({ arn: arnSchema.describe("ARN of the key pair to be returned.") }),
    handler: (input, client) => client.getPlaybackKeyPair({ arn: input.arn }),
  }),
  defineTool({
    name: "GetRecordingConfiguration",
    description: "Gets the recording configuration for the specified ARN.",
    method: "POST",
    path: "/GetRecordingConfiguration",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the recording configuration to be retrieved."),
    }),
    handler: (input, client) => client.getRecordingConfiguration({ arn: input.arn }),
  }),
  defineTool({
    name: "GetStream",
    description: "Gets information about the active (live) stream on a specified channel.",
    method: "POST",
    path: "/GetStream",
    inputSchema: z.object({
      channelArn: channelArnSchema.describe("Channel ARN for the stream to be accessed."),
    }),
    handler: (input, client) => client.getStream({ channelArn: input.channelArn }),
  }),
  defineTool({
    name: "GetStreamKey",
    description: "Gets stream-key information for a specified ARN.",
    method: "POST",
    path: "/GetStreamKey",
    inputSchema: z.object({ arn: arnSchema.describe("ARN for the stream key to be retrieved.") }),
    handler: (input, client) => client.getStreamKey({ arn: input.arn }),
  }),
  defineTool({
    name: "GetStreamSession",
    description: "Gets metadata on a specified stream.",
    method: "POST",
    path: "/GetStreamSession",
    inputSchema: z.object({
      channelArn: channelArnSchema.describe("ARN of the channel resource."),
      streamId: z
        .string()
        .min(26)
        .max(26)
        .regex(/^st-[a-zA-Z0-9]+$/)
        .describe("Unique identifier of a live or previous stream; defaults to the most recent.")
        .optional(),
    }),
    handler: (input, client) => {
      const body: GetStreamSessionRequest = { channelArn: input.channelArn };
      if (input.streamId !== undefined) body.streamId = input.streamId;
      return client.getStreamSession(body);
    },
  }),
  defineTool({
    name: "ImportPlaybackKeyPair",
    description: "Imports the public portion of a new key pair and returns its ARN and fingerprint.",
    method: "POST",
    path: "/ImportPlaybackKeyPair",
    inputSchema: z.object({
      name: channelNameSchema.describe("Playback-key-pair name.").optional(),
      publicKeyMaterial: z
        .string()
        .min(1)
        .describe("The public portion of a customer-generated key pair."),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ImportPlaybackKeyPairRequest = { publicKeyMaterial: input.publicKeyMaterial };
      if (input.name !== undefined) body.name = input.name;
      if (input.tags !== undefined) body.tags = input.tags;
      return client.importPlaybackKeyPair(body);
    },
  }),
  defineTool({
    name: "ListChannels",
    description: "Gets summary information about all channels in your account.",
    method: "POST",
    path: "/ListChannels",
    inputSchema: z.object({
      filterByName: channelNameSchema.optional(),
      filterByRecordingConfigurationArn: recordingConfigurationArnSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListChannelsRequest = {};
      if (input.filterByName !== undefined) body.filterByName = input.filterByName;
      if (input.filterByRecordingConfigurationArn !== undefined) {
        body.filterByRecordingConfigurationArn = input.filterByRecordingConfigurationArn;
      }
      if (input.maxResults !== undefined) body.maxResults = input.maxResults;
      if (input.nextToken !== undefined) body.nextToken = input.nextToken;
      return client.listChannels(body);
    },
  }),
  defineTool({
    name: "ListPlaybackKeyPairs",
    description: "Gets summary information about playback key pairs.",
    method: "POST",
    path: "/ListPlaybackKeyPairs",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListPlaybackKeyPairsRequest = {};
      if (input.maxResults !== undefined) body.maxResults = input.maxResults;
      if (input.nextToken !== undefined) body.nextToken = input.nextToken;
      return client.listPlaybackKeyPairs(body);
    },
  }),
  defineTool({
    name: "ListRecordingConfigurations",
    description: "Gets summary information about all recording configurations in your account.",
    method: "POST",
    path: "/ListRecordingConfigurations",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListRecordingConfigurationsRequest = {};
      if (input.maxResults !== undefined) body.maxResults = input.maxResults;
      if (input.nextToken !== undefined) body.nextToken = input.nextToken;
      return client.listRecordingConfigurations(body);
    },
  }),
  defineTool({
    name: "ListStreamKeys",
    description: "Gets summary information about stream keys for the specified channel.",
    method: "POST",
    path: "/ListStreamKeys",
    inputSchema: z.object({
      channelArn: channelArnSchema.describe("Channel ARN used to filter the list."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListStreamKeysRequest = { channelArn: input.channelArn };
      if (input.maxResults !== undefined) body.maxResults = input.maxResults;
      if (input.nextToken !== undefined) body.nextToken = input.nextToken;
      return client.listStreamKeys(body);
    },
  }),
  defineTool({
    name: "ListStreamSessions",
    description: "Gets a summary of current and previous streams for a specified channel.",
    method: "POST",
    path: "/ListStreamSessions",
    inputSchema: z.object({
      channelArn: channelArnSchema.describe("Channel ARN used to filter the list."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListStreamSessionsRequest = { channelArn: input.channelArn };
      if (input.maxResults !== undefined) body.maxResults = input.maxResults;
      if (input.nextToken !== undefined) body.nextToken = input.nextToken;
      return client.listStreamSessions(body);
    },
  }),
  defineTool({
    name: "ListStreams",
    description: "Gets summary information about live streams in your account.",
    method: "POST",
    path: "/ListStreams",
    inputSchema: z.object({
      filterBy: z
        .object({ health: z.enum(["HEALTHY", "STARVING", "UNKNOWN"]).optional() })
        .describe("Object specifying the stream attribute on which to filter.")
        .optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: ListStreamsRequest = {};
      if (input.filterBy !== undefined) body.filterBy = input.filterBy;
      if (input.maxResults !== undefined) body.maxResults = input.maxResults;
      if (input.nextToken !== undefined) body.nextToken = input.nextToken;
      return client.listStreams(body);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets information about Amazon Web Services tags for the specified ARN.",
    method: "GET",
    path: tagsPath,
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or updates tags for the Amazon Web Services resource with the specified ARN.",
    method: "POST",
    path: tagsPath,
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tags: tagMapSchema.describe("Array of tags to be added or updated."),
    }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.resourceArn, body);
    },
  }),
  defineTool({
    name: "PutMetadata",
    description: "Inserts metadata into the active stream of the specified channel.",
    method: "POST",
    path: "/PutMetadata",
    inputSchema: z.object({
      channelArn: channelArnSchema.describe("ARN of the channel with an active stream."),
      metadata: z.string().min(1).describe("Metadata to insert into the stream, max 1 KB."),
    }),
    handler: (input, client) => {
      const body: PutMetadataRequest = {
        channelArn: input.channelArn,
        metadata: input.metadata,
      };
      return client.putMetadata(body);
    },
  }),
  defineTool({
    name: "StartViewerSessionRevocation",
    description: "Starts revoking the viewer session for a channel ARN and viewer ID pair.",
    method: "POST",
    path: "/StartViewerSessionRevocation",
    inputSchema: z.object({
      channelArn: channelArnSchema,
      viewerId: viewerIdSchema,
      viewerSessionVersionsLessThanOrEqualTo: z
        .number()
        .int()
        .min(0)
        .describe("Revoke all viewer session versions less than or equal to this one.")
        .optional(),
    }),
    handler: (input, client) => {
      const body: StartViewerSessionRevocationRequest = {
        channelArn: input.channelArn,
        viewerId: input.viewerId,
      };
      if (input.viewerSessionVersionsLessThanOrEqualTo !== undefined) {
        body.viewerSessionVersionsLessThanOrEqualTo =
          input.viewerSessionVersionsLessThanOrEqualTo;
      }
      return client.startViewerSessionRevocation(body);
    },
  }),
  defineTool({
    name: "StopStream",
    description: "Disconnects the incoming RTMPS stream for the specified channel.",
    method: "POST",
    path: "/StopStream",
    inputSchema: z.object({
      channelArn: channelArnSchema.describe("ARN of the channel whose stream is stopped."),
    }),
    handler: (input, client) => client.stopStream({ channelArn: input.channelArn }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from the resource with the specified ARN.",
    method: "DELETE",
    path: `${tagsPath}#tagKeys`,
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(50)
        .describe("Array of tag keys to be removed."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, { tagKeys: input.tagKeys }),
  }),
  defineTool({
    name: "UpdateChannel",
    description: "Updates a channel's configuration.",
    method: "POST",
    path: "/UpdateChannel",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the channel to be updated."),
      authorized: z.boolean().describe("Whether the channel is private.").optional(),
      insecureIngest: z
        .boolean()
        .describe("Whether the channel allows insecure RTMP ingest.")
        .optional(),
      latencyMode: latencyModeSchema.optional(),
      name: channelNameSchema.optional(),
      preset: presetSchema.optional(),
      recordingConfigurationArn: recordingConfigurationArnSchema.optional(),
      type: channelTypeSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateChannelRequest = { arn: input.arn };
      if (input.authorized !== undefined) body.authorized = input.authorized;
      if (input.insecureIngest !== undefined) body.insecureIngest = input.insecureIngest;
      if (input.latencyMode !== undefined) body.latencyMode = input.latencyMode;
      if (input.name !== undefined) body.name = input.name;
      if (input.preset !== undefined) body.preset = input.preset;
      if (input.recordingConfigurationArn !== undefined) {
        body.recordingConfigurationArn = input.recordingConfigurationArn;
      }
      if (input.type !== undefined) body.type = input.type;
      return client.updateChannel(body);
    },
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
  client?: IvsClient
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
