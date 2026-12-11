/**
 * Semantic MCP server for the AWS Compute Optimizer API (2019-11-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. Tool input is bounded and prototype-safe before it reaches a schema
 * (see {@link parseToolInput}), so oversized, deeply nested or polluting
 * payloads are refused without any backtracking work.
 */
import { z } from "zod";
import {
  ComputeOptimizerClient,
  type DeleteRecommendationPreferencesRequest,
  type DescribeRecommendationExportJobsRequest,
  type ExportRecommendationsRequest,
  type GetAutoScalingGroupRecommendationsRequest,
  type GetEBSVolumeRecommendationsRequest,
  type GetEC2InstanceRecommendationsRequest,
  type GetEC2RecommendationProjectedMetricsRequest,
  type GetECSServiceRecommendationProjectedMetricsRequest,
  type GetECSServiceRecommendationsRequest,
  type GetEffectiveRecommendationPreferencesRequest,
  type GetEnrollmentStatusesForOrganizationRequest,
  type GetLambdaFunctionRecommendationsRequest,
  type GetRecommendationPreferencesRequest,
  type GetRecommendationSummariesRequest,
  type JsonObject,
  type PutRecommendationPreferencesRequest,
  type UpdateEnrollmentStatusRequest,
} from "./client";
import { parseToolInput } from "./mcp-guard";

const TARGET_PREFIX = "/#X-Amz-Target=ComputeOptimizerService.";

/** Maximum length of a free-form identifier accepted by a schema. */
const MAX_ID = 2048;

const resourceTypeSchema = z
  .enum([
    "Ec2Instance",
    "AutoScalingGroup",
    "EbsVolume",
    "LambdaFunction",
    "NotApplicable",
    "EcsService",
  ])
  .describe("Target resource type of the recommendation preference.");

const scopeSchema = z
  .object({
    name: z
      .enum(["Organization", "AccountId", "ResourceArn"])
      .describe("Level at which the preference applies."),
    value: z
      .string()
      .min(1)
      .max(MAX_ID)
      .describe("Scope value: ALL_ACCOUNTS, a 12 digit account ID, or a resource ARN."),
  })
  .describe("Scope of a recommendation preference.");

const accountIdsSchema = z
  .array(z.string().regex(/^\d{12}$/))
  .max(100)
  .describe("12 digit Amazon Web Services account IDs.");

const arnsSchema = (what: string): z.ZodArray<z.ZodString> =>
  z.array(z.string().min(1).max(MAX_ID)).max(100).describe(`Amazon Resource Names of the ${what}.`);

const nextTokenSchema = z
  .string()
  .max(MAX_ID)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .describe("Maximum number of results to return with a single request (0-1000).");

const timestampSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("ISO-8601 timestamp, e.g. 2024-01-01T00:00:00Z.");

const statisticSchema = z.enum(["Maximum", "Average"]).describe("Statistic of the projected metrics.");

const filtersSchema = z
  .array(z.record(z.string().max(256), z.unknown()))
  .max(100)
  .describe("Filters narrowing the returned recommendations.");

const preferencesSchema = z
  .record(z.string().max(256), z.unknown())
  .describe("Recommendation preferences applied to the request.");

const s3DestinationConfigSchema = z
  .object({
    bucket: z.string().min(1).max(256).describe("Name of the destination Amazon S3 bucket."),
    keyPrefix: z.string().max(MAX_ID).describe("Object key prefix for the export.").optional(),
  })
  .describe("Destination Amazon S3 bucket and key prefix for the export job.");

const exportRequestSchema = z.object({
  accountIds: accountIdsSchema.optional(),
  filters: filtersSchema.optional(),
  fieldsToExport: z
    .array(z.string().max(256))
    .max(100)
    .optional()
    .describe("Recommendation fields to include in the export file."),
  s3DestinationConfig: s3DestinationConfigSchema,
  fileFormat: z.enum(["Csv"]).optional().describe("Format of the export file; only Csv is supported."),
  includeMemberAccounts: z
    .boolean()
    .optional()
    .describe("Whether to include organization member account recommendations."),
  recommendationPreferences: preferencesSchema.optional(),
});

const preferenceNamesSchema = z
  .array(
    z.enum(["EnhancedInfrastructureMetrics", "InferredWorkloadTypes", "ExternalMetricsPreference"])
  )
  .min(1)
  .max(3)
  .describe("Names of the recommendation preferences to delete.");

const externalMetricsPreferenceSchema = z
  .object({
    source: z
      .enum(["Datadog", "Dynatrace", "NewRelic", "Instana"])
      .describe("Provider of external metrics."),
  })
  .describe("External metrics provider preference.");

const preferenceStatusSchema = z
  .enum(["Active", "Inactive"])
  .describe("Activation status of the preference.");

