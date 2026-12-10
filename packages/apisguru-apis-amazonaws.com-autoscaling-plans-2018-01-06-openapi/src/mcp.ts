/**
 * Semantic MCP server for AWS Auto Scaling Plans (2018-01-06).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AutoScalingPlansClient,
  type CreateScalingPlanRequest,
  type DeleteScalingPlanRequest,
  type DescribeScalingPlanResourcesRequest,
  type DescribeScalingPlansRequest,
  type GetScalingPlanResourceForecastDataRequest,
  type JsonObject,
  type UpdateScalingPlanRequest,
} from "./client";

const scalingPlanNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[^|:/]+$/, "Names cannot contain vertical bars, colons, or forward slashes.")
  .describe("The name of the scaling plan.");

const scalingPlanVersionSchema = z
  .number()
  .int()
  .describe("The version number of the scaling plan. Currently the only valid value is 1.");

const nextTokenSchema = z
  .string()
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return, between 1 and 50.");

const serviceNamespaceSchema = z
  .enum(["autoscaling", "ecs", "ec2", "rds", "dynamodb"])
  .describe("The namespace of the AWS service.");

const scalableDimensionSchema = z
  .enum([
    "autoscaling:autoScalingGroup:DesiredCapacity",
    "ecs:service:DesiredCount",
    "ec2:spot-fleet-request:TargetCapacity",
    "rds:cluster:ReadReplicaCount",
    "dynamodb:table:ReadCapacityUnits",
    "dynamodb:table:WriteCapacityUnits",
    "dynamodb:index:ReadCapacityUnits",
    "dynamodb:index:WriteCapacityUnits",
  ])
  .describe("The scalable dimension associated with the resource.");

const forecastDataTypeSchema = z
  .enum([
    "CapacityForecast",
    "LoadForecast",
    "ScheduledActionMinCapacity",
    "ScheduledActionMaxCapacity",
  ])
  .describe("The type of forecast data to get.");

const timestampSchema = z.string().describe("An ISO-8601 date-time timestamp.");

const resourceIdSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("The ID of the resource, e.g. autoScalingGroup/my-asg.");

const tagFilterSchema = z
  .object({
    Key: z.string().min(1).max(128).optional().describe("The tag key."),
    Values: z
      .array(z.string().min(1).max(256))
      .max(20)
      .optional()
      .describe("The tag values (0 to 20)."),
  })
  .describe("Represents a tag.");

const applicationSourceSchema = z
  .object({
    CloudFormationStackARN: z
      .string()
      .optional()
      .describe("The Amazon Resource Name (ARN) of an AWS CloudFormation stack."),
    TagFilters: z
      .array(tagFilterSchema)
      .max(50)
      .optional()
      .describe("A set of tags (up to 50)."),
  })
  .describe("A CloudFormation stack or set of tags.");

const metricDimensionSchema = z
  .object({
    Name: z.string().min(1).describe("The name of the dimension."),
    Value: z.string().min(1).describe("The value of the dimension."),
  })
  .describe("Represents a dimension for a customized metric.");

const metricStatisticSchema = z
  .enum(["Average", "Minimum", "Maximum", "SampleCount", "Sum"])
  .describe("The statistic of the metric.");

const customizedLoadMetricSchema = z
  .object({
    MetricName: z.string().min(1).describe("The name of the metric."),
    Namespace: z.string().min(1).describe("The namespace of the metric."),
    Dimensions: z.array(metricDimensionSchema).optional(),
    Statistic: metricStatisticSchema,
    Unit: z.string().optional().describe("The unit of the metric."),
  })
  .describe("A CloudWatch metric used for predictive scaling.");

const customizedScalingMetricSchema = z
  .object({
    MetricName: z.string().min(1).describe("The name of the metric."),
    Namespace: z.string().min(1).describe("The namespace of the metric."),
    Dimensions: z.array(metricDimensionSchema).optional(),
    Statistic: metricStatisticSchema,
    Unit: z.string().optional().describe("The unit of the metric."),
  })
  .describe("A CloudWatch metric used for target tracking scaling.");

const predefinedLoadMetricSchema = z
  .object({
    PredefinedLoadMetricType: z
      .enum([
        "ASGTotalCPUUtilization",
        "ASGTotalNetworkIn",
        "ASGTotalNetworkOut",
        "ALBTargetGroupRequestCount",
      ])
      .describe("The metric type."),
    ResourceLabel: z.string().min(1).max(1023).optional(),
  })
  .describe("A predefined metric used for predictive scaling.");

const predefinedScalingMetricSchema = z
  .object({
    PredefinedScalingMetricType: z
      .enum([
        "ASGAverageCPUUtilization",
        "ASGAverageNetworkIn",
        "ASGAverageNetworkOut",
        "DynamoDBReadCapacityUtilization",
        "DynamoDBWriteCapacityUtilization",
        "ECSServiceAverageCPUUtilization",
        "ECSServiceAverageMemoryUtilization",
        "ALBRequestCountPerTarget",
        "RDSReaderAverageCPUUtilization",
        "RDSReaderAverageDatabaseConnections",
        "EC2SpotFleetRequestAverageCPUUtilization",
        "EC2SpotFleetRequestAverageNetworkIn",
        "EC2SpotFleetRequestAverageNetworkOut",
      ])
      .describe("The metric type."),
    ResourceLabel: z.string().min(1).max(1023).optional(),
  })
  .describe("A predefined metric used for target tracking scaling.");

const targetTrackingConfigurationSchema = z
  .object({
    PredefinedScalingMetricSpecification: predefinedScalingMetricSchema.optional(),
    CustomizedScalingMetricSpecification: customizedScalingMetricSchema.optional(),
    TargetValue: z.number().describe("The target value for the metric."),
    DisableScaleIn: z.boolean().optional().describe("Whether scale in is disabled."),
    ScaleOutCooldown: z.number().int().optional(),
    ScaleInCooldown: z.number().int().optional(),
    EstimatedInstanceWarmup: z.number().int().optional(),
  })
  .describe("Describes a target tracking configuration.");

const scalingInstructionSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
    MinCapacity: z.number().int().describe("The minimum capacity of the resource."),
    MaxCapacity: z.number().int().describe("The maximum capacity of the resource."),
    TargetTrackingConfigurations: z
      .array(targetTrackingConfigurationSchema)
      .max(10)
      .describe("The target tracking configurations (up to 10)."),
    PredefinedLoadMetricSpecification: predefinedLoadMetricSchema.optional(),
    CustomizedLoadMetricSpecification: customizedLoadMetricSchema.optional(),
    ScheduledActionBufferTime: z.number().int().min(0).optional(),
    PredictiveScalingMaxCapacityBehavior: z
      .enum([
        "SetForecastCapacityToMaxCapacity",
        "SetMaxCapacityToForecastCapacity",
        "SetMaxCapacityAboveForecastCapacity",
      ])
      .optional(),
    PredictiveScalingMaxCapacityBuffer: z.number().int().min(1).max(100).optional(),
    PredictiveScalingMode: z.enum(["ForecastAndScale", "ForecastOnly"]).optional(),
    ScalingPolicyUpdateBehavior: z
      .enum(["KeepExternalPolicies", "ReplaceExternalPolicies"])
      .optional(),
    DisableDynamicScaling: z.boolean().optional(),
  })
  .describe("Describes a scaling instruction for a scalable resource.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AutoScalingPlansClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AutoScalingPlansClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AutoScalingPlansClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AutoScalingPlansClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AutoScalingPlansClient {
  if (sharedClient === null) {
    sharedClient = new AutoScalingPlansClient();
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
    handler: (input: unknown, client?: AutoScalingPlansClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateScalingPlan",
    description: "Creates a scaling plan for an application source and its scaling instructions.",
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.CreateScalingPlan",
    inputSchema: z.object({
      ScalingPlanName: scalingPlanNameSchema,
      ApplicationSource: applicationSourceSchema,
      ScalingInstructions: z.array(scalingInstructionSchema).min(1),
    }),
    handler: (input, client) =>
      client.createScalingPlan(input as CreateScalingPlanRequest),
  }),
  defineTool({
    name: "DeleteScalingPlan",
    description: "Deletes the specified scaling plan and its underlying scaling instructions.",
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DeleteScalingPlan",
    inputSchema: z.object({
      ScalingPlanName: scalingPlanNameSchema,
      ScalingPlanVersion: scalingPlanVersionSchema,
    }),
    handler: (input, client) =>
      client.deleteScalingPlan(input as DeleteScalingPlanRequest),
  }),
  defineTool({
    name: "DescribeScalingPlanResources",
    description: "Describes the scalable resources in the specified scaling plan.",
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DescribeScalingPlanResources",
    inputSchema: z.object({
      ScalingPlanName: scalingPlanNameSchema,
      ScalingPlanVersion: scalingPlanVersionSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeScalingPlanResources(input as DescribeScalingPlanResourcesRequest),
  }),
  defineTool({
    name: "DescribeScalingPlans",
    description: "Describes one or more of your scaling plans, by name or application source.",
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DescribeScalingPlans",
    inputSchema: z.object({
      ScalingPlanNames: z.array(scalingPlanNameSchema).max(10).optional(),
      ScalingPlanVersion: scalingPlanVersionSchema.optional(),
      ApplicationSources: z.array(applicationSourceSchema).max(10).optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeScalingPlans(input as DescribeScalingPlansRequest),
  }),
  defineTool({
    name: "GetScalingPlanResourceForecastData",
    description: "Retrieves the forecast data for a scalable resource in a scaling plan.",
    method: "POST",
    path:
      "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.GetScalingPlanResourceForecastData",
    inputSchema: z.object({
      ScalingPlanName: scalingPlanNameSchema,
      ScalingPlanVersion: scalingPlanVersionSchema,
      ServiceNamespace: serviceNamespaceSchema,
      ResourceId: resourceIdSchema,
      ScalableDimension: scalableDimensionSchema,
      ForecastDataType: forecastDataTypeSchema,
      StartTime: timestampSchema,
      EndTime: timestampSchema,
    }),
    handler: (input, client) =>
      client.getScalingPlanResourceForecastData(
        input as GetScalingPlanResourceForecastDataRequest
      ),
  }),
  defineTool({
    name: "UpdateScalingPlan",
    description: "Updates the specified scaling plan's application source or scaling instructions.",
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.UpdateScalingPlan",
    inputSchema: z.object({
      ScalingPlanName: scalingPlanNameSchema,
      ScalingPlanVersion: scalingPlanVersionSchema,
      ApplicationSource: applicationSourceSchema.optional(),
      ScalingInstructions: z.array(scalingInstructionSchema).min(1).optional(),
    }),
    handler: (input, client) =>
      client.updateScalingPlan(input as UpdateScalingPlanRequest),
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
  client?: AutoScalingPlansClient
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
