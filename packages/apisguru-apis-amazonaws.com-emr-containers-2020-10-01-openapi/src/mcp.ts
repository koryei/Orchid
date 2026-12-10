/**
 * Semantic MCP server for Amazon EMR Containers (2020-10-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EmrContainersClient,
  type CancelJobRunInput,
  type CreateJobTemplateInput,
  type CreateManagedEndpointInput,
  type CreateVirtualClusterInput,
  type DeleteJobTemplateInput,
  type DeleteManagedEndpointInput,
  type DeleteVirtualClusterInput,
  type DescribeJobRunInput,
  type DescribeJobTemplateInput,
  type DescribeManagedEndpointInput,
  type DescribeVirtualClusterInput,
  type GetManagedEndpointSessionCredentialsInput,
  type JsonObject,
  type ListJobRunsInput,
  type ListJobTemplatesInput,
  type ListManagedEndpointsInput,
  type ListTagsForResourceInput,
  type ListVirtualClustersInput,
  type StartJobRunInput,
  type TagResourceInput,
  type UntagResourceInput,
} from "./client";

const resourceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-z]+$/)
  .describe("Resource identifier made of lowercase letters and digits, e.g. 8mqs9k2x1abcd2ef3ghi4jkl5mn.");

const arnSchema = z
  .string()
  .min(60)
  .max(500)
  .regex(/^arn:(aws[a-zA-Z0-9-]*):emr-containers:.+:(\d{12}):\/virtualclusters\/.+$/)
  .describe(
    "ARN of an EMR Containers resource, e.g. arn:aws:emr-containers:us-east-1:123456789012:/virtualclusters/abc123."
  );

const iamRoleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:(aws[a-zA-Z0-9-]*):iam::(\d{12})?:(role((\u002F)|(\u002F[\u0021-\u007F]+\u002F))[\w+=,.@-]+)$/)
  .describe("IAM role ARN assumed by the service, e.g. arn:aws:iam::123456789012:role/EMRContainersRole.");

const nameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.\-_/#A-Za-z0-9]+$/)
  .describe("Display name of the resource.");

const releaseLabelSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.\-_/A-Za-z0-9]+$/)
  .describe("Amazon EMR release version, e.g. emr-6.9.0-latest.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/.*\S.*/)
  .describe("Idempotency token; repeat the same token to retry a call safely.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/.*\S.*/)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z.number().int().describe("Maximum number of items to return in one page.");

const dateTimeSchema = z.string().describe("ISO-8601 timestamp, e.g. 2024-01-31T12:00:00Z.");

const tagMapSchema = z
  .record(z.string().min(0).max(256))
  .describe("Map of tag key to tag value, at most 50 entries.");

const tagKeyListSchema = z
  .array(
    z
      .string()
      .min(1)
      .max(128)
      .regex(/.*\S.*/)
  )
  .max(50)
  .describe("Tag keys to remove from the resource.");

const jobRunStateSchema = z
  .enum(["PENDING", "SUBMITTED", "RUNNING", "FAILED", "CANCELLED", "CANCEL_PENDING", "COMPLETED"])
  .describe("Lifecycle state of a job run.");

const virtualClusterStateSchema = z
  .enum(["RUNNING", "TERMINATING", "TERMINATED", "ARRESTED"])
  .describe("Lifecycle state of a virtual cluster.");

const endpointStateSchema = z
  .enum(["CREATING", "ACTIVE", "TERMINATING", "TERMINATED", "TERMINATED_WITH_ERRORS"])
  .describe("Lifecycle state of a managed endpoint.");

const endpointTypeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/.*\S.*/)
  .describe("Type of the managed endpoint, e.g. EMR_STUDIO.");

/** Nested configuration objects, expanded to a fixed depth. */
function configurationSchema(depth: number): z.ZodTypeAny {
  const base = z.object({
    classification: z.string().min(1).max(1024).describe("Application-specific configuration file name."),
    properties: z.record(z.string()).optional().describe("Settings changed in the classification."),
  });
  if (depth <= 0) {
    return base.describe("One Spark or Hadoop configuration classification.");
  }
  return base
    .extend({
      configurations: z
        .array(configurationSchema(depth - 1))
        .max(100)
        .optional()
        .describe("Nested configurations."),
    })
    .describe("One Spark or Hadoop configuration classification.");
}

