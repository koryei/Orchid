/**
 * Semantic MCP server for Amazon EMR Serverless (2021-07-13).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EmrServerlessClient,
  type CancelJobRunInput,
  type CreateApplicationInput,
  type DeleteApplicationInput,
  type GetApplicationInput,
  type GetDashboardForJobRunInput,
  type GetJobRunInput,
  type JsonObject,
  type ListApplicationsInput,
  type ListJobRunsInput,
  type ListTagsForResourceInput,
  type StartApplicationInput,
  type StartJobRunInput,
  type StopApplicationInput,
  type TagResourceInput,
  type UntagResourceInput,
  type UpdateApplicationInput,
} from "./client";

const applicationIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-z]+$/)
  .describe("Application identifier made of lowercase letters and digits, e.g. 00f1abcd2efg3hij.");

const jobRunIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-z]+$/)
  .describe("Job run identifier made of lowercase letters and digits, e.g. 00f1abcd2efg3hij.");

const resourceArnSchema = z
  .string()
  .min(60)
  .max(1024)
  .regex(
    /^arn:(aws[a-zA-Z0-9-]*):emr-serverless:.+:(\d{12}):\/applications\/[0-9a-zA-Z]+(\/jobruns\/[0-9a-zA-Z]+)?$/
  )
  .describe(
    "ARN of an EMR Serverless application or job run, e.g. arn:aws:emr-serverless:us-east-1:123456789012:/applications/00f1abcd2efg3hij."
  );

const iamRoleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(
    /^arn:(aws[a-zA-Z0-9-]*):iam::(\d{12})?:(role((\u002F)|(\u002F[\u0021-\u007F]+\u002F))[\w+=,.@-]+)$/
  )
  .describe("IAM role ARN assumed by the service, e.g. arn:aws:iam::123456789012:role/EMRServerlessRole.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Idempotency token; repeat the same token to retry a call safely.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9_=-]+$/)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return in one page, between 1 and 50.");

const dateTimeSchema = z.string().describe("ISO-8601 timestamp, e.g. 2024-01-31T12:00:00Z.");

const tagMapSchema = z
  .record(
    z
      .string()
      .min(0)
      .max(256)
      .regex(/^[A-Za-z0-9 /_.:=+@-]*$/)
  )
  .describe("Map of tag key to tag value, at most 200 entries.");

const tagKeyListSchema = z
  .array(
    z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9 /_.:=+@-]+$/)
  )
  .min(1)
  .max(200)
  .describe("Tag keys to remove from the resource.");

const applicationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._/#-]+$/)
  .describe("Display name of the application.");

const releaseLabelSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._/-]+$/)
  .describe("Amazon EMR release label, e.g. emr-6.9.0.");

const engineTypeSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Application type, such as Spark or Hive.");

const applicationStateSchema = z
  .enum(["CREATING", "CREATED", "STARTING", "STARTED", "STOPPING", "STOPPED", "TERMINATED"])
  .describe("Lifecycle state of an application.");

const jobRunStateSchema = z
  .enum(["SUBMITTED", "PENDING", "SCHEDULED", "RUNNING", "SUCCESS", "FAILED", "CANCELLING", "CANCELLED"])
  .describe("Lifecycle state of a job run.");

const architectureSchema = z
  .enum(["ARM64", "X86_64"])
  .describe("CPU architecture of the application.");

const cpuSizeSchema = z
  .string()
  .min(1)
  .max(15)
  .regex(/^[1-9][0-9]*(\s)?(vCPU|vcpu|VCPU)?$/)
  .describe("CPU size, e.g. 2 vCPU.");

const memorySizeSchema = z
  .string()
  .min(1)
  .max(15)
  .regex(/^[1-9][0-9]*(\s)?(GB|gb|gB|Gb)?$/)
  .describe("Memory size, e.g. 8 GB.");

const diskSizeSchema = z
  .string()
  .min(1)
  .max(15)
  .regex(/^[1-9][0-9]*(\s)?(GB|gb|gB|Gb)$/)
  .describe("Disk size, e.g. 20 GB.");

const imageUriSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("URI of an image in the Amazon ECR registry, e.g. 123456789012.dkr.ecr.us-east-1.amazonaws.com/repo:tag.");

const workerResourceConfigSchema = z
  .object({
    cpu: cpuSizeSchema,
    memory: memorySizeSchema,
    disk: diskSizeSchema.optional(),
  })
  .describe("Cumulative configuration requirements for every worker instance of the worker type.");

const initialCapacityConfigSchema = z
  .object({
    workerCount: z.number().int().min(1).max(1_000_000).describe("Number of workers in the initial capacity."),
    workerConfiguration: workerResourceConfigSchema.optional(),
  })
  .describe("Initial capacity configuration per worker.");

const initialCapacitySchema = z
  .record(initialCapacityConfigSchema)
  .describe("Initial capacity keyed by worker type, at most 10 entries.");

const maximumCapacitySchema = z
  .object({
    cpu: cpuSizeSchema,
    memory: memorySizeSchema,
    disk: diskSizeSchema.optional(),
  })
  .describe("Maximum allowed cumulative resources for an application.");

const autoStartConfigurationSchema = z
  .object({ enabled: z.boolean().optional().describe("Start the application on job submission.") })
  .describe("Auto-start configuration of an application.");

const autoStopConfigurationSchema = z
  .object({
    enabled: z.boolean().optional().describe("Stop the application when idle."),
    idleTimeoutMinutes: z
      .number()
      .int()
      .min(1)
      .max(10080)
      .optional()
      .describe("Idle minutes before the application stops; defaults to 15."),
  })
  .describe("Auto-stop configuration of an application.");

const networkConfigurationSchema = z
  .object({
    subnetIds: z.array(z.string().min(1).max(32)).max(16).optional().describe("Subnet IDs for VPC connectivity."),
    securityGroupIds: z
      .array(z.string().min(1).max(32))
      .max(5)
      .optional()
      .describe("Security group IDs for VPC connectivity."),
  })
  .describe("VPC connectivity settings for an application.");

const imageConfigurationInputSchema = z
  .object({ imageUri: imageUriSchema.optional() })
  .describe("Image configuration applied to all worker types.");

const workerTypeSpecificationsSchema = z
  .record(
    z.object({ imageConfiguration: imageConfigurationInputSchema.optional() }).describe("Specification of one worker type.")
  )
  .describe("Specifications keyed by worker type, e.g. Driver or Executor.");

const sparkSubmitSchema = z
  .object({
    entryPoint: z.string().min(1).max(256).describe("Entry point of the Spark application."),
    entryPointArguments: z.array(z.string().min(1).max(10280)).optional().describe("Arguments passed to the application."),
    sparkSubmitParameters: z.string().min(1).max(102400).optional().describe("Spark submit parameters."),
  })
  .describe("Spark submit job driver.");

const hiveSchema = z
  .object({
    query: z.string().min(1).max(10280).describe("Hive query to execute."),
    initQueryFile: z.string().min(1).max(256).optional().describe("Initialization query file."),
    parameters: z.string().min(1).max(102400).optional().describe("Hive CLI parameters."),
  })
  .describe("Hive job driver.");

const jobDriverSchema = z
  .object({
    sparkSubmit: sparkSubmitSchema.optional(),
    hive: hiveSchema.optional(),
  })
  .describe("Driver the job runs on; supply exactly one of the two drivers.");

function configurationSchema(depth: number): z.ZodTypeAny {
  const base = z.object({
    classification: z.string().min(1).max(1024).describe("Application-specific configuration file name."),
    properties: z.record(z.string()).optional().describe("Settings changed in the classification."),
  });
  if (depth <= 0) {
    return base.describe("One Spark or Hive configuration classification.");
  }
  return base
    .extend({
      configurations: z
        .array(configurationSchema(depth - 1))
        .max(100)
        .optional()
        .describe("Nested configurations."),
    })
    .describe("One Spark or Hive configuration classification.");
}

const configurationListSchema = z
  .array(configurationSchema(3))
  .max(100)
  .describe("List of configuration classifications.");

const monitoringConfigurationSchema = z
  .object({
    s3MonitoringConfiguration: z
      .object({
        logUri: z.string().min(1).max(10280).describe("Amazon S3 destination URI for published logs."),
        encryptionKeyArn: z.string().min(20).max(2048).optional().describe("KMS key ARN encrypting the logs."),
      })
      .optional(),
    managedPersistenceMonitoringConfiguration: z
      .object({
        enabled: z.boolean().optional().describe("Enable managed logging; defaults to true."),
        encryptionKeyArn: z.string().min(20).max(2048).optional().describe("KMS key ARN for managed logs."),
      })
      .optional(),
    cloudWatchLoggingConfiguration: z
      .object({
        enabled: z.boolean().describe("Enables CloudWatch logging."),
        logGroupName: z.string().min(1).max(512).optional().describe("CloudWatch log group receiving job logs."),
        logStreamNamePrefix: z.string().min(1).max(512).optional().describe("Prefix for log stream names."),
        encryptionKeyArn: z.string().min(20).max(2048).optional().describe("KMS key ARN for CloudWatch logs."),
        logTypes: z.record(z.array(z.string().min(1).max(50)).min(1).max(5)).optional().describe("Log types to publish."),
      })
      .optional(),
  })
  .describe("Monitoring configuration of a job run.");

const configurationOverridesSchema = z
  .object({
    applicationConfiguration: configurationListSchema.optional(),
    monitoringConfiguration: monitoringConfigurationSchema.optional(),
  })
  .describe("Configuration overrides applied to the job run.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EmrServerlessClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EmrServerlessClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EmrServerlessClient) => Promise<unknown>;
}

const PATHS = {
  jobRun: "/applications/{applicationId}/jobruns/{jobRunId}",
  applications: "/applications",
  application: "/applications/{applicationId}",
  dashboard: "/applications/{applicationId}/jobruns/{jobRunId}/dashboard",
  jobRuns: "/applications/{applicationId}/jobruns",
  tags: "/tags/{resourceArn}",
  tagKeys: "/tags/{resourceArn}#tagKeys",
  start: "/applications/{applicationId}/start",
  stop: "/applications/{applicationId}/stop",
} as const;

let sharedClient: EmrServerlessClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EmrServerlessClient {
  if (sharedClient === null) {
    sharedClient = new EmrServerlessClient();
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
    handler: (input: unknown, client?: EmrServerlessClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const applicationOnly = z.object({ applicationId: applicationIdSchema });

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelJobRun",
    description: "Cancels a job run submitted to an EMR Serverless application.",
    method: "DELETE",
    path: PATHS.jobRun,
    inputSchema: z.object({ applicationId: applicationIdSchema, jobRunId: jobRunIdSchema }),
    handler: (input, client) => client.cancelJobRun(input as CancelJobRunInput),
  }),
  defineTool({
    name: "GetJobRun",
    description: "Displays detailed information about a job run.",
    method: "GET",
    path: PATHS.jobRun,
    inputSchema: z.object({ applicationId: applicationIdSchema, jobRunId: jobRunIdSchema }),
    handler: (input, client) => client.getJobRun(input as GetJobRunInput),
  }),
  defineTool({
    name: "CreateApplication",
    description: "Creates an EMR Serverless application that runs Spark or Hive jobs.",
    method: "POST",
    path: PATHS.applications,
    inputSchema: z.object({
      name: applicationNameSchema.optional(),
      releaseLabel: releaseLabelSchema,
      type: engineTypeSchema,
      clientToken: clientTokenSchema,
      initialCapacity: initialCapacitySchema.optional(),
      maximumCapacity: maximumCapacitySchema.optional(),
      tags: tagMapSchema.optional(),
      autoStartConfiguration: autoStartConfigurationSchema.optional(),
      autoStopConfiguration: autoStopConfigurationSchema.optional(),
      networkConfiguration: networkConfigurationSchema.optional(),
      architecture: architectureSchema.optional(),
      imageConfiguration: imageConfigurationInputSchema.optional(),
      workerTypeSpecifications: workerTypeSpecificationsSchema.optional(),
    }),
    handler: (input, client) => client.createApplication(input as CreateApplicationInput),
  }),
  defineTool({
    name: "ListApplications",
    description: "Lists applications, optionally filtered by state.",
    method: "GET",
    path: PATHS.applications,
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      states: z.array(applicationStateSchema).min(1).max(7).optional().describe("Filter applications by state."),
    }),
    handler: (input, client) => client.listApplications(input as ListApplicationsInput),
  }),
  defineTool({
    name: "DeleteApplication",
    description: "Deletes an application that is stopped or still in the created state.",
    method: "DELETE",
    path: PATHS.application,
    inputSchema: applicationOnly,
    handler: (input, client) => client.deleteApplication(input as DeleteApplicationInput),
  }),
  defineTool({
    name: "GetApplication",
    description: "Displays detailed information about a specified application.",
    method: "GET",
    path: PATHS.application,
    inputSchema: applicationOnly,
    handler: (input, client) => client.getApplication(input as GetApplicationInput),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates a specified application that is stopped or still in the created state.",
    method: "PATCH",
    path: PATHS.application,
    inputSchema: applicationOnly.extend({
      clientToken: clientTokenSchema,
      initialCapacity: initialCapacitySchema.optional(),
      maximumCapacity: maximumCapacitySchema.optional(),
      autoStartConfiguration: autoStartConfigurationSchema.optional(),
      autoStopConfiguration: autoStopConfigurationSchema.optional(),
      networkConfiguration: networkConfigurationSchema.optional(),
      architecture: architectureSchema.optional(),
      imageConfiguration: imageConfigurationInputSchema.optional(),
      workerTypeSpecifications: workerTypeSpecificationsSchema.optional(),
      releaseLabel: releaseLabelSchema.optional(),
    }),
    handler: (input, client) => client.updateApplication(input as UpdateApplicationInput),
  }),
  defineTool({
    name: "GetDashboardForJobRun",
    description: "Creates and returns a URL that you can use to access the application UIs for a job run.",
    method: "GET",
    path: PATHS.dashboard,
    inputSchema: z.object({ applicationId: applicationIdSchema, jobRunId: jobRunIdSchema }),
    handler: (input, client) => client.getDashboardForJobRun(input as GetDashboardForJobRunInput),
  }),
  defineTool({
    name: "ListJobRuns",
    description: "Lists job runs of an application, optionally filtered by state and creation time.",
    method: "GET",
    path: PATHS.jobRuns,
    inputSchema: applicationOnly.extend({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      createdAtAfter: dateTimeSchema.optional(),
      createdAtBefore: dateTimeSchema.optional(),
      states: z.array(jobRunStateSchema).max(8).optional().describe("Filter job runs by state."),
    }),
    handler: (input, client) => client.listJobRuns(input as ListJobRunsInput),
  }),
  defineTool({
    name: "StartJobRun",
    description: "Starts a job run on an EMR Serverless application.",
    method: "POST",
    path: PATHS.jobRuns,
    inputSchema: applicationOnly.extend({
      clientToken: clientTokenSchema,
      executionRoleArn: iamRoleArnSchema,
      jobDriver: jobDriverSchema.optional(),
      configurationOverrides: configurationOverridesSchema.optional(),
      tags: tagMapSchema.optional(),
      executionTimeoutMinutes: z
        .number()
        .int()
        .min(0)
        .max(1_000_000)
        .optional()
        .describe("Maximum duration in minutes before the job run is cancelled."),
      name: z.string().min(1).max(256).optional().describe("Optional job run name; need not be unique."),
    }),
    handler: (input, client) => client.startJobRun(input as StartJobRunInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to an application or job run resource.",
    method: "GET",
    path: PATHS.tags,
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns tags to an application or job run resource.",
    method: "POST",
    path: PATHS.tags,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "StartApplication",
    description: "Starts a specified application and initializes initial capacity if configured.",
    method: "POST",
    path: PATHS.start,
    inputSchema: applicationOnly,
    handler: (input, client) => client.startApplication(input as StartApplicationInput),
  }),
  defineTool({
    name: "StopApplication",
    description: "Stops a specified application and releases initial capacity if configured.",
    method: "POST",
    path: PATHS.stop,
    inputSchema: applicationOnly,
    handler: (input, client) => client.stopApplication(input as StopApplicationInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an application or job run resource.",
    method: "DELETE",
    path: PATHS.tagKeys,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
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
  client?: EmrServerlessClient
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
