/**
 * Semantic MCP server for the Amazon OpenSearch Ingestion API (2022-01-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OsisClient,
  type CreatePipelineRequest,
  type JsonObject,
  type ListPipelinesQuery,
  type LogPublishingOptions,
  type UpdatePipelineRequest,
  type ValidatePipelineRequest,
  type VpcOptions,
} from "./client";

const pipelineNameSchema = z
  .string()
  .min(3)
  .max(28)
  .regex(/^[a-z][a-z0-9-]+$/)
  .describe("Name of the ingestion pipeline, e.g. my-pipeline.");

const blueprintNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Name of a Data Prepper blueprint, e.g. S3ScanLogs.");

const pipelineArnSchema = z
  .string()
  .min(46)
  .max(76)
  .regex(/^arn:(aws|aws-cn|aws-us-gov|aws-iso|aws-iso-b):osis:.+:pipeline\/.+$/)
  .describe("Amazon Resource Name of the pipeline, e.g. arn:aws:osis:us-east-1:123456789012:pipeline/my-pipeline.");

const pipelineUnitsSchema = z
  .number()
  .int()
  .min(1)
  .max(96)
  .describe("Pipeline capacity in Ingestion Compute Units (1-96).");

const pipelineConfigurationBodySchema = z
  .string()
  .min(1)
  .max(24000)
  .describe("Data Prepper pipeline configuration in YAML; escape newlines as \\n when inline.");

const logGroupSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^\/aws\/vendedlogs\/[.\-_/#A-Za-z0-9]+$/)
  .describe("CloudWatch Logs group, e.g. /aws/vendedlogs/OpenSearchService/pipelines/my-pipeline.");

const logPublishingOptionsSchema = z
  .object({
    IsLoggingEnabled: z.boolean().optional().describe("Whether logs should be published."),
    CloudWatchLogDestination: z
      .object({ LogGroup: logGroupSchema })
      .optional()
      .describe("CloudWatch Logs destination; required when logging is enabled."),
  })
  .describe("Log publishing settings for the pipeline.");

const subnetIdSchema = z
  .string()
  .min(15)
  .max(24)
  .regex(/^subnet-\w{8}(\w{9})?$/)
  .describe("Subnet ID, e.g. subnet-0123456789abcdef0.");

const securityGroupIdSchema = z
  .string()
  .min(11)
  .max(20)
  .regex(/^sg-\w{8}(\w{9})?$/)
  .describe("Security group ID, e.g. sg-0123456789abcdef0.");

const vpcOptionsSchema = z
  .object({
    SubnetIds: z.array(subnetIdSchema).min(1).max(12).describe("Subnets for the VPC endpoint."),
    SecurityGroupIds: z
      .array(securityGroupIdSchema)
      .min(1)
      .max(12)
      .optional()
      .describe("Security groups for the VPC endpoint."),
  })
  .describe("Subnets and security groups for a pipeline VPC endpoint.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key, unique within the pipeline."),
    Value: z.string().min(0).max(256).describe("Value assigned to the tag key."),
  })
  .describe("A tag (key-value pair) for a pipeline.");

const tagListSchema = z.array(tagSchema).max(200).describe("List of pipeline tags.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove from the pipeline.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return (1-100).");

const nextTokenSchema = z
  .string()
  .min(0)
  .max(3000)
  .describe("Pagination token returned by a previous truncated response.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: OsisClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: OsisClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: OsisClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: OsisClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): OsisClient {
  if (sharedClient === null) {
    sharedClient = new OsisClient();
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
    handler: (input: unknown, client?: OsisClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreatePipeline",
    description:
      "Creates an OpenSearch Ingestion pipeline with the given capacity, YAML configuration, optional logging, VPC and tags.",
    method: "POST",
    path: "/2022-01-01/osis/createPipeline",
    inputSchema: z.object({
      PipelineName: pipelineNameSchema,
      MinUnits: pipelineUnitsSchema.describe("Minimum pipeline capacity in ICUs."),
      MaxUnits: pipelineUnitsSchema.describe("Maximum pipeline capacity in ICUs."),
      PipelineConfigurationBody: pipelineConfigurationBodySchema,
      LogPublishingOptions: logPublishingOptionsSchema.optional(),
      VpcOptions: vpcOptionsSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createPipeline(input as CreatePipelineRequest),
  }),
  defineTool({
    name: "DeletePipeline",
    description: "Deletes an OpenSearch Ingestion pipeline by name.",
    method: "DELETE",
    path: "/2022-01-01/osis/deletePipeline/{PipelineName}",
    inputSchema: z.object({ PipelineName: pipelineNameSchema }),
    handler: (input, client) => client.deletePipeline(input.PipelineName),
  }),
  defineTool({
    name: "GetPipeline",
    description: "Retrieves information about an OpenSearch Ingestion pipeline.",
    method: "GET",
    path: "/2022-01-01/osis/getPipeline/{PipelineName}",
    inputSchema: z.object({ PipelineName: pipelineNameSchema }),
    handler: (input, client) => client.getPipeline(input.PipelineName),
  }),
  defineTool({
    name: "GetPipelineBlueprint",
    description:
      "Retrieves a specific blueprint for OpenSearch Ingestion; blueprints are templates for a CreatePipeline configuration.",
    method: "GET",
    path: "/2022-01-01/osis/getPipelineBlueprint/{BlueprintName}",
    inputSchema: z.object({ BlueprintName: blueprintNameSchema }),
    handler: (input, client) => client.getPipelineBlueprint(input.BlueprintName),
  }),
  defineTool({
    name: "GetPipelineChangeProgress",
    description:
      "Returns progress information for the change currently happening on a pipeline, such as creation.",
    method: "GET",
    path: "/2022-01-01/osis/getPipelineChangeProgress/{PipelineName}",
    inputSchema: z.object({ PipelineName: pipelineNameSchema }),
    handler: (input, client) => client.getPipelineChangeProgress(input.PipelineName),
  }),
  defineTool({
    name: "ListPipelineBlueprints",
    description: "Retrieves a list of all available blueprints for Data Prepper.",
    method: "POST",
    path: "/2022-01-01/osis/listPipelineBlueprints",
    inputSchema: z.object({}),
    handler: (_input, client) => client.listPipelineBlueprints(),
  }),
  defineTool({
    name: "ListPipelines",
    description:
      "Lists all OpenSearch Ingestion pipelines in the current account and Region, with pagination.",
    method: "GET",
    path: "/2022-01-01/osis/listPipelines",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      MaxResults: z.string().optional().describe("Pagination limit as a string."),
      NextToken: z.string().optional().describe("Pagination token as a string."),
    }),
    handler: (input, client) => client.listPipelines(input as ListPipelinesQuery),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all resource tags associated with an OpenSearch Ingestion pipeline.",
    method: "GET",
    path: "/2022-01-01/osis/listTagsForResource/#arn",
    inputSchema: z.object({ arn: pipelineArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.arn),
  }),
  defineTool({
    name: "StartPipeline",
    description: "Starts an OpenSearch Ingestion pipeline.",
    method: "PUT",
    path: "/2022-01-01/osis/startPipeline/{PipelineName}",
    inputSchema: z.object({ PipelineName: pipelineNameSchema }),
    handler: (input, client) => client.startPipeline(input.PipelineName),
  }),
  defineTool({
    name: "StopPipeline",
    description: "Stops an OpenSearch Ingestion pipeline.",
    method: "PUT",
    path: "/2022-01-01/osis/stopPipeline/{PipelineName}",
    inputSchema: z.object({ PipelineName: pipelineNameSchema }),
    handler: (input, client) => client.stopPipeline(input.PipelineName),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags an OpenSearch Ingestion pipeline.",
    method: "POST",
    path: "/2022-01-01/osis/tagResource/#arn",
    inputSchema: z.object({ arn: pipelineArnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input.arn, { Tags: input.Tags }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from an OpenSearch Ingestion pipeline.",
    method: "POST",
    path: "/2022-01-01/osis/untagResource/#arn",
    inputSchema: z.object({ arn: pipelineArnSchema, TagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.arn, { TagKeys: input.TagKeys }),
  }),
  defineTool({
    name: "UpdatePipeline",
    description: "Updates an OpenSearch Ingestion pipeline's capacity, configuration or logging.",
    method: "PUT",
    path: "/2022-01-01/osis/updatePipeline/{PipelineName}",
    inputSchema: z.object({
      PipelineName: pipelineNameSchema,
      MinUnits: pipelineUnitsSchema.optional(),
      MaxUnits: pipelineUnitsSchema.optional(),
      PipelineConfigurationBody: pipelineConfigurationBodySchema.optional(),
      LogPublishingOptions: logPublishingOptionsSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdatePipelineRequest = {};
      if (input.MinUnits !== undefined) body.MinUnits = input.MinUnits;
      if (input.MaxUnits !== undefined) body.MaxUnits = input.MaxUnits;
      if (input.PipelineConfigurationBody !== undefined)
        body.PipelineConfigurationBody = input.PipelineConfigurationBody;
      if (input.LogPublishingOptions !== undefined)
        body.LogPublishingOptions = input.LogPublishingOptions as LogPublishingOptions;
      return client.updatePipeline(input.PipelineName, body);
    },
  }),
  defineTool({
    name: "ValidatePipeline",
    description:
      "Checks whether an OpenSearch Ingestion pipeline configuration is valid prior to creation.",
    method: "POST",
    path: "/2022-01-01/osis/validatePipeline",
    inputSchema: z.object({ PipelineConfigurationBody: pipelineConfigurationBodySchema }),
    handler: (input, client) =>
      client.validatePipeline(input as ValidatePipelineRequest),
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
  client?: OsisClient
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