const configurationListSchema = z
  .array(configurationSchema(3))
  .max(100)
  .describe("List of configuration classifications.");

const monitoringConfigurationSchema = z
  .object({
    persistentAppUI: z
      .enum(["ENABLED", "DISABLED"])
      .optional()
      .describe("Enable the persistent application UI."),
    cloudWatchMonitoringConfiguration: z
      .object({
        logGroupName: z.string().min(1).max(512).describe("CloudWatch log group receiving job logs."),
        logStreamNamePrefix: z.string().min(1).max(256).optional().describe("Prefix for log stream names."),
      })
      .optional(),
    s3MonitoringConfiguration: z
      .object({ logUri: z.string().min(1).describe("Amazon S3 destination URI for published logs.") })
      .optional(),
    containerLogRotationConfiguration: z
      .object({
        rotationSize: z.string().min(3).max(12).describe("Rotation threshold, e.g. 20MB."),
        maxFilesToKeep: z.number().int().min(1).max(50).describe("Files kept after rotation."),
      })
      .optional(),
  })
  .describe("Configuration setting for monitoring.");

const configurationOverridesSchema = z
  .object({
    applicationConfiguration: configurationListSchema.optional(),
    monitoringConfiguration: monitoringConfigurationSchema.optional(),
  })
  .describe("Configuration overrides applied to the job run or endpoint.");

const jobDriverSchema = z
  .object({
    sparkSubmitJobDriver: z
      .object({
        entryPoint: z.string().min(1).max(256).describe("Entry point of the job application."),
        entryPointArguments: z.array(z.string()).optional().describe("Arguments passed to the application."),
        sparkSubmitParameters: z
          .string()
          .min(1)
          .max(102400)
          .optional()
          .describe("Spark submit parameters."),
      })
      .optional(),
    sparkSqlJobDriver: z
      .object({
        entryPoint: z.string().min(1).max(256).optional().describe("SQL file to execute."),
        sparkSqlParameters: z.string().min(1).max(102400).optional().describe("Spark SQL parameters."),
      })
      .optional(),
  })
  .describe("Driver the job runs on; supply exactly one of the two drivers.");

const retryPolicyConfigurationSchema = z
  .object({ maxAttempts: z.number().int().describe("Maximum attempts on the job's driver.") })
  .describe("Retry policy of the job run.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EmrContainersClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EmrContainersClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EmrContainersClient) => Promise<unknown>;
}

const PATHS = {
  jobRun: "/virtualclusters/{virtualClusterId}/jobruns/{jobRunId}",
  jobTemplates: "/jobtemplates",
  jobTemplate: "/jobtemplates/{templateId}",
  endpoints: "/virtualclusters/{virtualClusterId}/endpoints",
  endpoint: "/virtualclusters/{virtualClusterId}/endpoints/{endpointId}",
  endpointCredentials: "/virtualclusters/{virtualClusterId}/endpoints/{endpointId}/credentials",
  virtualClusters: "/virtualclusters",
  virtualCluster: "/virtualclusters/{virtualClusterId}",
  jobRuns: "/virtualclusters/{virtualClusterId}/jobruns",
  tags: "/tags/{resourceArn}",
  tagKeys: "/tags/{resourceArn}#tagKeys",
} as const;

