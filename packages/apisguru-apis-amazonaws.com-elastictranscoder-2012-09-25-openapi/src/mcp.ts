/**
 * Semantic MCP server for the Amazon Elastic Transcoder API (2012-09-25).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  ElasticTranscoderClient,
  type Id,
  type JsonObject,
  type Notifications,
  type Permission,
  type PipelineOutputConfig,
} from "./client";

const idSchema = z
  .string()
  .regex(/^\d{13}-\w{6}$/)
  .describe("Elastic Transcoder resource identifier, e.g. 1620665862771-gcwvn7.");

const nameSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("Resource name; uniqueness is recommended but not enforced.");

const bucketSchema = z
  .string()
  .regex(/^(\w|\.|-){1,255}$/)
  .describe("Amazon S3 bucket name.");

const roleSchema = z
  .string()
  .regex(/^arn:aws:iam::\w{12}:role\/.+$/)
  .describe("IAM role ARN, e.g. arn:aws:iam::123456789012:role/TranscoderRole.");

const kmsKeySchema = z.string().max(255).describe("AWS KMS key ARN or alias.");

const pageTokenSchema = z
  .string()
  .regex(/^\d{13}-\w{6}$/)
  .describe("Pagination token returned by a previous truncated response.");

const ascendingSchema = z
  .enum(["true", "false"])
  .describe("true for chronological order, false for reverse chronological order.");

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Free-form JSON object whose fields are defined by the Elastic Transcoder API.");

const notificationsSchema = z
  .object({
    Progressing: z.string().optional().describe("Topic notified when the job starts."),
    Completed: z.string().optional().describe("Topic notified when the job finishes."),
    Warning: z.string().optional().describe("Topic notified on a warning condition."),
    Error: z.string().optional().describe("Topic notified on an error condition."),
  })
  .describe("Amazon SNS topics notified about job status.");

const permissionSchema = z
  .object({
    GranteeType: z
      .enum(["Canonical", "Email", "Group"])
      .optional()
      .describe("Type of value carried by Grantee."),
    Grantee: z.string().min(1).max(255).optional().describe("AWS user or group granted access."),
    Access: z
      .array(z.enum(["FullControl", "Read", "ReadAcp", "WriteAcp"]))
      .optional()
      .describe("Permissions granted to the grantee."),
  })
  .describe("One S3 permission grant.");

const outputConfigSchema = z
  .object({
    Bucket: bucketSchema.optional(),
    StorageClass: z.enum(["Standard", "ReducedRedundancy"]).optional(),
    Permissions: z.array(permissionSchema).max(30).optional(),
  })
  .describe("Output bucket configuration for a pipeline.");

const listQueryShape = {
  Ascending: ascendingSchema.optional(),
  PageToken: pageTokenSchema.optional(),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ElasticTranscoderClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ElasticTranscoderClient
  ) => Promise<unknown>;
}

let sharedClient: ElasticTranscoderClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ElasticTranscoderClient {
  if (sharedClient === null) {
    sharedClient = new ElasticTranscoderClient();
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
    handler: (input: unknown, client?: ElasticTranscoderClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelJob",
    description:
      "Cancels an unfinished job that still has the Submitted status; completed or progressing jobs cannot be cancelled.",
    method: "DELETE",
    path: "/2012-09-25/jobs/{Id}",
    inputSchema: z.object({ id: idSchema.describe("Identifier of the job to cancel.") }),
    handler: (input, client) => client.cancelJob(input.id),
  }),
  defineTool({
    name: "ReadJob",
    description: "Returns detailed information about a transcoding job.",
    method: "GET",
    path: "/2012-09-25/jobs/{Id}",
    inputSchema: z.object({ id: idSchema.describe("Identifier of the job to read.") }),
    handler: (input, client) => client.readJob(input.id),
  }),
  defineTool({
    name: "CreateJob",
    description:
      "Creates a transcoding job: a pipeline, an input file and one or more outputs that define the target formats.",
    method: "POST",
    path: "/2012-09-25/jobs",
    inputSchema: z.object({
      PipelineId: idSchema.describe("Pipeline that processes the job."),
      Input: jsonObjectSchema.optional().describe("Single input file description."),
      Inputs: z.array(jsonObjectSchema).max(200).optional().describe("Input files to stitch."),
      Output: jsonObjectSchema.optional().describe("Single output; Outputs is preferred."),
      Outputs: z.array(jsonObjectSchema).max(30).optional().describe("Target outputs."),
      OutputKeyPrefix: z.string().min(1).max(255).optional(),
      Playlists: z.array(jsonObjectSchema).max(30).optional(),
      UserMetadata: z.record(z.string(), z.string()).optional(),
    }),
    handler: (input, client) => client.createJob(input),
  }),
  defineTool({
    name: "CreatePipeline",
    description:
      "Creates a pipeline (a queue) that manages jobs, defining the input bucket, the IAM role and the output configuration.",
    method: "POST",
    path: "/2012-09-25/pipelines",
    inputSchema: z.object({
      Name: nameSchema,
      InputBucket: bucketSchema.describe("Bucket holding the media files to transcode."),
      Role: roleSchema,
      OutputBucket: bucketSchema.optional(),
      AwsKmsKeyArn: kmsKeySchema.optional(),
      Notifications: notificationsSchema.optional(),
      ContentConfig: outputConfigSchema.optional(),
      ThumbnailConfig: outputConfigSchema.optional(),
    }),
    handler: (input, client) => client.createPipeline(input),
  }),
  defineTool({
    name: "ListPipelines",
    description: "Lists the pipelines associated with the current AWS account.",
    method: "GET",
    path: "/2012-09-25/pipelines",
    inputSchema: z.object(listQueryShape),
    handler: (input, client) => client.listPipelines(input),
  }),
  defineTool({
    name: "CreatePreset",
    description:
      "Creates a preset holding the audio, video and thumbnail settings used when transcoding a job output.",
    method: "POST",
    path: "/2012-09-25/presets",
    inputSchema: z.object({
      Name: nameSchema,
      Container: z
        .string()
        .regex(/^(mp4|ts|webm|mp3|flac|oga|ogg|fmp4|mpg|flv|gif|mxf|wav|mp2)$/)
        .describe("Container type for the output file."),
      Description: z.string().max(255).optional(),
      Video: jsonObjectSchema.optional().describe("Video parameters."),
      Audio: jsonObjectSchema.optional().describe("Audio parameters."),
      Thumbnails: jsonObjectSchema.optional().describe("Thumbnail parameters."),
    }),
    handler: (input, client) => client.createPreset(input),
  }),
  defineTool({
    name: "ListPresets",
    description:
      "Lists the default presets shipped with Elastic Transcoder plus the presets added in this region.",
    method: "GET",
    path: "/2012-09-25/presets",
    inputSchema: z.object(listQueryShape),
    handler: (input, client) => client.listPresets(input),
  }),
  defineTool({
    name: "DeletePipeline",
    description:
      "Removes a pipeline that has never been used or that contains no active jobs; in-use pipelines return an error.",
    method: "DELETE",
    path: "/2012-09-25/pipelines/{Id}",
    inputSchema: z.object({ id: idSchema.describe("Identifier of the pipeline to delete.") }),
    handler: (input, client) => client.deletePipeline(input.id),
  }),
  defineTool({
    name: "ReadPipeline",
    description: "Returns detailed information about a pipeline.",
    method: "GET",
    path: "/2012-09-25/pipelines/{Id}",
    inputSchema: z.object({ id: idSchema.describe("Identifier of the pipeline to read.") }),
    handler: (input, client) => client.readPipeline(input.id),
  }),
  defineTool({
    name: "UpdatePipeline",
    description:
      "Updates the settings of a pipeline; changes take effect immediately, including for queued jobs.",
    method: "PUT",
    path: "/2012-09-25/pipelines/{Id}",
    inputSchema: z.object({
      id: idSchema.describe("Identifier of the pipeline to update."),
      Name: nameSchema.optional(),
      InputBucket: bucketSchema.optional(),
      Role: roleSchema.optional(),
      AwsKmsKeyArn: kmsKeySchema.optional(),
      Notifications: notificationsSchema.optional(),
      ContentConfig: outputConfigSchema.optional(),
      ThumbnailConfig: outputConfigSchema.optional(),
    }),
    handler: ({ id, ...body }, client) => client.updatePipeline(id, body),
  }),
  defineTool({
    name: "DeletePreset",
    description:
      "Removes a preset added in this region; the default presets shipped with the service cannot be deleted.",
    method: "DELETE",
    path: "/2012-09-25/presets/{Id}",
    inputSchema: z.object({ id: idSchema.describe("Identifier of the preset to delete.") }),
    handler: (input, client) => client.deletePreset(input.id),
  }),
  defineTool({
    name: "ReadPreset",
    description: "Returns detailed information about a preset.",
    method: "GET",
    path: "/2012-09-25/presets/{Id}",
    inputSchema: z.object({ id: idSchema.describe("Identifier of the preset to read.") }),
    handler: (input, client) => client.readPreset(input.id),
  }),
  defineTool({
    name: "ListJobsByPipeline",
    description: "Lists every job currently queued in the given pipeline.",
    method: "GET",
    path: "/2012-09-25/jobsByPipeline/{PipelineId}",
    inputSchema: z.object({
      pipelineId: idSchema.describe("Pipeline whose jobs are listed."),
      ...listQueryShape,
    }),
    handler: ({ pipelineId, ...query }, client) => client.listJobsByPipeline(pipelineId, query),
  }),
  defineTool({
    name: "ListJobsByStatus",
    description:
      "Lists every job that currently has the given status: Submitted, Progressing, Complete, Canceled or Error.",
    method: "GET",
    path: "/2012-09-25/jobsByStatus/{Status}",
    inputSchema: z.object({
      status: z
        .enum(["Submitted", "Progressing", "Complete", "Canceled", "Error"])
        .describe("Job status to filter on."),
      ...listQueryShape,
    }),
    handler: ({ status, ...query }, client) => client.listJobsByStatus(status, query),
  }),
  defineTool({
    name: "TestRole",
    description:
      "Tests whether an IAM role can assume access, read the input and output buckets and publish to the given SNS topics.",
    method: "POST",
    path: "/2012-09-25/roleTests",
    inputSchema: z.object({
      Role: roleSchema,
      InputBucket: bucketSchema,
      OutputBucket: bucketSchema,
      Topics: z.array(z.string()).max(30).describe("SNS topic ARNs notified by the test."),
    }),
    handler: (input, client) => client.testRole(input),
  }),
  defineTool({
    name: "UpdatePipelineNotifications",
    description: "Updates the Amazon SNS notifications configured for a pipeline.",
    method: "POST",
    path: "/2012-09-25/pipelines/{Id}/notifications",
    inputSchema: z.object({
      id: idSchema.describe("Identifier of the pipeline to update."),
      Notifications: notificationsSchema,
    }),
    handler: ({ id, Notifications }, client) =>
      client.updatePipelineNotifications(id, { Notifications }),
  }),
  defineTool({
    name: "UpdatePipelineStatus",
    description:
      "Pauses or reactivates a pipeline so that it stops or restarts processing jobs.",
    method: "POST",
    path: "/2012-09-25/pipelines/{Id}/status",
    inputSchema: z.object({
      id: idSchema.describe("Identifier of the pipeline to update."),
      Status: z.enum(["Active", "Paused"]).describe("Desired pipeline status."),
    }),
    handler: ({ id, Status }, client) => client.updatePipelineStatus(id, { Status }),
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
  client?: ElasticTranscoderClient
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

/** Job or pipeline identifier, re-exported for tool consumers. */
export type ElasticTranscoderId = Id;
/** Notification configuration, re-exported for tool consumers. */
export type ElasticTranscoderNotifications = Notifications;
/** Permission grant, re-exported for tool consumers. */
export type ElasticTranscoderPermission = Permission;
/** Output bucket configuration, re-exported for tool consumers. */
export type ElasticTranscoderOutputConfig = PipelineOutputConfig;
