/**
 * Semantic MCP server for the AWS Batch API (2016-08-10).
 *
 * Exposes one tool per OpenAPI operation with a strict Zod input schema and an
 * executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { BatchClient, type BatchClientConfig, type JsonObject } from "./client";

/** A single MCP tool: metadata, strict input schema and executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<JsonObject>;
}

interface ToolDef<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly schema: S;
  readonly run: (client: BatchClient, input: z.output<S>) => Promise<JsonObject>;
}

function makeTool<S extends z.ZodTypeAny>(
  def: ToolDef<S>,
  getClient: () => BatchClient
): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    inputSchema: def.schema,
    handler: async (input: unknown): Promise<JsonObject> => {
      const parsed = def.schema.parse(input);
      return def.run(getClient(), parsed);
    },
  };
}

const pagination = {
  maxResults: z.number().int().min(1).max(100).optional(),
  nextToken: z.string().optional(),
};

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length >= 1, { message: "at least one tag is required" });

const resourceArnSchema = z.string().min(1);

function bindTools(getClient: () => BatchClient): McpTool[] {
  return [
    makeTool(
      {
        name: "batch_cancel_job",
        description: "Cancels a job in an AWS Batch job queue.",
        method: "POST",
        path: "/v1/canceljob",
        schema: z.object({ jobId: z.string().min(1), reason: z.string().min(1) }),
        run: (client, input) => client.cancelJob({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_create_compute_environment",
        description: "Creates an AWS Batch compute environment.",
        method: "POST",
        path: "/v1/createcomputeenvironment",
        schema: z.object({
          computeEnvironmentName: z.string().min(1),
          type: z.enum(["MANAGED", "UNMANAGED"]),
          state: z.enum(["ENABLED", "DISABLED"]).optional(),
          serviceRole: z.string().optional(),
          unmanagedvCpus: z.number().int().optional(),
        }),
        run: (client, input) => client.createComputeEnvironment({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_create_job_queue",
        description: "Creates an AWS Batch job queue.",
        method: "POST",
        path: "/v1/createjobqueue",
        schema: z.object({
          jobQueueName: z.string().min(1),
          priority: z.number().int(),
          computeEnvironmentOrder: z
            .array(z.object({ order: z.number().int(), computeEnvironment: z.string() }))
            .min(1),
          state: z.enum(["ENABLED", "DISABLED"]).optional(),
          schedulingPolicyArn: z.string().optional(),
        }),
        run: (client, input) => client.createJobQueue({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_create_scheduling_policy",
        description: "Creates an AWS Batch scheduling policy.",
        method: "POST",
        path: "/v1/createschedulingpolicy",
        schema: z.object({
          name: z.string().min(1),
          fairsharePolicy: z
            .object({
              shareDecaySeconds: z.number().int().optional(),
              computeReservation: z.number().int().min(0).max(99).optional(),
              shareDistribution: z
                .array(z.object({ shareIdentifier: z.string(), weightFactor: z.number() }))
                .optional(),
            })
            .optional(),
        }),
        run: (client, input) => client.createSchedulingPolicy({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_delete_compute_environment",
        description: "Deletes an AWS Batch compute environment.",
        method: "POST",
        path: "/v1/deletecomputeenvironment",
        schema: z.object({ computeEnvironment: z.string().min(1) }),
        run: (client, input) => client.deleteComputeEnvironment({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_delete_job_queue",
        description: "Deletes an AWS Batch job queue.",
        method: "POST",
        path: "/v1/deletejobqueue",
        schema: z.object({ jobQueue: z.string().min(1) }),
        run: (client, input) => client.deleteJobQueue({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_delete_scheduling_policy",
        description: "Deletes an AWS Batch scheduling policy.",
        method: "POST",
        path: "/v1/deleteschedulingpolicy",
        schema: z.object({ arn: z.string().min(1) }),
        run: (client, input) => client.deleteSchedulingPolicy({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_deregister_job_definition",
        description: "Deregisters an AWS Batch job definition.",
        method: "POST",
        path: "/v1/deregisterjobdefinition",
        schema: z.object({ jobDefinition: z.string().min(1) }),
        run: (client, input) => client.deregisterJobDefinition({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_describe_compute_environments",
        description: "Describes one or more AWS Batch compute environments.",
        method: "POST",
        path: "/v1/describecomputeenvironments",
        schema: z.object({
          computeEnvironments: z.array(z.string()).optional(),
          ...pagination,
        }),
        run: (client, input) => client.describeComputeEnvironments({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_describe_job_definitions",
        description: "Describes a list of AWS Batch job definitions.",
        method: "POST",
        path: "/v1/describejobdefinitions",
        schema: z.object({
          jobDefinitions: z.array(z.string()).optional(),
          jobDefinitionName: z.string().optional(),
          status: z.string().optional(),
          ...pagination,
        }),
        run: (client, input) => client.describeJobDefinitions({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_describe_job_queues",
        description: "Describes one or more AWS Batch job queues.",
        method: "POST",
        path: "/v1/describejobqueues",
        schema: z.object({ jobQueues: z.array(z.string()).optional(), ...pagination }),
        run: (client, input) => client.describeJobQueues({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_describe_jobs",
        description: "Describes a list of AWS Batch jobs.",
        method: "POST",
        path: "/v1/describejobs",
        schema: z.object({ jobs: z.array(z.string()).min(1) }),
        run: (client, input) => client.describeJobs({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_describe_scheduling_policies",
        description: "Describes one or more AWS Batch scheduling policies.",
        method: "POST",
        path: "/v1/describeschedulingpolicies",
        schema: z.object({ arns: z.array(z.string()).min(1) }),
        run: (client, input) => client.describeSchedulingPolicies({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_list_jobs",
        description: "Returns a list of AWS Batch jobs.",
        method: "POST",
        path: "/v1/listjobs",
        schema: z.object({
          jobQueue: z.string().optional(),
          arrayJobId: z.string().optional(),
          multiNodeJobId: z.string().optional(),
          jobStatus: z
            .enum(["SUBMITTED", "PENDING", "RUNNABLE", "STARTING", "RUNNING", "SUCCEEDED", "FAILED"])
            .optional(),
          ...pagination,
        }),
        run: (client, input) => client.listJobs({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_list_scheduling_policies",
        description: "Returns a list of AWS Batch scheduling policies.",
        method: "POST",
        path: "/v1/listschedulingpolicies",
        schema: z.object({ ...pagination }),
        run: (client, input) => client.listSchedulingPolicies({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_list_tags_for_resource",
        description: "Lists the tags for an AWS Batch resource.",
        method: "GET",
        path: "/v1/tags/{resourceArn}",
        schema: z.object({ resourceArn: resourceArnSchema }),
        run: (client, input) => client.listTagsForResource(input.resourceArn),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_tag_resource",
        description: "Associates the specified tags with an AWS Batch resource.",
        method: "POST",
        path: "/v1/tags/{resourceArn}",
        schema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }),
        run: (client, input) => client.tagResource(input.resourceArn, { tags: input.tags }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_register_job_definition",
        description: "Registers an AWS Batch job definition.",
        method: "POST",
        path: "/v1/registerjobdefinition",
        schema: z.object({
          jobDefinitionName: z.string().min(1),
          type: z.enum(["container", "multinode"]),
          parameters: z.record(z.string()).optional(),
          schedulingPriority: z.number().int().min(0).max(9999).optional(),
          propagateTags: z.boolean().optional(),
        }),
        run: (client, input) => client.registerJobDefinition({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_submit_job",
        description: "Submits an AWS Batch job from a job definition.",
        method: "POST",
        path: "/v1/submitjob",
        schema: z.object({
          jobName: z.string().min(1),
          jobQueue: z.string().min(1),
          jobDefinition: z.string().min(1),
          shareIdentifier: z.string().optional(),
          schedulingPriorityOverride: z.number().int().min(0).max(9999).optional(),
          parameters: z.record(z.string()).optional(),
          propagateTags: z.boolean().optional(),
        }),
        run: (client, input) => client.submitJob({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_terminate_job",
        description: "Terminates a job in an AWS Batch job queue.",
        method: "POST",
        path: "/v1/terminatejob",
        schema: z.object({ jobId: z.string().min(1), reason: z.string().min(1) }),
        run: (client, input) => client.terminateJob({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_untag_resource",
        description: "Deletes the specified tags from an AWS Batch resource.",
        method: "DELETE",
        path: "/v1/tags/{resourceArn}#tagKeys",
        schema: z.object({
          resourceArn: resourceArnSchema,
          tagKeys: z.array(z.string()).min(1).max(50),
        }),
        run: (client, input) => client.untagResource(input.resourceArn, input.tagKeys),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_update_compute_environment",
        description: "Updates an AWS Batch compute environment.",
        method: "POST",
        path: "/v1/updatecomputeenvironment",
        schema: z.object({
          computeEnvironment: z.string().min(1),
          state: z.enum(["ENABLED", "DISABLED"]).optional(),
          unmanagedvCpus: z.number().int().optional(),
          serviceRole: z.string().optional(),
        }),
        run: (client, input) => client.updateComputeEnvironment({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_update_job_queue",
        description: "Updates an AWS Batch job queue.",
        method: "POST",
        path: "/v1/updatejobqueue",
        schema: z.object({
          jobQueue: z.string().min(1),
          state: z.enum(["ENABLED", "DISABLED"]).optional(),
          schedulingPolicyArn: z.string().optional(),
          priority: z.number().int().optional(),
          computeEnvironmentOrder: z
            .array(z.object({ order: z.number().int(), computeEnvironment: z.string() }))
            .optional(),
        }),
        run: (client, input) => client.updateJobQueue({ ...input }),
      },
      getClient
    ),
    makeTool(
      {
        name: "batch_update_scheduling_policy",
        description: "Updates an AWS Batch scheduling policy.",
        method: "POST",
        path: "/v1/updateschedulingpolicy",
        schema: z.object({
          arn: z.string().min(1),
          fairsharePolicy: z
            .object({
              shareDecaySeconds: z.number().int().optional(),
              computeReservation: z.number().int().min(0).max(99).optional(),
              shareDistribution: z
                .array(z.object({ shareIdentifier: z.string(), weightFactor: z.number() }))
                .optional(),
            })
            .optional(),
        }),
        run: (client, input) => client.updateSchedulingPolicy({ ...input }),
      },
      getClient
    ),
  ];
}

let defaultClient: BatchClient | undefined;

function getDefaultClient(): BatchClient {
  if (!defaultClient) {
    const baseUrl = process.env.BATCH_BASE_URL;
    defaultClient = new BatchClient(baseUrl ? { baseUrl } : {});
  }
  return defaultClient;
}

/** Every MCP tool, covering 100% of the OpenAPI operations. */
export const MCP_TOOLS: readonly McpTool[] = bindTools(getDefaultClient);

/** Builds a fresh set of MCP tools bound to a client with the given configuration. */
export function createMcpServer(config: BatchClientConfig = {}): McpTool[] {
  const client = new BatchClient(config);
  return bindTools(() => client);
}

/** Looks up a tool by name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with the given raw input. */
export async function callTool(name: string, input: unknown): Promise<JsonObject> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input);
}
