/**
 * Semantic MCP server for AWS Fault Injection Simulator.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FisClient,
  type CreateExperimentTemplateRequest,
  type JsonObject,
  type QueryOptions,
  type StartExperimentRequest,
  type TagResourceRequest,
  type UpdateExperimentTemplateRequest,
} from "./client";

const experimentTemplateIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/\S/)
  .describe("Experiment template ID, for example EXT123AbCdEfGhIjK.");

const experimentIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/\S/)
  .describe("Experiment ID, for example EXP123AbCdEfGhIjK.");

const actionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/\S/)
  .describe("Action ID, for example aws:ec2:stop-instances.");

const targetResourceTypeIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/\S/)
  .describe("Target resource type ID, for example aws:ec2:instance.");

const resourceArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:.{16,2044}$/)
  .describe("Amazon Resource Name of the resource, for example arn:aws:fis:us-east-1:123456789012:experiment-template/EXT123.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/\S/)
  .describe("Unique, case-sensitive idempotency token you provide for the request.");

const roleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/\S/)
  .describe("ARN of the IAM role that grants FIS permission to act on your behalf.");

const descriptionSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Human readable description of the experiment template.");

const tagsMapSchema = z
  .record(z.string().max(256))
  .describe("Map of tag key to tag value, at most 50 entries.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/\S/)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in this page (1-100).");

const stopConditionInputSchema = z
  .object({
    source: z
      .string()
      .min(1)
      .max(64)
      .regex(/\S/)
      .describe("Source of the stop condition, for example aws:cloudwatch:alarm or none."),
    value: z
      .string()
      .min(20)
      .max(2048)
      .describe("ARN of the CloudWatch alarm, required when source is aws:cloudwatch:alarm.")
      .optional(),
  })
  .describe("A stop condition for the experiment.");

const targetFilterSchema = z
  .object({
    path: z.string().min(1).max(256).regex(/\S/).describe("Attribute path for the filter."),
    values: z.array(z.string().min(1).max(128).regex(/\S/)).describe("Attribute values for the filter."),
  })
  .describe("A filter applied to target resources using specific attributes.");

const experimentTemplateTargetInputSchema = z
  .object({
    resourceType: targetResourceTypeIdSchema,
    selectionMode: z
      .string()
      .min(1)
      .max(64)
      .regex(/\S/)
      .describe("ALL, COUNT(n) or PERCENT(n) selection mode."),
    resourceArns: z.array(resourceArnSchema).max(5).optional().describe("ARNs of the target resources."),
    resourceTags: tagsMapSchema.optional(),
    filters: z.array(targetFilterSchema).optional(),
    parameters: z
      .record(z.string().min(1).max(1024))
      .optional()
      .describe("Resource type specific parameters."),
  })
  .describe("A target for the experiment template.");

const experimentTemplateActionInputSchema = z
  .object({
    actionId: actionIdSchema,
    description: z.string().min(1).max(512).optional().describe("Description of the action."),
    parameters: z.record(z.string().min(1).max(1024)).optional(),
    targets: z.record(z.string().min(1).max(64)).optional(),
    startAfter: z.array(z.string().min(1).max(64)).optional(),
  })
  .describe("An action for the experiment template.");

const logConfigurationInputSchema = z
  .object({
    cloudWatchLogsConfiguration: z
      .object({ logGroupArn: resourceArnSchema })
      .optional()
      .describe("CloudWatch Logs destination."),
    s3Configuration: z
      .object({
        bucketName: z.string().min(3).max(63).regex(/\S/),
        prefix: z.string().min(1).max(1024).optional(),
      })
      .optional()
      .describe("S3 destination."),
    logSchemaVersion: z.number().int().optional().describe("Schema version of the log configuration."),
  })
  .describe("Configuration for experiment logging.");

const paginationFields = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

function queryOf(input: JsonObject): QueryOptions {
  const query: QueryOptions = {};
  if (typeof input.maxResults === "number") {
    query.maxResults = input.maxResults;
  }
  if (typeof input.nextToken === "string") {
    query.nextToken = input.nextToken;
  }
  if (Array.isArray(input.tagKeys)) {
    query.tagKeys = input.tagKeys.map((key) => String(key));
  }
  return query;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FisClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (client: FisClient, input: JsonObject) => Promise<unknown>;
}

let sharedClient: FisClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FisClient {
  if (sharedClient === null) {
    sharedClient = new FisClient();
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
    handler: async (input: unknown, client?: FisClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      return spec.run(client ?? getSharedClient(), parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateExperimentTemplate",
    description: "Create an experiment template with targets, actions and stop conditions.",
    method: "POST",
    path: "/experimentTemplates",
    inputSchema: z.object({
      clientToken: clientTokenSchema,
      description: descriptionSchema,
      stopConditions: z.array(stopConditionInputSchema).describe("The stop conditions."),
      actions: z
        .record(experimentTemplateActionInputSchema)
        .describe("The actions for the experiment, keyed by action name."),
      roleArn: roleArnSchema,
      targets: z
        .record(experimentTemplateTargetInputSchema)
        .optional()
        .describe("The targets for the experiment, keyed by target name."),
      tags: tagsMapSchema.optional(),
      logConfiguration: logConfigurationInputSchema.optional(),
    }),
    run: (client, input) =>
      client.createExperimentTemplate(input as CreateExperimentTemplateRequest),
  }),
  defineTool({
    name: "ListExperimentTemplates",
    description: "List your experiment templates, one page at a time.",
    method: "GET",
    path: "/experimentTemplates",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.listExperimentTemplates(queryOf(input)),
  }),
  defineTool({
    name: "DeleteExperimentTemplate",
    description: "Delete the specified experiment template.",
    method: "DELETE",
    path: "/experimentTemplates/{id}",
    inputSchema: z.object({ id: experimentTemplateIdSchema }),
    run: (client, input) => client.deleteExperimentTemplate(String(input.id)),
  }),
  defineTool({
    name: "GetExperimentTemplate",
    description: "Get information about the specified experiment template.",
    method: "GET",
    path: "/experimentTemplates/{id}",
    inputSchema: z.object({ id: experimentTemplateIdSchema }),
    run: (client, input) => client.getExperimentTemplate(String(input.id)),
  }),
  defineTool({
    name: "UpdateExperimentTemplate",
    description: "Update the description, targets, actions or stop conditions of a template.",
    method: "PATCH",
    path: "/experimentTemplates/{id}",
    inputSchema: z.object({
      id: experimentTemplateIdSchema,
      description: descriptionSchema.optional(),
      stopConditions: z.array(stopConditionInputSchema).optional(),
      targets: z.record(experimentTemplateTargetInputSchema).optional(),
      actions: z.record(experimentTemplateActionInputSchema).optional(),
      roleArn: roleArnSchema.optional(),
      logConfiguration: logConfigurationInputSchema.optional(),
    }),
    run: (client, input) => {
      const id = String(input.id);
      const payload: UpdateExperimentTemplateRequest = {};
      for (const key of ["description", "stopConditions", "targets", "actions", "roleArn", "logConfiguration"]) {
        if (input[key] !== undefined) {
          payload[key] = input[key];
        }
      }
      return client.updateExperimentTemplate(id, payload);
    },
  }),
  defineTool({
    name: "GetAction",
    description: "Get information about the specified FIS action.",
    method: "GET",
    path: "/actions/{id}",
    inputSchema: z.object({ id: actionIdSchema }),
    run: (client, input) => client.getAction(String(input.id)),
  }),
  defineTool({
    name: "GetExperiment",
    description: "Get information about the specified experiment.",
    method: "GET",
    path: "/experiments/{id}",
    inputSchema: z.object({ id: experimentIdSchema }),
    run: (client, input) => client.getExperiment(String(input.id)),
  }),
  defineTool({
    name: "StopExperiment",
    description: "Stop the specified running experiment.",
    method: "DELETE",
    path: "/experiments/{id}",
    inputSchema: z.object({ id: experimentIdSchema }),
    run: (client, input) => client.stopExperiment(String(input.id)),
  }),
  defineTool({
    name: "GetTargetResourceType",
    description: "Get information about the specified target resource type.",
    method: "GET",
    path: "/targetResourceTypes/{resourceType}",
    inputSchema: z.object({ resourceType: targetResourceTypeIdSchema }),
    run: (client, input) => client.getTargetResourceType(String(input.resourceType)),
  }),
  defineTool({
    name: "ListActions",
    description: "List the available FIS actions.",
    method: "GET",
    path: "/actions",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.listActions(queryOf(input)),
  }),
  defineTool({
    name: "ListExperiments",
    description: "List your experiments.",
    method: "GET",
    path: "/experiments",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.listExperiments(queryOf(input)),
  }),
  defineTool({
    name: "StartExperiment",
    description: "Start running an experiment from the specified experiment template.",
    method: "POST",
    path: "/experiments",
    inputSchema: z.object({
      clientToken: clientTokenSchema,
      experimentTemplateId: experimentTemplateIdSchema,
      tags: tagsMapSchema.optional(),
    }),
    run: (client, input) => client.startExperiment(input as StartExperimentRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List the tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    run: (client, input) => client.listTagsForResource(String(input.resourceArn)),
  }),
  defineTool({
    name: "TagResource",
    description: "Apply the specified tags to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsMapSchema }),
    run: (client, input) =>
      client.tagResource(String(input.resourceArn), input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Remove the specified tag keys from the specified resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .optional()
        .describe("The tag keys to remove."),
    }),
    run: (client, input) =>
      client.untagResource(String(input.resourceArn), queryOf(input).tagKeys ?? []),
  }),
  defineTool({
    name: "ListTargetResourceTypes",
    description: "List the target resource types FIS can inject faults into.",
    method: "GET",
    path: "/targetResourceTypes",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.listTargetResourceTypes(queryOf(input)),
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
  client?: FisClient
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