const periodSchema = z
  .number()
  .int()
  .positive()
  .max(2_592_000)
  .describe("Granularity in seconds of the data points.");

const emptySchema = z.object({});

const instanceArnSchema = z.string().min(1).max(MAX_ID).describe("ARN of the instance.");

const serviceArnSchema = z
  .string()
  .min(1)
  .max(MAX_ID)
  .describe(
    "ARN identifying the Amazon ECS service, e.g. arn:aws:ecs:region:account:service/cluster/service."
  );

const resourceArnSchema = z
  .string()
  .min(1)
  .max(MAX_ID)
  .describe("ARN of the resource; only EC2 instance and Auto Scaling group ARNs are supported.");

const enrollmentStatusSchema = z
  .enum(["Active", "Inactive", "Pending", "Failed"])
  .describe("New enrollment status.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ComputeOptimizerClient) => Promise<unknown>;
}

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: ComputeOptimizerClient, input: unknown) => Promise<unknown>;
}

let sharedClient: ComputeOptimizerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComputeOptimizerClient {
  if (sharedClient === null) {
    sharedClient = new ComputeOptimizerClient();
  }
  return sharedClient;
}

const TOOL_DEFS: readonly ToolDef[] = [
  {
    name: "DeleteRecommendationPreferences",
    description: "Deletes a recommendation preference, such as enhanced infrastructure metrics.",
    inputSchema: z.object({
      resourceType: resourceTypeSchema,
      scope: scopeSchema.optional(),
      recommendationPreferenceNames: preferenceNamesSchema,
    }),
    invoke: (client, input) =>
      client.deleteRecommendationPreferences(input as DeleteRecommendationPreferencesRequest),
  },
  {
    name: "DescribeRecommendationExportJobs",
    description: "Describes recommendation export jobs created in the last seven days.",
    inputSchema: z.object({
      jobIds: z
        .array(z.string().max(256))
        .max(100)
        .optional()
        .describe("Identification numbers of the export jobs to return."),
      filters: filtersSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.describeRecommendationExportJobs(input as DescribeRecommendationExportJobsRequest),
  },
  {
    name: "ExportAutoScalingGroupRecommendations",
    description: "Exports Auto Scaling group recommendations to an Amazon S3 bucket.",
    inputSchema: exportRequestSchema,
    invoke: (client, input) =>
      client.exportAutoScalingGroupRecommendations(input as ExportRecommendationsRequest),
  },
  {
    name: "ExportEBSVolumeRecommendations",
    description: "Exports Amazon EBS volume recommendations to an Amazon S3 bucket.",
    inputSchema: exportRequestSchema,
    invoke: (client, input) =>
      client.exportEBSVolumeRecommendations(input as ExportRecommendationsRequest),
  },
  {
    name: "ExportEC2InstanceRecommendations",
    description: "Exports Amazon EC2 instance recommendations to an Amazon S3 bucket.",
    inputSchema: exportRequestSchema,
    invoke: (client, input) =>
      client.exportEC2InstanceRecommendations(input as ExportRecommendationsRequest),
  },
  {
    name: "ExportECSServiceRecommendations",
    description: "Exports Amazon ECS service recommendations to an Amazon S3 bucket.",
    inputSchema: exportRequestSchema,
    invoke: (client, input) =>
      client.exportECSServiceRecommendations(input as ExportRecommendationsRequest),
  },
  {
    name: "ExportLambdaFunctionRecommendations",
    description: "Exports Lambda function recommendations to an Amazon S3 bucket.",
    inputSchema: exportRequestSchema,
    invoke: (client, input) =>
      client.exportLambdaFunctionRecommendations(input as ExportRecommendationsRequest),
  },
  {
    name: "GetAutoScalingGroupRecommendations",
    description: "Returns Auto Scaling group recommendations for the account or a member account.",
    inputSchema: z.object({
      accountIds: accountIdsSchema.optional(),
      autoScalingGroupArns: arnsSchema("Auto Scaling groups").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      recommendationPreferences: preferencesSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getAutoScalingGroupRecommendations(input as GetAutoScalingGroupRecommendationsRequest),
  },
  {
    name: "GetEBSVolumeRecommendations",
    description: "Returns Amazon Elastic Block Store volume recommendations.",
    inputSchema: z.object({
      volumeArns: arnsSchema("volumes").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      accountIds: accountIdsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getEBSVolumeRecommendations(input as GetEBSVolumeRecommendationsRequest),
  },
  {
    name: "GetEC2InstanceRecommendations",
    description: "Returns Amazon EC2 instance recommendations.",
    inputSchema: z.object({
      instanceArns: arnsSchema("instances").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      accountIds: accountIdsSchema.optional(),
      recommendationPreferences: preferencesSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getEC2InstanceRecommendations(input as GetEC2InstanceRecommendationsRequest),
  },
  {
    name: "GetEC2RecommendationProjectedMetrics",
    description: "Returns the projected utilization metrics of Amazon EC2 instance recommendations.",
    inputSchema: z.object({
      instanceArn: instanceArnSchema,
      stat: statisticSchema,
      period: periodSchema,
      startTime: timestampSchema,
      endTime: timestampSchema,
      recommendationPreferences: preferencesSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getEC2RecommendationProjectedMetrics(
        input as GetEC2RecommendationProjectedMetricsRequest
      ),
  },
  {
    name: "GetECSServiceRecommendationProjectedMetrics",
    description: "Returns the projected metrics of Amazon ECS service recommendations.",
    inputSchema: z.object({
      serviceArn: serviceArnSchema,
      stat: statisticSchema,
      period: periodSchema,
      startTime: timestampSchema,
      endTime: timestampSchema,
    }),
    invoke: (client, input) =>
      client.getECSServiceRecommendationProjectedMetrics(
        input as GetECSServiceRecommendationProjectedMetricsRequest
      ),
  },
  {
    name: "GetECSServiceRecommendations",
    description: "Returns Amazon ECS service recommendations.",
    inputSchema: z.object({
      serviceArns: arnsSchema("Amazon ECS services").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      accountIds: accountIdsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getECSServiceRecommendations(input as GetECSServiceRecommendationsRequest),
  },
  {
    name: "GetEffectiveRecommendationPreferences",
    description: "Returns the recommendation preferences in effect for a given resource.",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    invoke: (client, input) =>
      client.getEffectiveRecommendationPreferences(
        input as GetEffectiveRecommendationPreferencesRequest
      ),
  },
  {
    name: "GetEnrollmentStatus",
    description: "Returns the enrollment (opt in) status of an account to the Compute Optimizer service.",
    inputSchema: emptySchema,
    invoke: (client) => client.getEnrollmentStatus({}),
  },
  {
    name: "GetEnrollmentStatusesForOrganization",
    description: "Returns the enrollment statuses of organization member accounts.",
    inputSchema: z.object({
      filters: filtersSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getEnrollmentStatusesForOrganization(
        input as GetEnrollmentStatusesForOrganizationRequest
      ),
  },
  {
    name: "GetLambdaFunctionRecommendations",
    description: "Returns Lambda function recommendations.",
    inputSchema: z.object({
      functionArns: arnsSchema("functions").optional(),
      accountIds: accountIdsSchema.optional(),
      filters: filtersSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getLambdaFunctionRecommendations(input as GetLambdaFunctionRecommendationsRequest),
  },
  {
    name: "GetRecommendationPreferences",
    description: "Returns existing recommendation preferences, such as enhanced infrastructure metrics.",
    inputSchema: z.object({
      resourceType: resourceTypeSchema,
      scope: scopeSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getRecommendationPreferences(input as GetRecommendationPreferencesRequest),
  },
  {
    name: "GetRecommendationSummaries",
    description: "Returns the optimization findings for an account.",
    inputSchema: z.object({
      accountIds: accountIdsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getRecommendationSummaries(input as GetRecommendationSummariesRequest),
  },
  {
    name: "PutRecommendationPreferences",
    description: "Creates a new recommendation preference or updates an existing one.",
    inputSchema: z.object({
      resourceType: resourceTypeSchema,
      scope: scopeSchema.optional(),
      enhancedInfrastructureMetrics: preferenceStatusSchema.optional(),
      inferredWorkloadTypes: preferenceStatusSchema.optional(),
      externalMetricsPreference: externalMetricsPreferenceSchema.optional(),
    }),
    invoke: (client, input) =>
      client.putRecommendationPreferences(input as PutRecommendationPreferencesRequest),
  },
  {
    name: "UpdateEnrollmentStatus",
    description: "Updates the enrollment (opt in and opt out) status of an account.",
    inputSchema: z.object({
      status: enrollmentStatusSchema,
      includeMemberAccounts: z
        .boolean()
        .optional()
        .describe("Whether to enroll member accounts of the organization."),
    }),
    invoke: (client, input) => client.updateEnrollmentStatus(input as UpdateEnrollmentStatusRequest),
  },
];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_DEFS.map((def) => ({
  name: def.name,
  description: def.description,
  method: "POST",
  path: TARGET_PREFIX + def.name,
  inputSchema: def.inputSchema,
  handler: async (input: unknown, client?: ComputeOptimizerClient): Promise<unknown> => {
    const parsed = parseToolInput(def.inputSchema, input);
    return def.invoke(client ?? getSharedClient(), parsed);
  },
}));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ComputeOptimizerClient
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
