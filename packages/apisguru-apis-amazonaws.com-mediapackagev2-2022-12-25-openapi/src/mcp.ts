/**
 * Semantic MCP server for the AWS Elemental MediaPackage v2 API (2022-12-25).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { MediaPackageClient, type JsonObject } from "./client";

const resourceNameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]+$/)
  .min(1)
  .max(256)
  .describe("Resource name; letters, digits, underscore and hyphen only (1-256 chars).");

const resourceArnSchema = z
  .string()
  .regex(/^arn:[^:]+:[^:]+:[^:]*:[^:]*:.+$/)
  .describe("ARN of the resource, e.g. arn:aws:mediapackagev2:us-east-1:123456789012:channelGroup/cg.");

const tokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return (1-100).");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Idempotency token; retries with the same token return the original result.");

const descriptionSchema = z
  .string()
  .max(1024)
  .describe("Free-form descriptive text used to identify the resource.");

const containerTypeSchema = z
  .enum(["TS", "CMAF"])
  .describe("Container file format: transport stream (TS) or fragmented MP4 (CMAF).");

const tagMapSchema = z
  .record(z.string(), z.string())
  .describe("Map of tag key to tag value.");

const jsonObjectSchema: z.ZodType<JsonObject> = z
  .record(z.string(), z.unknown())
  .describe("Free-form JSON object passed through to the service.");

const segmentSchema = jsonObjectSchema.describe(
  "Segment configuration: SegmentDurationSeconds, SegmentName, Scte, Encryption and related options."
);

const hlsManifestsSchema = z
  .array(jsonObjectSchema)
  .describe("HLS manifest configurations (ManifestName, ChildManifestName, ManifestWindowSeconds, ...).");

const lowLatencyHlsManifestsSchema = z
  .array(jsonObjectSchema)
  .describe("Low-latency HLS manifest configurations.");

const startoverWindowSchema = z
  .number()
  .int()
  .min(60)
  .max(1209600)
  .describe("Start-over window in seconds (60-1209600).");

const policySchema = z
  .string()
  .min(1)
  .max(6144)
  .describe("IAM policy document to attach to the resource.");

const tagKeysSchema = z
  .array(z.string().min(1))
  .min(1)
  .describe("Tag keys to remove from the resource.");

const channelGroupParams = { channelGroupName: resourceNameSchema };
const channelParams = { channelGroupName: resourceNameSchema, channelName: resourceNameSchema };
const originEndpointParams = { ...channelParams, originEndpointName: resourceNameSchema };
const paginationParams = { maxResults: maxResultsSchema.optional(), nextToken: tokenSchema.optional() };

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaPackageClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MediaPackageClient) => Promise<unknown>;
}

let sharedClient: MediaPackageClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaPackageClient {
  if (sharedClient === null) {
    sharedClient = new MediaPackageClient();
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
    handler: (input: unknown, client?: MediaPackageClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateChannel",
    description: "Creates a channel in a channel group so MediaPackage can receive live content.",
    method: "POST",
    path: "/channelGroup/{ChannelGroupName}/channel",
    inputSchema: z.object({
      ...channelGroupParams,
      channelName: resourceNameSchema,
      description: descriptionSchema.optional(),
      tags: tagMapSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createChannel(input),
  }),
  defineTool({
    name: "ListChannels",
    description: "Lists the channels configured in a channel group.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel",
    inputSchema: z.object({ ...channelGroupParams, ...paginationParams }),
    handler: (input, client) => client.listChannels(input),
  }),
  defineTool({
    name: "CreateChannelGroup",
    description: "Creates a channel group, the top-level container for channels and origin endpoints.",
    method: "POST",
    path: "/channelGroup",
    inputSchema: z.object({
      channelGroupName: resourceNameSchema,
      description: descriptionSchema.optional(),
      tags: tagMapSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createChannelGroup(input),
  }),
  defineTool({
    name: "ListChannelGroups",
    description: "Lists the channel groups configured in the account and region.",
    method: "GET",
    path: "/channelGroup",
    inputSchema: z.object({ ...paginationParams }),
    handler: (input, client) => client.listChannelGroups(input),
  }),
  defineTool({
    name: "CreateOriginEndpoint",
    description: "Creates an origin endpoint, the playable output of a channel.",
    method: "POST",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint",
    inputSchema: z.object({
      ...channelParams,
      originEndpointName: resourceNameSchema,
      containerType: containerTypeSchema,
      segment: segmentSchema.optional(),
      description: descriptionSchema.optional(),
      startoverWindowSeconds: startoverWindowSchema.optional(),
      hlsManifests: hlsManifestsSchema.optional(),
      lowLatencyHlsManifests: lowLatencyHlsManifestsSchema.optional(),
      tags: tagMapSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createOriginEndpoint(input),
  }),
  defineTool({
    name: "ListOriginEndpoints",
    description: "Lists the origin endpoints of a channel.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint",
    inputSchema: z.object({ ...channelParams, ...paginationParams }),
    handler: (input, client) => client.listOriginEndpoints(input),
  }),
  defineTool({
    name: "DeleteChannel",
    description: "Deletes a channel; its origin endpoints must be deleted first.",
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
    inputSchema: z.object({ ...channelParams }),
    handler: (input, client) => client.deleteChannel(input),
  }),
  defineTool({
    name: "GetChannel",
    description: "Retrieves one channel including its ingest endpoints.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
    inputSchema: z.object({ ...channelParams }),
    handler: (input, client) => client.getChannel(input),
  }),
  defineTool({
    name: "UpdateChannel",
    description: "Updates the description of a channel.",
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
    inputSchema: z.object({ ...channelParams, description: descriptionSchema.optional() }),
    handler: (input, client) => client.updateChannel(input),
  }),
  defineTool({
    name: "DeleteChannelGroup",
    description: "Deletes a channel group; its channels and origin endpoints must be deleted first.",
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}",
    inputSchema: z.object({ ...channelGroupParams }),
    handler: (input, client) => client.deleteChannelGroup(input),
  }),
  defineTool({
    name: "GetChannelGroup",
    description: "Retrieves one channel group including its egress domain.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}",
    inputSchema: z.object({ ...channelGroupParams }),
    handler: (input, client) => client.getChannelGroup(input),
  }),
  defineTool({
    name: "UpdateChannelGroup",
    description: "Updates the description of a channel group.",
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}",
    inputSchema: z.object({ ...channelGroupParams, description: descriptionSchema.optional() }),
    handler: (input, client) => client.updateChannelGroup(input),
  }),
  defineTool({
    name: "DeleteChannelPolicy",
    description: "Deletes the IAM policy attached to a channel.",
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
    inputSchema: z.object({ ...channelParams }),
    handler: (input, client) => client.deleteChannelPolicy(input),
  }),
  defineTool({
    name: "GetChannelPolicy",
    description: "Retrieves the IAM policy attached to a channel.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
    inputSchema: z.object({ ...channelParams }),
    handler: (input, client) => client.getChannelPolicy(input),
  }),
  defineTool({
    name: "PutChannelPolicy",
    description: "Attaches an IAM policy to a channel.",
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
    inputSchema: z.object({ ...channelParams, policy: policySchema }),
    handler: (input, client) => client.putChannelPolicy(input),
  }),
  defineTool({
    name: "DeleteOriginEndpoint",
    description: "Deletes an origin endpoint so it stops serving playback requests.",
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
    inputSchema: z.object({ ...originEndpointParams }),
    handler: (input, client) => client.deleteOriginEndpoint(input),
  }),
  defineTool({
    name: "GetOriginEndpoint",
    description: "Retrieves one origin endpoint including its playback URLs.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
    inputSchema: z.object({ ...originEndpointParams }),
    handler: (input, client) => client.getOriginEndpoint(input),
  }),
  defineTool({
    name: "UpdateOriginEndpoint",
    description: "Updates the packaging preferences of an origin endpoint.",
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
    inputSchema: z.object({
      ...originEndpointParams,
      containerType: containerTypeSchema,
      segment: segmentSchema.optional(),
      description: descriptionSchema.optional(),
      startoverWindowSeconds: startoverWindowSchema.optional(),
      hlsManifests: hlsManifestsSchema.optional(),
      lowLatencyHlsManifests: lowLatencyHlsManifestsSchema.optional(),
    }),
    handler: (input, client) => client.updateOriginEndpoint(input),
  }),
  defineTool({
    name: "DeleteOriginEndpointPolicy",
    description: "Deletes the IAM policy attached to an origin endpoint.",
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
    inputSchema: z.object({ ...originEndpointParams }),
    handler: (input, client) => client.deleteOriginEndpointPolicy(input),
  }),
  defineTool({
    name: "GetOriginEndpointPolicy",
    description: "Retrieves the IAM policy attached to an origin endpoint.",
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
    inputSchema: z.object({ ...originEndpointParams }),
    handler: (input, client) => client.getOriginEndpointPolicy(input),
  }),
  defineTool({
    name: "PutOriginEndpointPolicy",
    description: "Attaches an IAM policy to an origin endpoint.",
    method: "POST",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
    inputSchema: z.object({ ...originEndpointParams, policy: policySchema }),
    handler: (input, client) => client.putOriginEndpointPolicy(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a MediaPackage resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to a MediaPackage resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a MediaPackage resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input),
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
  client?: MediaPackageClient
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