let sharedClient: EmrContainersClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EmrContainersClient {
  if (sharedClient === null) {
    sharedClient = new EmrContainersClient();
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
    handler: (input: unknown, client?: EmrContainersClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const virtualClusterOnly = z.object({ virtualClusterId: resourceIdSchema });

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelJobRun",
    description: "Cancels a job run submitted to Amazon EMR on EKS.",
    method: "DELETE",
    path: PATHS.jobRun,
    inputSchema: z.object({ virtualClusterId: resourceIdSchema, jobRunId: resourceIdSchema }),
    handler: (input, client) => client.cancelJobRun(input as CancelJobRunInput),
  }),
  defineTool({
    name: "DescribeJobRun",
    description: "Displays detailed information about a job run.",
    method: "GET",
    path: PATHS.jobRun,
    inputSchema: z.object({ virtualClusterId: resourceIdSchema, jobRunId: resourceIdSchema }),
    handler: (input, client) => client.describeJobRun(input as DescribeJobRunInput),
  }),
  defineTool({
    name: "CreateJobTemplate",
    description: "Creates a job template holding reusable StartJobRun request values.",
    method: "POST",
    path: PATHS.jobTemplates,
    inputSchema: z.object({
      name: nameSchema,
      clientToken: clientTokenSchema,
      jobTemplateData: z
        .object({
          executionRoleArn: iamRoleArnSchema,
          releaseLabel: releaseLabelSchema,
          configurationOverrides: z.object({}).passthrough().optional(),
          jobDriver: jobDriverSchema,
          parameterConfiguration: z.record(z.object({}).passthrough()).optional(),
          jobTags: tagMapSchema.optional(),
        })
        .describe("Values of StartJobRun requests reused by the template."),
      tags: tagMapSchema.optional(),
      kmsKeyArn: z
        .string()
        .min(3)
        .max(2048)
        .optional()
        .describe("KMS key ARN used to encrypt the job template."),
    }),
    handler: (input, client) => client.createJobTemplate(input as CreateJobTemplateInput),
  }),
  defineTool({
    name: "ListJobTemplates",
    description: "Lists job templates, optionally filtered by creation time.",
    method: "GET",
    path: PATHS.jobTemplates,
    inputSchema: z.object({
      createdAfter: dateTimeSchema.optional(),
      createdBefore: dateTimeSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listJobTemplates(input as ListJobTemplatesInput),
  }),
  defineTool({
    name: "CreateManagedEndpoint",
    description: "Creates a managed endpoint connecting EMR Studio to EMR on EKS.",
    method: "POST",
    path: PATHS.endpoints,
    inputSchema: virtualClusterOnly.extend({
      name: nameSchema,
      type: endpointTypeSchema,
      releaseLabel: releaseLabelSchema,
      executionRoleArn: iamRoleArnSchema,
      clientToken: clientTokenSchema,
      certificateArn: z
        .string()
        .min(44)
        .max(2048)
        .optional()
        .describe("ACM certificate ARN (deprecated)."),
      configurationOverrides: configurationOverridesSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createManagedEndpoint(input as CreateManagedEndpointInput),
  }),
  defineTool({
    name: "ListManagedEndpoints",
    description: "Lists managed endpoints of a virtual cluster.",
    method: "GET",
    path: PATHS.endpoints,
    inputSchema: virtualClusterOnly.extend({
      createdBefore: dateTimeSchema.optional(),
      createdAfter: dateTimeSchema.optional(),
      types: z.array(endpointTypeSchema).max(10).optional(),
      states: z.array(endpointStateSchema).max(10).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listManagedEndpoints(input as ListManagedEndpointsInput),
  }),
  defineTool({
    name: "CreateVirtualCluster",
    description: "Creates a virtual cluster backed by an Amazon EKS namespace.",
    method: "POST",
    path: PATHS.virtualClusters,
    inputSchema: z.object({
      name: nameSchema,
      containerProvider: z.object({
        type: z.enum(["EKS"]).describe("Container provider type; EKS is the only supported value."),
        id: z
          .string()
          .min(1)
          .max(100)
          .regex(/^[0-9A-Za-z][A-Za-z0-9\-_]*/)
          .describe("ID of the Amazon EKS cluster."),
        info: z
          .object({ eksInfo: z.object({ namespace: z.string().min(1).max(63).optional() }).optional() })
          .optional(),
      }),
      clientToken: clientTokenSchema,
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createVirtualCluster(input as CreateVirtualClusterInput),
  }),
  defineTool({
    name: "ListVirtualClusters",
    description: "Lists virtual clusters with optional provider, state and time filters.",
    method: "GET",
    path: PATHS.virtualClusters,
    inputSchema: z.object({
      containerProviderId: z.string().min(1).max(1024).optional(),
      containerProviderType: z.enum(["EKS"]).optional(),
      createdAfter: dateTimeSchema.optional(),
      createdBefore: dateTimeSchema.optional(),
      states: z.array(virtualClusterStateSchema).max(10).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listVirtualClusters(input as ListVirtualClustersInput),
  }),
  defineTool({
    name: "DeleteJobTemplate",
    description: "Deletes a job template.",
    method: "DELETE",
    path: PATHS.jobTemplate,
    inputSchema: z.object({ templateId: resourceIdSchema }),
    handler: (input, client) => client.deleteJobTemplate(input as DeleteJobTemplateInput),
  }),
  defineTool({
    name: "DescribeJobTemplate",
    description: "Displays detailed information about a job template.",
    method: "GET",
    path: PATHS.jobTemplate,
    inputSchema: z.object({ templateId: resourceIdSchema }),
    handler: (input, client) => client.describeJobTemplate(input as DescribeJobTemplateInput),
  }),
  defineTool({
    name: "DeleteManagedEndpoint",
    description: "Deletes a managed endpoint.",
    method: "DELETE",
    path: PATHS.endpoint,
    inputSchema: z.object({ virtualClusterId: resourceIdSchema, endpointId: resourceIdSchema }),
    handler: (input, client) => client.deleteManagedEndpoint(input as DeleteManagedEndpointInput),
  }),
  defineTool({
    name: "DescribeManagedEndpoint",
    description: "Displays detailed information about a managed endpoint.",
    method: "GET",
    path: PATHS.endpoint,
    inputSchema: z.object({ virtualClusterId: resourceIdSchema, endpointId: resourceIdSchema }),
    handler: (input, client) => client.describeManagedEndpoint(input as DescribeManagedEndpointInput),
  }),
  defineTool({
    name: "DeleteVirtualCluster",
    description: "Deletes a virtual cluster.",
    method: "DELETE",
    path: PATHS.virtualCluster,
    inputSchema: z.object({ virtualClusterId: resourceIdSchema }),
    handler: (input, client) => client.deleteVirtualCluster(input as DeleteVirtualClusterInput),
  }),
  defineTool({
    name: "DescribeVirtualCluster",
    description: "Displays detailed information about a virtual cluster.",
    method: "GET",
    path: PATHS.virtualCluster,
    inputSchema: z.object({ virtualClusterId: resourceIdSchema }),
    handler: (input, client) => client.describeVirtualCluster(input as DescribeVirtualClusterInput),
  }),
  defineTool({
    name: "GetManagedEndpointSessionCredentials",
    description: "Generates a session token to connect to a managed endpoint.",
    method: "POST",
    path: PATHS.endpointCredentials,
    inputSchema: z.object({
      virtualClusterId: z.string().min(1).max(2048).describe("ARN or ID of the virtual cluster."),
      endpointId: z.string().min(1).max(2048).describe("ARN or ID of the managed endpoint."),
      executionRoleArn: iamRoleArnSchema,
      credentialType: z
        .string()
        .min(1)
        .max(64)
        .regex(/^.*\S.*$/)
        .describe("Type of token requested; TOKEN."),
      durationInSeconds: z.number().int().optional().describe("Token lifetime; default 15 minutes."),
      logContext: z
        .string()
        .min(3)
        .max(63)
        .optional()
        .describe("Identifier separating execution log sections."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.getManagedEndpointSessionCredentials(input as GetManagedEndpointSessionCredentialsInput),
  }),
  defineTool({
    name: "ListJobRuns",
    description: "Lists job runs of a virtual cluster.",
    method: "GET",
    path: PATHS.jobRuns,
    inputSchema: virtualClusterOnly.extend({
      createdBefore: dateTimeSchema.optional(),
      createdAfter: dateTimeSchema.optional(),
      name: nameSchema.optional(),
      states: z.array(jobRunStateSchema).max(10).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listJobRuns(input as ListJobRunsInput),
  }),
  defineTool({
    name: "StartJobRun",
    description: "Starts a job run on a virtual cluster.",
    method: "POST",
    path: PATHS.jobRuns,
    inputSchema: virtualClusterOnly.extend({
      name: nameSchema.optional(),
      clientToken: clientTokenSchema,
      executionRoleArn: iamRoleArnSchema.optional(),
      releaseLabel: releaseLabelSchema.optional(),
      jobDriver: jobDriverSchema.optional(),
      configurationOverrides: configurationOverridesSchema.optional(),
      tags: tagMapSchema.optional(),
      jobTemplateId: resourceIdSchema.optional(),
      jobTemplateParameters: z.record(z.string().min(1).max(1024)).optional(),
      retryPolicyConfiguration: retryPolicyConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.startJobRun(input as StartJobRunInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a resource.",
    method: "GET",
    path: PATHS.tags,
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns tags to a resource.",
    method: "POST",
    path: PATHS.tags,
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagMapSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "DELETE",
    path: PATHS.tagKeys,
    inputSchema: z.object({ resourceArn: arnSchema, tagKeys: tagKeyListSchema }),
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
  client?: EmrContainersClient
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
