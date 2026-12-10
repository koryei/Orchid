/**
 * Semantic MCP server for the Amazon Chime SDK Media Pipelines API
 * (2021-07-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MediaPipelinesClient,
  type JsonObject,
  type PaginationOptions,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateMediaInsightsPipelineStatusRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn[/:\-_.a-zA-Z0-9]+$/)
  .describe("Amazon Resource Name of a media pipeline resource.");

const guidSchema = z
  .string()
  .length(36)
  .regex(/[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}/)
  .describe("Media pipeline ID (UUID).");

const identifierSchema = z
  .string()
  .max(1024)
  .regex(/.*\S.*/)
  .describe("Resource identifier: the ID, name or ARN of the pipeline resource.");

const paginationShape = {
  "next-token": z
    .string()
    .max(4096)
    .optional()
    .describe("Token used to retrieve the next page of results."),
  "max-results": z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results to return, between 1 and 100."),
  MaxResults: z.string().optional().describe("Pagination limit."),
  NextToken: z.string().optional().describe("Pagination token."),
};

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key half of a tag."),
    Value: z.string().min(0).max(256).describe("The value half of a tag."),
  })
  .describe("A key/value pair that grants users access to meeting resources.");

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(200)
  .describe("The tags associated with the media pipeline.");

const clientRequestTokenSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/[-_a-zA-Z0-9]*/)
  .optional()
  .describe("Idempotency token for the request.");

const jsonObjectSchema = z.record(z.unknown());

const mediaCapturePipelineBodySchema = z
  .object({
    SourceType: z
      .enum(["ChimeSdkMeeting"])
      .describe("Source type; only ChimeSdkMeeting is supported."),
    SourceArn: z.string().min(1).max(1024).describe("ARN of the source meeting resource."),
    SinkType: z.enum(["S3Bucket"]).describe("Destination type; must be S3Bucket."),
    SinkArn: z.string().min(1).max(1024).describe("ARN of the sink resource."),
    ClientRequestToken: clientRequestTokenSchema,
    ChimeSdkMeetingConfiguration: jsonObjectSchema
      .optional()
      .describe("Configuration of the Amazon Chime SDK meeting for the pipeline."),
    Tags: tagListSchema.optional(),
  })
  .describe("Request body for CreateMediaCapturePipeline.");

const mediaConcatenationPipelineBodySchema = z
  .object({
    Sources: z
      .array(jsonObjectSchema)
      .min(1)
      .max(1)
      .describe("The sources for the media concatenation pipeline."),
    Sinks: z
      .array(jsonObjectSchema)
      .min(1)
      .max(1)
      .describe("The data sinks for the media concatenation pipeline."),
    ClientRequestToken: clientRequestTokenSchema,
    Tags: tagListSchema.optional(),
  })
  .describe("Request body for CreateMediaConcatenationPipeline.");

const mediaInsightsPipelineBodySchema = z
  .object({
    MediaInsightsPipelineConfigurationArn: z
      .string()
      .min(1)
      .max(1024)
      .describe("The ARN of the pipeline's configuration."),
    KinesisVideoStreamSourceRuntimeConfiguration: jsonObjectSchema.optional(),
    MediaInsightsRuntimeMetadata: z.record(z.string()).optional(),
    KinesisVideoStreamRecordingSourceRuntimeConfiguration: jsonObjectSchema.optional(),
    S3RecordingSinkRuntimeConfiguration: jsonObjectSchema.optional(),
    Tags: tagListSchema.optional(),
    ClientRequestToken: clientRequestTokenSchema,
  })
  .describe("Request body for CreateMediaInsightsPipeline.");

const mediaInsightsPipelineConfigurationBodySchema = z
  .object({
    MediaInsightsPipelineConfigurationName: z
      .string()
      .min(2)
      .max(64)
      .regex(/^[0-9a-zA-Z._-]+/)
      .describe("The name of the media insights pipeline configuration."),
    ResourceAccessRoleArn: z
      .string()
      .min(1)
      .max(1024)
      .describe("The ARN of the role used to access Amazon Web Services resources."),
    RealTimeAlertConfiguration: jsonObjectSchema
      .optional()
      .describe("The configuration settings for real-time alerts."),
    Elements: z
      .array(jsonObjectSchema)
      .describe("The elements in the request, such as a Transcribe processor or a sink."),
    Tags: tagListSchema.optional(),
    ClientRequestToken: clientRequestTokenSchema,
  })
  .describe("Request body for CreateMediaInsightsPipelineConfiguration.");

