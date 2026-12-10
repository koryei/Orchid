/**
 * Semantic MCP server for the Amazon Braket API (2019-09-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BraketClient,
  type Arn,
  type CancelQuantumTaskRequest,
  type CreateJobRequest,
  type CreateQuantumTaskRequest,
  type JsonObject,
  type SearchRequest,
  type TagResourceRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Resource Name of the Braket resource, e.g. arn:aws:braket:us-east-1:123456789012:job/abc.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Unique idempotency token for the request; reuse it to retry safely.");

const tagsSchema = z
  .record(z.string().max(128))
  .describe("Tag key to value map applied to the resource.");

const filterSchema = z
  .object({
    name: z.string().min(1).max(64).describe("Name of the field to filter on."),
    operator: z
      .enum(["LT", "LTE", "EQUAL", "GT", "GTE", "BETWEEN", "CONTAINS"])
      .optional()
      .describe("Comparison operator; job and task searches support it, device searches use name only."),
    values: z
      .array(z.string().min(1).max(256))
      .min(1)
      .max(10)
      .describe("Values to compare against."),
  })
  .describe("One search filter.");

const searchSchema = z.object({
  filters: z.array(filterSchema).min(1).max(10).describe("Filter values used to narrow the search."),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results to return in the response."),
  nextToken: z
    .string()
    .optional()
    .describe("Pagination token returned by a previous truncated response."),
});

const maxResultsQuerySchema = z
  .string()
  .optional()
  .describe("Pagination limit passed as a query parameter.");

const nextTokenQuerySchema = z
  .string()
  .optional()
  .describe("Pagination token passed as a query parameter.");

const containerImageSchema = z
  .object({
    uri: z
      .string()
      .min(1)
      .max(255)
      .describe("ECR image URI, e.g. 123456789012.dkr.ecr.us-east-1.amazonaws.com/image:tag."),
  })
  .describe("Container image used to run the job.");

const scriptModeConfigSchema = z
  .object({
    compressionType: z.enum(["NONE", "GZIP"]).optional().describe("Compression of the Python scripts."),
    entryPoint: z.string().min(1).describe("Path to the Python entry point script."),
    s3Uri: z.string().min(1).max(1024).describe("S3 path to the Python script module."),
  })
  .describe("Paths to the Python scripts used for entry and training.");

const createJobSchema = z.object({
  algorithmSpecification: z
    .object({
      containerImage: containerImageSchema.optional(),
      scriptModeConfig: scriptModeConfigSchema.optional(),
    })
    .describe("Container image and script paths for the job."),
  clientToken: clientTokenSchema,
  deviceConfig: z
    .object({ device: z.string().min(1).max(256).describe("QPU or simulator to run the job on.") })
    .describe("Quantum processing unit or simulator used by the job."),
  instanceConfig: z
    .object({
      instanceCount: z.number().int().min(1).optional().describe("Number of resource instances."),
      instanceType: z.string().min(1).describe("ML instance type, e.g. ml.m5.large."),
      volumeSizeInGb: z.number().int().min(1).describe("Storage volume size in GB."),
    })
    .describe("Resource instances used while running the job."),
  jobName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z0-9](-*[a-zA-Z0-9]){0,50}$/)
    .describe("Name of the Amazon Braket job."),
  outputDataConfig: z
    .object({
      kmsKeyId: z.string().min(1).max(2048).optional().describe("KMS key used to encrypt artifacts."),
      s3Path: z.string().min(1).max(1024).describe("S3 path for job artifacts."),
    })
    .describe("Where job artifacts are stored and how they are encrypted."),
  roleArn: z
    .string()
    .min(1)
    .regex(/^arn:aws[a-z-]*:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
    .describe("IAM role assumed by Amazon Braket on behalf of the user."),
  checkpointConfig: z
    .object({
      localPath: z.string().min(1).max(4096).optional().describe("Local checkpoint directory."),
      s3Uri: z.string().min(1).max(1024).describe("S3 path for checkpoints."),
    })
    .optional()
    .describe("Checkpoint output locations."),
  hyperParameters: z
    .record(z.string().min(1).max(2500))
    .optional()
    .describe("Algorithm-specific hyperparameters as string values."),
  stoppingCondition: z
    .object({
      maxRuntimeInSeconds: z
        .number()
        .int()
        .min(1)
        .max(432000)
        .describe("Maximum runtime of the job in seconds."),
    })
    .optional()
    .describe("User-defined limits on how long the job can run."),
  tags: tagsSchema.optional(),
});

const createQuantumTaskSchema = z.object({
  action: z.string().describe("OpenQASM or JSON action executed by the task."),
  clientToken: clientTokenSchema,
  deviceArn: arnSchema,
  outputS3Bucket: z.string().min(3).max(63).describe("S3 bucket receiving task result files."),
  outputS3KeyPrefix: z.string().min(1).max(1024).describe("Key prefix for the results."),
  shots: z.number().int().min(0).describe("Number of shots to use for the task."),
  deviceParameters: z
    .string()
    .min(1)
    .max(48000)
    .optional()
    .describe("Device parameters as a JSON string."),
  jobToken: z
    .string()
    .min(1)
    .max(128)
    .optional()
    .describe("Token of the Amazon Braket job associating it with this task."),
  tags: tagsSchema.optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BraketClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BraketClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: BraketClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: BraketClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BraketClient {
  if (sharedClient === null) {
    sharedClient = new BraketClient();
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
    handler: (input: unknown, client?: BraketClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const searchQueryShape = {
  maxResultsQuery: maxResultsQuerySchema,
  nextTokenQuery: nextTokenQuerySchema,
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelJob",
    description: "Cancels an Amazon Braket job.",
    method: "PUT",
    path: "/job/{jobArn}/cancel",
    inputSchema: z.object({ jobArn: arnSchema }),
    handler: (input, client) => client.cancelJob(input.jobArn),
  }),
  defineTool({
    name: "CancelQuantumTask",
    description: "Cancels the specified quantum task.",
    method: "PUT",
    path: "/quantum-task/{quantumTaskArn}/cancel",
    inputSchema: z.object({ quantumTaskArn: arnSchema, clientToken: clientTokenSchema }),
    handler: (input, client) =>
      client.cancelQuantumTask(input.quantumTaskArn, input as CancelQuantumTaskRequest),
  }),
  defineTool({
    name: "CreateJob",
    description: "Creates an Amazon Braket hybrid job.",
    method: "POST",
    path: "/job",
    inputSchema: createJobSchema,
    handler: (input, client) => client.createJob(input as CreateJobRequest),
  }),
  defineTool({
    name: "CreateQuantumTask",
    description: "Creates a quantum task on the given device.",
    method: "POST",
    path: "/quantum-task",
    inputSchema: createQuantumTaskSchema,
    handler: (input, client) => client.createQuantumTask(input as CreateQuantumTaskRequest),
  }),
  defineTool({
    name: "GetDevice",
    description: "Retrieves the devices available in Amazon Braket.",
    method: "GET",
    path: "/device/{deviceArn}",
    inputSchema: z.object({ deviceArn: arnSchema }),
    handler: (input, client) => client.getDevice(input.deviceArn),
  }),
  defineTool({
    name: "GetJob",
    description: "Retrieves the specified Amazon Braket job.",
    method: "GET",
    path: "/job/{jobArn}",
    inputSchema: z.object({ jobArn: arnSchema }),
    handler: (input, client) => client.getJob(input.jobArn),
  }),
  defineTool({
    name: "GetQuantumTask",
    description: "Retrieves the specified quantum task.",
    method: "GET",
    path: "/quantum-task/{quantumTaskArn}",
    inputSchema: z.object({ quantumTaskArn: arnSchema }),
    handler: (input, client) => client.getQuantumTask(input.quantumTaskArn),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Shows the tags associated with a Braket resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to the specified Braket resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagsSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as TagResourceRequest),
  }),
  defineTool({
    name: "SearchDevices",
    description: "Searches for devices using the specified filters.",
    method: "POST",
    path: "/devices",
    inputSchema: searchSchema.extend(searchQueryShape),
    handler: (input, client) =>
      client.searchDevices(input as SearchRequest, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "SearchJobs",
    description: "Searches for Amazon Braket jobs that match the specified filter values.",
    method: "POST",
    path: "/jobs",
    inputSchema: searchSchema.extend(searchQueryShape),
    handler: (input, client) =>
      client.searchJobs(input as SearchRequest, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "SearchQuantumTasks",
    description: "Searches for quantum tasks that match the specified filter values.",
    method: "POST",
    path: "/quantum-tasks",
    inputSchema: searchSchema.extend(searchQueryShape),
    handler: (input, client) =>
      client.searchQuantumTasks(input as SearchRequest, {
        maxResults: input.maxResultsQuery,
        nextToken: input.nextTokenQuery,
      }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a Braket resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z
        .array(z.string().min(1))
        .min(1)
        .describe("Keys of the tags to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: BraketClient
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

/** Unused type re-export guard so `Arn` stays part of the public surface. */
export type ToolArn = Arn;
