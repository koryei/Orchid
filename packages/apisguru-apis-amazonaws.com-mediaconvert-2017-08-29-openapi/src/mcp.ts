/**
 * Semantic MCP server for AWS Elemental MediaConvert (2017-08-29).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MediaConvertClient,
  OPERATIONS,
  type JsonObject,
  type OperationId,
} from "./client";

const nameSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/)
  .describe("Resource name (1-40 characters, letters, digits, hyphen, underscore).");

const arnSchema = z
  .string()
  .min(1)
  .describe("Amazon Resource Name of the MediaConvert resource.");

const idSchema = z.string().min(1).describe("MediaConvert resource identifier.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Pagination token returned by a previous list request.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .describe("Maximum number of resources to return in one page (1-20).");

const orderSchema = z.enum(["ASCENDING", "DESCENDING"]).describe("Sort order of the results.");

const tagMapSchema = z
  .record(z.string())
  .describe("Tags as a map of key to value; a key alone is allowed with an empty value.");

const settingsSchema = z
  .object({})
  .passthrough()
  .describe(
    "MediaConvert transcode settings object (job settings, template settings or preset settings)."
  );

const policySchema = z
  .object({
    HttpInputs: z.enum(["ALLOWED", "DISALLOWED"]).optional().describe("Allow HTTP inputs."),
    HttpsInputs: z.enum(["ALLOWED", "DISALLOWED"]).optional().describe("Allow HTTPS inputs."),
    S3Inputs: z.enum(["ALLOWED", "DISALLOWED"]).optional().describe("Allow Amazon S3 inputs."),
  })
  .passthrough()
  .describe("Account policy configuration for input sources.");

const prioritySchema = z
  .number()
  .int()
  .min(-50)
  .max(50)
  .describe("Relative priority within a queue (-50 to 50, higher runs first).");

const jobBodySchema = z
  .object({
    role: z.string().min(1).describe("IAM role MediaConvert assumes to run the job."),
    settings: settingsSchema,
    queue: z.string().optional().describe("Queue that receives the job."),
    priority: prioritySchema.optional(),
    jobTemplate: z.string().optional().describe("Job template to apply."),
    clientRequestToken: z
      .string()
      .max(64)
      .optional()
      .describe("Idempotency token, up to 64 ASCII characters."),
    tags: tagMapSchema.optional(),
    userMetadata: tagMapSchema.optional(),
    billingTagsSource: z.enum(["QUEUE", "PRESET", "JOB_TEMPLATE", "JOB"]).optional(),
    simulateReservedQueue: z.enum(["DISABLED", "ENABLED"]).optional(),
    statusUpdateInterval: z.string().optional().describe("CloudWatch status update interval."),
  })
  .passthrough()
  .describe("CreateJob request body.");

const jobTemplateBodySchema = z
  .object({
    name: nameSchema,
    settings: settingsSchema,
    description: z.string().optional(),
    category: z.string().optional(),
    queue: z.string().optional(),
    priority: prioritySchema.optional(),
    tags: tagMapSchema.optional(),
  })
  .passthrough()
  .describe("CreateJobTemplate request body.");

const presetBodySchema = z
  .object({
    name: nameSchema,
    settings: settingsSchema,
    description: z.string().optional(),
    category: z.string().optional(),
    tags: tagMapSchema.optional(),
  })
  .passthrough()
  .describe("CreatePreset request body.");

const queueBodySchema = z
  .object({
    name: nameSchema,
    description: z.string().optional(),
    pricingPlan: z.enum(["ON_DEMAND", "RESERVED"]).optional(),
    status: z.enum(["ACTIVE", "PAUSED"]).optional(),
    tags: tagMapSchema.optional(),
  })
  .passthrough()
  .describe("CreateQueue request body.");

const listQuerySchema = z
  .object({
    maxResults: maxResultsSchema.optional(),
    nextToken: nextTokenSchema.optional(),
    order: orderSchema.optional(),
  })
  .describe("Common list pagination parameters.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MediaConvertClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaConvertClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly invoke: (input: z.infer<S>, client: MediaConvertClient) => Promise<unknown>;
}

let sharedClient: MediaConvertClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaConvertClient {
  if (sharedClient === null) {
    sharedClient = new MediaConvertClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const operation = OPERATIONS[spec.name];
  return {
    name: spec.name,
    description: spec.description,
    method: operation.method,
    path: operation.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MediaConvertClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.invoke(parsed, active);
    },
  };
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateCertificate",
    description:
      "Associates an AWS Certificate Manager (ACM) certificate ARN with an Elemental MediaConvert resource.",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the ACM certificate to associate."),
    }),
    invoke: (input, client) => client.associateCertificate({ arn: input.arn }),
  }),
  defineTool({
    name: "CancelJob",
    description: "Permanently cancels a job; a cancelled job cannot be started again.",
    inputSchema: z.object({ id: idSchema.describe("Job ID of the job to cancel.") }),
    invoke: (input, client) => client.cancelJob(input.id),
  }),
  defineTool({
    name: "GetJob",
    description: "Retrieves the JSON for a specific transcoding job.",
    inputSchema: z.object({ id: idSchema.describe("Job ID of the job to retrieve.") }),
    invoke: (input, client) => client.getJob(input.id),
  }),
  defineTool({
    name: "CreateJob",
    description: "Creates a new transcoding job from a role and a set of job settings.",
    inputSchema: jobBodySchema,
    invoke: (input, client) => client.createJob(input as JsonObject),
  }),
  defineTool({
    name: "ListJobs",
    description: "Retrieves up to twenty of your most recently created jobs.",
    inputSchema: listQuerySchema.extend({
      queue: z.string().optional().describe("Restrict results to one queue."),
      status: z
        .enum(["SUBMITTED", "PROGRESSING", "COMPLETE", "CANCELED", "ERROR"])
        .optional()
        .describe("Restrict results to one job status."),
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    invoke: (input, client) => client.listJobs(input),
  }),
  defineTool({
    name: "CreateJobTemplate",
    description: "Creates a reusable job template from a name and a set of settings.",
    inputSchema: jobTemplateBodySchema,
    invoke: (input, client) => client.createJobTemplate(input as JsonObject),
  }),
  defineTool({
    name: "ListJobTemplates",
    description: "Retrieves up to twenty of your job templates.",
    inputSchema: listQuerySchema.extend({
      category: z.string().optional().describe("Restrict results to one category."),
      listBy: z.enum(["NAME", "CREATION_DATE", "SYSTEM"]).optional(),
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    invoke: (input, client) => client.listJobTemplates(input),
  }),
  defineTool({
    name: "CreatePreset",
    description: "Creates a new preset from a name and a set of settings.",
    inputSchema: presetBodySchema,
    invoke: (input, client) => client.createPreset(input as JsonObject),
  }),
  defineTool({
    name: "ListPresets",
    description: "Retrieves up to twenty of your presets.",
    inputSchema: listQuerySchema.extend({
      category: z.string().optional().describe("Restrict results to one category."),
      listBy: z.enum(["NAME", "CREATION_DATE", "SYSTEM"]).optional(),
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    invoke: (input, client) => client.listPresets(input),
  }),
  defineTool({
    name: "CreateQueue",
    description: "Creates a new transcoding queue.",
    inputSchema: queueBodySchema,
    invoke: (input, client) => client.createQueue(input as JsonObject),
  }),
  defineTool({
    name: "ListQueues",
    description: "Retrieves up to twenty of your queues.",
    inputSchema: listQuerySchema.extend({
      listBy: z.enum(["NAME", "CREATION_DATE"]).optional(),
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    invoke: (input, client) => client.listQueues(input),
  }),
  defineTool({
    name: "DeleteJobTemplate",
    description: "Permanently deletes a job template you have created.",
    inputSchema: z.object({ name: nameSchema.describe("Name of the job template to delete.") }),
    invoke: (input, client) => client.deleteJobTemplate(input.name),
  }),
  defineTool({
    name: "GetJobTemplate",
    description: "Retrieves the JSON for a specific job template.",
    inputSchema: z.object({ name: nameSchema.describe("Name of the job template.") }),
    invoke: (input, client) => client.getJobTemplate(input.name),
  }),
  defineTool({
    name: "UpdateJobTemplate",
    description: "Modifies one of your existing job templates.",
    inputSchema: z
      .object({
        name: nameSchema.describe("Name of the job template to modify."),
        category: z.string().optional(),
        description: z.string().optional(),
        queue: z.string().optional(),
        priority: prioritySchema.optional(),
        settings: settingsSchema.optional(),
      })
      .passthrough(),
    invoke: (input, client) => {
      const { name, ...body } = input;
      return client.updateJobTemplate(name, body as JsonObject);
    },
  }),
  defineTool({
    name: "DeletePolicy",
    description: "Permanently deletes the policy that you created.",
    inputSchema: emptyInputSchema,
    invoke: (_input, client) => client.deletePolicy(),
  }),
  defineTool({
    name: "GetPolicy",
    description: "Retrieves the JSON for your account policy.",
    inputSchema: emptyInputSchema,
    invoke: (_input, client) => client.getPolicy(),
  }),
  defineTool({
    name: "PutPolicy",
    description: "Creates or changes your account policy.",
    inputSchema: z.object({ policy: policySchema }),
    invoke: (input, client) => client.putPolicy({ policy: input.policy }),
  }),
  defineTool({
    name: "DeletePreset",
    description: "Permanently deletes a preset you have created.",
    inputSchema: z.object({ name: nameSchema.describe("Name of the preset to delete.") }),
    invoke: (input, client) => client.deletePreset(input.name),
  }),
  defineTool({
    name: "GetPreset",
    description: "Retrieves the JSON for a specific preset.",
    inputSchema: z.object({ name: nameSchema.describe("Name of the preset.") }),
    invoke: (input, client) => client.getPreset(input.name),
  }),
  defineTool({
    name: "UpdatePreset",
    description: "Modifies one of your existing presets.",
    inputSchema: z
      .object({
        name: nameSchema.describe("Name of the preset to modify."),
        category: z.string().optional(),
        description: z.string().optional(),
        settings: settingsSchema.optional(),
      })
      .passthrough(),
    invoke: (input, client) => {
      const { name, ...body } = input;
      return client.updatePreset(name, body as JsonObject);
    },
  }),
  defineTool({
    name: "DeleteQueue",
    description: "Permanently deletes a queue you have created.",
    inputSchema: z.object({ name: nameSchema.describe("Name of the queue to delete.") }),
    invoke: (input, client) => client.deleteQueue(input.name),
  }),
  defineTool({
    name: "GetQueue",
    description: "Retrieves the JSON for a specific queue.",
    inputSchema: z.object({ name: nameSchema.describe("Name of the queue.") }),
    invoke: (input, client) => client.getQueue(input.name),
  }),
  defineTool({
    name: "UpdateQueue",
    description: "Modifies one of your existing queues.",
    inputSchema: z
      .object({
        name: nameSchema.describe("Name of the queue to modify."),
        description: z.string().optional(),
        status: z.enum(["ACTIVE", "PAUSED"]).optional(),
      })
      .passthrough(),
    invoke: (input, client) => {
      const { name, ...body } = input;
      return client.updateQueue(name, body as JsonObject);
    },
  }),
  defineTool({
    name: "DescribeEndpoints",
    description:
      "Send a request with an empty body to the regional endpoint to get your account API endpoint.",
    inputSchema: z.object({
      maxResults: z.number().int().min(1).max(20).optional().describe("Endpoints per page."),
      mode: z
        .enum(["DEFAULT", "GET_ONLY"])
        .optional()
        .describe("DEFAULT returns or creates an endpoint; GET_ONLY only returns existing ones."),
      nextToken: nextTokenSchema.optional(),
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    }),
    invoke: (input, client) => {
      const { MaxResults, NextToken, ...body } = input;
      return client.describeEndpoints(body as JsonObject, { MaxResults, NextToken });
    },
  }),
  defineTool({
    name: "DisassociateCertificate",
    description: "Removes the association between an ACM certificate ARN and a resource.",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the ACM certificate to disassociate."),
    }),
    invoke: (input, client) => client.disassociateCertificate(input.arn),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves the tags for a MediaConvert resource.",
    inputSchema: z.object({ arn: arnSchema.describe("ARN of the resource to list tags for.") }),
    invoke: (input, client) => client.listTagsForResource(input.arn),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a MediaConvert queue, preset or job template.",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the resource to remove tags from."),
      tagKeys: z
        .array(z.string().min(1))
        .optional()
        .describe("Keys of the tags that you want to remove."),
    }),
    invoke: (input, client) => client.untagResource(input.arn, { tagKeys: input.tagKeys }),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a MediaConvert queue, preset or job template.",
    inputSchema: z.object({
      arn: arnSchema.describe("ARN of the resource to tag."),
      tags: tagMapSchema.describe("Tags to add to the resource."),
    }),
    invoke: (input, client) => client.tagResource({ arn: input.arn, tags: input.tags }),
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
  client?: MediaConvertClient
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