const mediaLiveConnectorPipelineBodySchema = z
  .object({
    Sources: z
      .array(jsonObjectSchema)
      .min(1)
      .max(1)
      .describe("The media live connector pipeline's data sources."),
    Sinks: z
      .array(jsonObjectSchema)
      .min(1)
      .max(1)
      .describe("The media live connector pipeline's data sinks."),
    ClientRequestToken: clientRequestTokenSchema,
    Tags: tagListSchema.optional(),
  })
  .describe("Request body for CreateMediaLiveConnectorPipeline.");

const updateMediaInsightsPipelineConfigurationBodySchema = z
  .object({
    ResourceAccessRoleArn: z
      .string()
      .min(1)
      .max(1024)
      .describe("The ARN of the role used to access Amazon Web Services resources."),
    RealTimeAlertConfiguration: jsonObjectSchema.optional(),
    Elements: z.array(jsonObjectSchema).describe("The elements in the request."),
  })
  .describe("Request body for UpdateMediaInsightsPipelineConfiguration.");

const paginationSchema = z.object(paginationShape);

type PaginationInput = z.infer<typeof paginationSchema>;

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MediaPipelinesClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaPipelinesClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MediaPipelinesClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: MediaPipelinesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaPipelinesClient {
  if (sharedClient === null) {
    sharedClient = new MediaPipelinesClient();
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
    handler: (input: unknown, client?: MediaPipelinesClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

function pageOptions(input: PaginationInput): PaginationOptions {
  return {
    "next-token": input["next-token"],
    "max-results": input["max-results"],
    MaxResults: input.MaxResults,
    NextToken: input.NextToken,
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateMediaCapturePipeline",
    description: "Creates a media capture pipeline that records a Chime SDK meeting to S3.",
    method: "POST",
    path: "/sdk-media-capture-pipelines",
    inputSchema: mediaCapturePipelineBodySchema,
    handler: (input, client) => client.createMediaCapturePipeline(input as JsonObject),
  }),
  defineTool({
    name: "ListMediaCapturePipelines",
    description: "Returns a paginated list of media capture pipelines.",
    method: "GET",
    path: "/sdk-media-capture-pipelines",
    inputSchema: paginationSchema,
    handler: (input, client) => client.listMediaCapturePipelines(pageOptions(input)),
  }),
  defineTool({
    name: "CreateMediaConcatenationPipeline",
    description: "Creates a media concatenation pipeline combining audio and video sources.",
    method: "POST",
    path: "/sdk-media-concatenation-pipelines",
    inputSchema: mediaConcatenationPipelineBodySchema,
    handler: (input, client) => client.createMediaConcatenationPipeline(input as JsonObject),
  }),
  defineTool({
    name: "CreateMediaInsightsPipeline",
    description: "Creates a media insights pipeline that streams call analytics data.",
    method: "POST",
    path: "/media-insights-pipelines",
    inputSchema: mediaInsightsPipelineBodySchema,
    handler: (input, client) => client.createMediaInsightsPipeline(input as JsonObject),
  }),
  defineTool({
    name: "CreateMediaInsightsPipelineConfiguration",
    description: "Creates the static configuration used by media insights pipelines.",
    method: "POST",
    path: "/media-insights-pipeline-configurations",
    inputSchema: mediaInsightsPipelineConfigurationBodySchema,
    handler: (input, client) =>
      client.createMediaInsightsPipelineConfiguration(input as JsonObject),
  }),
  defineTool({
    name: "ListMediaInsightsPipelineConfigurations",
    description: "Lists the available media insights pipeline configurations.",
    method: "GET",
    path: "/media-insights-pipeline-configurations",
    inputSchema: paginationSchema,
    handler: (input, client) =>
      client.listMediaInsightsPipelineConfigurations(pageOptions(input)),
  }),
  defineTool({
    name: "CreateMediaLiveConnectorPipeline",
    description: "Creates a media live connector pipeline in an Amazon Chime SDK meeting.",
    method: "POST",
    path: "/sdk-media-live-connector-pipelines",
    inputSchema: mediaLiveConnectorPipelineBodySchema,
    handler: (input, client) => client.createMediaLiveConnectorPipeline(input as JsonObject),
  }),
  defineTool({
    name: "DeleteMediaCapturePipeline",
    description: "Deletes the specified media capture pipeline.",
    method: "DELETE",
    path: "/sdk-media-capture-pipelines/{mediaPipelineId}",
    inputSchema: z.object({ mediaPipelineId: guidSchema }),
    handler: (input, client) => client.deleteMediaCapturePipeline(input.mediaPipelineId),
  }),
  defineTool({
    name: "GetMediaCapturePipeline",
    description: "Gets an existing media capture pipeline by ID.",
    method: "GET",
    path: "/sdk-media-capture-pipelines/{mediaPipelineId}",
    inputSchema: z.object({ mediaPipelineId: guidSchema }),
    handler: (input, client) => client.getMediaCapturePipeline(input.mediaPipelineId),
  }),
  defineTool({
    name: "DeleteMediaInsightsPipelineConfiguration",
    description: "Deletes the specified media insights pipeline configuration.",
    method: "DELETE",
    path: "/media-insights-pipeline-configurations/{identifier}",
    inputSchema: z.object({ identifier: identifierSchema }),
    handler: (input, client) =>
      client.deleteMediaInsightsPipelineConfiguration(input.identifier),
  }),
  defineTool({
    name: "GetMediaInsightsPipelineConfiguration",
    description: "Gets the configuration settings for a media insights pipeline.",
    method: "GET",
    path: "/media-insights-pipeline-configurations/{identifier}",
    inputSchema: z.object({ identifier: identifierSchema }),
    handler: (input, client) => client.getMediaInsightsPipelineConfiguration(input.identifier),
  }),
  defineTool({
    name: "UpdateMediaInsightsPipelineConfiguration",
    description: "Updates a media insights pipeline's configuration settings.",
    method: "PUT",
    path: "/media-insights-pipeline-configurations/{identifier}",
    inputSchema: z.object({
      identifier: identifierSchema,
      body: updateMediaInsightsPipelineConfigurationBodySchema,
    }),
    handler: (input, client) =>
      client.updateMediaInsightsPipelineConfiguration(
        input.identifier,
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "DeleteMediaPipeline",
    description: "Deletes the specified media pipeline.",
    method: "DELETE",
    path: "/sdk-media-pipelines/{mediaPipelineId}",
    inputSchema: z.object({ mediaPipelineId: guidSchema }),
    handler: (input, client) => client.deleteMediaPipeline(input.mediaPipelineId),
  }),
  defineTool({
    name: "GetMediaPipeline",
    description: "Gets an existing media pipeline by ID.",
    method: "GET",
    path: "/sdk-media-pipelines/{mediaPipelineId}",
    inputSchema: z.object({ mediaPipelineId: guidSchema }),
    handler: (input, client) => client.getMediaPipeline(input.mediaPipelineId),
  }),
  defineTool({
    name: "ListMediaPipelines",
    description: "Returns a paginated list of media pipelines.",
    method: "GET",
    path: "/sdk-media-pipelines",
    inputSchema: paginationSchema,
    handler: (input, client) => client.listMediaPipelines(pageOptions(input)),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags available for a media pipeline.",
    method: "GET",
    path: "/tags#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.arn),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags the specified media pipeline resource.",
    method: "POST",
    path: "/tags#operation=tag-resource",
    inputSchema: z.object({
      ResourceARN: arnSchema,
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from the specified media pipeline resource.",
    method: "POST",
    path: "/tags#operation=untag-resource",
    inputSchema: z.object({
      ResourceARN: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(200),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateMediaInsightsPipelineStatus",
    description: "Pauses or resumes a media insights pipeline.",
    method: "PUT",
    path: "/media-insights-pipeline-status/{identifier}",
    inputSchema: z.object({
      identifier: identifierSchema,
      UpdateStatus: z.enum(["Pause", "Resume"]).describe("The requested status."),
    }),
    handler: (input, client) =>
      client.updateMediaInsightsPipelineStatus(input.identifier, {
        UpdateStatus: input.UpdateStatus,
      } as UpdateMediaInsightsPipelineStatusRequest),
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
  client?: MediaPipelinesClient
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
