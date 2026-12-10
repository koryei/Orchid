/**
 * Semantic MCP server for the AWS Compute Optimizer API (2019-11-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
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

const resourceTypeSchema = z
  .enum(["Ec2Instance", "AutoScalingGroup", "EbsVolume", "LambdaFunction", "NotApplicable", "EcsService"])
  .describe("Target resource type of the recommendation preference.");

const scopeSchema = z
  .object({
    name: z
      .enum(["Organization", "AccountId", "ResourceArn"])
      .describe("Level at which the preference applies."),
    value: z
      .string()
      .min(1)
      .describe("Scope value: ALL_ACCOUNTS, a 12 digit account ID, or a resource ARN."),
  })
  .describe("Scope of a recommendation preference.");

const accountIdsSchema = z
  .array(z.string().regex(/^\d{12}$/))
  .describe("12 digit Amazon Web Services account IDs.");

const arnsSchema = (what: string): z.ZodArray<z.ZodString> =>
  z.array(z.string().min(1)).describe(`Amazon Resource Names of the ${what}.`);

const nextTokenSchema = z
  .string()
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
  .describe("ISO-8601 timestamp, e.g. 2024-01-01T00:00:00Z.");

const statisticSchema = z
  .enum(["Maximum", "Average"])
  .describe("Statistic of the projected metrics.");

const filtersSchema = z
  .array(z.record(z.string(), z.unknown()))
  .describe("Filters narrowing the returned recommendations.");

const s3DestinationConfigSchema = z
  .object({
    bucket: z.string().min(1).describe("Name of the destination Amazon S3 bucket."),
    keyPrefix: z.string().describe("Object key prefix for the export.").optional(),
  })
  .describe("Destination Amazon S3 bucket and key prefix for the export job.");

const exportRequestSchema = z.object({
  accountIds: accountIdsSchema.optional(),
  filters: filtersSchema.optional(),
  fieldsToExport: z
    .array(z.string())
    .optional()
    .describe("Recommendation fields to include in the export file."),
  s3DestinationConfig: s3DestinationConfigSchema,
  fileFormat: z.enum(["Csv"]).optional().describe("Format of the export file; only Csv is supported."),
  includeMemberAccounts: z
    .boolean()
    .optional()
    .describe("Whether to include organization member account recommendations."),
  recommendationPreferences: z
    .record(z.string(), z.unknown())
    .optional()
    .describe("Preferences applied to the exported recommendations."),
});

const preferenceNamesSchema = z
  .array(z.enum(["EnhancedInfrastructureMetrics", "InferredWorkloadTypes", "ExternalMetricsPreference"]))
  .min(1)
  .describe("Names of the recommendation preferences to delete.");

const externalMetricsPreferenceSchema = z
  .object({
    source: z.enum(["Datadog", "Dynatrace", "NewRelic", "Instana"]).describe("Provider of external metrics."),
  })
  .describe("External metrics provider preference.");

const preferenceStatusSchema = z
  .enum(["Active", "Inactive"])
  .describe("Activation status of the preference.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ComputeOptimizerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ComputeOptimizerClient) => Promise<unknown>;
}

let sharedClient: ComputeOptimizerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ComputeOptimizerClient {
  if (sharedClient === null) {
    sharedClient = new ComputeOptimizerClient();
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
    handler: (input: unknown, client?: ComputeOptimizerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteRecommendationPreferences",
    description: "Deletes a recommendation preference, such as enhanced infrastructure metrics.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.DeleteRecommendationPreferences",
    inputSchema: z.object({
      resourceType: resourceTypeSchema,
      scope: scopeSchema.optional(),
      recommendationPreferenceNames: preferenceNamesSchema,
    }),
    handler: (input, client) =>
      client.deleteRecommendationPreferences(input as DeleteRecommendationPreferencesRequest),
  }),
  defineTool({
    name: "DescribeRecommendationExportJobs",
    description: "Describes recommendation export jobs created in the last seven days.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.DescribeRecommendationExportJobs",
    inputSchema: z.object({
      jobIds: z.array(z.string()).optional().describe("Identification numbers of the export jobs to return."),
      filters: filtersSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeRecommendationExportJobs(input as DescribeRecommendationExportJobsRequest),
  }),
  defineTool({
    name: "ExportAutoScalingGroupRecommendations",
    description: "Exports Auto Scaling group recommendations to an Amazon S3 bucket.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportAutoScalingGroupRecommendations",
    inputSchema: exportRequestSchema,
    handler: (input, client) =>
      client.exportAutoScalingGroupRecommendations(input as ExportRecommendationsRequest),
  }),
  defineTool({
    name: "ExportEBSVolumeRecommendations",
    description: "Exports Amazon EBS volume recommendations to an Amazon S3 bucket.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportEBSVolumeRecommendations",
    inputSchema: exportRequestSchema,
    handler: (input, client) =>
      client.exportEBSVolumeRecommendations(input as ExportRecommendationsRequest),
  }),
  defineTool({
    name: "ExportEC2InstanceRecommendations",
    description: "Exports Amazon EC2 instance recommendations to an Amazon S3 bucket.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportEC2InstanceRecommendations",
    inputSchema: exportRequestSchema,
    handler: (input, client) =>
      client.exportEC2InstanceRecommendations(input as ExportRecommendationsRequest),
  }),
  defineTool({
    name: "ExportECSServiceRecommendations",
    description: "Exports Amazon ECS service recommendations to an Amazon S3 bucket.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportECSServiceRecommendations",
    inputSchema: exportRequestSchema,
    handler: (input, client) =>
      client.exportECSServiceRecommendations(input as ExportRecommendationsRequest),
  }),
  defineTool({
    name: "ExportLambdaFunctionRecommendations",
    description: "Exports Lambda function recommendations to an Amazon S3 bucket.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.ExportLambdaFunctionRecommendations",
    inputSchema: exportRequestSchema,
    handler: (input, client) =>
      client.exportLambdaFunctionRecommendations(input as ExportRecommendationsRequest),
  }),
  defineTool({
    name: "GetAutoScalingGroupRecommendations",
    description: "Returns Auto Scaling group recommendations for the account or a member account.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetAutoScalingGroupRecommendations",
    inputSchema: z.object({
      accountIds: accountIdsSchema.optional(),
      autoScalingGroupArns: arnsSchema("Auto Scaling groups").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      recommendationPreferences: z.record(z.string(), z.unknown()).optional(),
    }),
    handler: (input, client) =>
      client.getAutoScalingGroupRecommendations(input as GetAutoScalingGroupRecommendationsRequest),
  }),
  defineTool({
    name: "GetEBSVolumeRecommendations",
    description: "Returns Amazon Elastic Block Store volume recommendations.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEBSVolumeRecommendations",
    inputSchema: z.object({
      volumeArns: arnsSchema("volumes").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      accountIds: accountIdsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getEBSVolumeRecommendations(input as GetEBSVolumeRecommendationsRequest),
  }),
  defineTool({
    name: "GetEC2InstanceRecommendations",
    description: "Returns Amazon EC2 instance recommendations.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEC2InstanceRecommendations",
    inputSchema: z.object({
      instanceArns: arnsSchema("instances").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      accountIds: accountIdsSchema.optional(),
      recommendationPreferences: z.record(z.string(), z.unknown()).optional(),
    }),
    handler: (input, client) =>
      client.getEC2InstanceRecommendations(input as GetEC2InstanceRecommendationsRequest),
  }),
  defineTool({
    name: "GetEC2RecommendationProjectedMetrics",
    description: "Returns the projected utilization metrics of Amazon EC2 instance recommendations.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEC2RecommendationProjectedMetrics",
    inputSchema: z.object({
      instanceArn: z.string().min(1).describe("ARN of the instance."),
      stat: statisticSchema,
      period: z.number().int().positive().describe("Granularity in seconds of the data points."),
      startTime: timestampSchema,
      endTime: timestampSchema,
      recommendationPreferences: z.record(z.string(), z.unknown()).optional(),
    }),
    handler: (input, client) =>
      client.getEC2RecommendationProjectedMetrics(
        input as GetEC2RecommendationProjectedMetricsRequest
      ),
  }),
  defineTool({
    name: "GetECSServiceRecommendationProjectedMetrics",
    description: "Returns the projected metrics of Amazon ECS service recommendations.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendationProjectedMetrics",
    inputSchema: z.object({
      serviceArn: z
        .string()
        .min(1)
        .describe("ARN identifying the Amazon ECS service, e.g. arn:aws:ecs:region:account:service/cluster/service."),
      stat: statisticSchema,
      period: z.number().int().positive().describe("Granularity in seconds of the data points."),
      startTime: timestampSchema,
      endTime: timestampSchema,
    }),
    handler: (input, client) =>
      client.getECSServiceRecommendationProjectedMetrics(
        input as GetECSServiceRecommendationProjectedMetricsRequest
      ),
  }),
  defineTool({
    name: "GetECSServiceRecommendations",
    description: "Returns Amazon ECS service recommendations.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetECSServiceRecommendations",
    inputSchema: z.object({
      serviceArns: arnsSchema("Amazon ECS services").optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      filters: filtersSchema.optional(),
      accountIds: accountIdsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getECSServiceRecommendations(input as GetECSServiceRecommendationsRequest),
  }),
  defineTool({
    name: "GetEffectiveRecommendationPreferences",
    description: "Returns the recommendation preferences in effect for a given resource.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEffectiveRecommendationPreferences",
    inputSchema: z.object({
      resourceArn: z
        .string()
        .min(1)
        .describe("ARN of the resource; only EC2 instance and Auto Scaling group ARNs are supported."),
    }),
    handler: (input, client) =>
      client.getEffectiveRecommendationPreferences(input as GetEffectiveRecommendationPreferencesRequest),
  }),
  defineTool({
    name: "GetEnrollmentStatus",
    description: "Returns the enrollment (opt in) status of an account to the Compute Optimizer service.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatus",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getEnrollmentStatus({}),
  }),
  defineTool({
    name: "GetEnrollmentStatusesForOrganization",
    description: "Returns the enrollment statuses of organization member accounts.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatusesForOrganization",
    inputSchema: z.object({
      filters: filtersSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getEnrollmentStatusesForOrganization(
        input as GetEnrollmentStatusesForOrganizationRequest
      ),
  }),
  defineTool({
    name: "GetLambdaFunctionRecommendations",
    description: "Returns Lambda function recommendations.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetLambdaFunctionRecommendations",
    inputSchema: z.object({
      functionArns: arnsSchema("functions").optional(),
      accountIds: accountIdsSchema.optional(),
      filters: filtersSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getLambdaFunctionRecommendations(input as GetLambdaFunctionRecommendationsRequest),
  }),
  defineTool({
    name: "GetRecommendationPreferences",
    description: "Returns existing recommendation preferences, such as enhanced infrastructure metrics.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetRecommendationPreferences",
    inputSchema: z.object({
      resourceType: resourceTypeSchema,
      scope: scopeSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getRecommendationPreferences(input as GetRecommendationPreferencesRequest),
  }),
  defineTool({
    name: "GetRecommendationSummaries",
    description: "Returns the optimization findings for an account.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.GetRecommendationSummaries",
    inputSchema: z.object({
      accountIds: accountIdsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getRecommendationSummaries(input as GetRecommendationSummariesRequest),
  }),
  defineTool({
    name: "PutRecommendationPreferences",
    description: "Creates a new recommendation preference or updates an existing one.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.PutRecommendationPreferences",
    inputSchema: z.object({
      resourceType: resourceTypeSchema,
      scope: scopeSchema.optional(),
      enhancedInfrastructureMetrics: preferenceStatusSchema.optional(),
      inferredWorkloadTypes: preferenceStatusSchema.optional(),
      externalMetricsPreference: externalMetricsPreferenceSchema.optional(),
    }),
    handler: (input, client) =>
      client.putRecommendationPreferences(input as PutRecommendationPreferencesRequest),
  }),
  defineTool({
    name: "UpdateEnrollmentStatus",
    description: "Updates the enrollment (opt in and opt out) status of an account.",
    method: "POST",
    path: "/#X-Amz-Target=ComputeOptimizerService.UpdateEnrollmentStatus",
    inputSchema: z.object({
      status: z.enum(["Active", "Inactive", "Pending", "Failed"]).describe("New enrollment status."),
      includeMemberAccounts: z
        .boolean()
        .optional()
        .describe("Whether to enroll member accounts of the organization."),
    }),
    handler: (input, client) => client.updateEnrollmentStatus(input as UpdateEnrollmentStatusRequest),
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
