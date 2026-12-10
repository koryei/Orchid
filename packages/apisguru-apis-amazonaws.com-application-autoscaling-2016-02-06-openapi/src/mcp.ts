import { z } from "zod";
import {
  ApiError,
  ApplicationAutoScalingClient,
  targetPath,
  type DescribeScalableTargetsResponse,
  type DescribeScalingActivitiesResponse,
  type DescribeScalingPoliciesResponse,
  type DescribeScheduledActionsResponse,
  type JsonObject,
  type ListTagsForResourceResponse,
  type PutScalingPolicyResponse,
  type RegisterScalableTargetResponse,
  type ServiceNamespace,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of AWS Application Auto Scaling. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi";
const SERVER_VERSION = "2016-02-06";

const serviceNamespaceSchema = z
  .enum([
    "ecs",
    "elasticmapreduce",
    "ec2",
    "appstream",
    "dynamodb",
    "rds",
    "sagemaker",
    "custom-resource",
    "comprehend",
    "lambda",
    "cassandra",
    "kafka",
    "elasticache",
    "neptune",
  ])
  .describe("Namespace of the AWS service that provides the scalable resource");

const scalableDimensionSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Scalable dimension, e.g. ecs:service:DesiredCount or dynamodb:table:ReadCapacityUnits");

const resourceIdSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Resource identifier, e.g. service/default/web-app or table/my-table");

const resourceIdMaxSchema = z.string().min(1).max(1600);

const resourceArnSchema = z
  .string()
  .regex(/^arn:.+:application-autoscaling:.+:[0-9]+:scalable-target\/[a-zA-Z0-9-]+$/)
  .describe("ARN of the scalable target, e.g. arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/abc123");

const policyNameSchema = z.string().min(1).max(256).describe("Name of the scaling policy");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of results to return in this call (1-50)");

const nextTokenSchema = z.string().min(1).describe("Pagination token from a previous NextToken response");

const tagMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .describe("Map of tag keys to tag values");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(200)
  .describe("Tag keys to remove; values are not needed");

const scalableTargetActionSchema = z
  .object({
    MinCapacity: z.number().int().min(0).optional().describe("Minimum capacity"),
    MaxCapacity: z.number().int().min(0).optional().describe("Maximum capacity"),
  })
  .strict();

const suspendedStateSchema = z
  .object({
    DynamicScalingInSuspended: z.boolean().optional(),
    DynamicScalingOutSuspended: z.boolean().optional(),
    ScheduledScalingSuspended: z.boolean().optional(),
  })
  .strict();

const policyTypeSchema = z.enum(["StepScaling", "TargetTrackingScaling"]);

const stepScalingConfigSchema = z
  .record(z.string(), z.unknown())
  .describe("Step scaling policy configuration (AdjustmentType, StepAdjustments, Cooldown, ...)");

const targetTrackingConfigSchema = z
  .record(z.string(), z.unknown())
  .describe("Target tracking configuration (TargetValue, PredefinedMetricSpecification, ...)");

const deleteScalingPolicySchema = z
  .object({
    PolicyName: policyNameSchema,
    ServiceNamespace: serviceNamespaceSchema,
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
  })
  .strict();

const deleteScheduledActionSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ScheduledActionName: z.string().min(1).max(256).describe("Name of the scheduled action"),
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
  })
  .strict();

const deregisterScalableTargetSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
  })
  .strict();

const describeScalableTargetsSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ResourceIds: z.array(resourceIdMaxSchema).max(50).optional(),
    ScalableDimension: scalableDimensionSchema.optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .strict();

const describeScalingActivitiesSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ResourceId: resourceIdSchema.optional(),
    ScalableDimension: scalableDimensionSchema.optional(),
    IncludeNotScaledActivities: z.boolean().optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .strict();

const describeScalingPoliciesSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    PolicyNames: z.array(policyNameSchema).max(50).optional(),
    ResourceId: resourceIdSchema.optional(),
    ScalableDimension: scalableDimensionSchema.optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .strict();

const describeScheduledActionsSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ScheduledActionNames: z.array(z.string().min(1).max(256)).max(50).optional(),
    ResourceId: resourceIdSchema.optional(),
    ScalableDimension: scalableDimensionSchema.optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .strict();

const listTagsForResourceSchema = z
  .object({
    ResourceARN: resourceArnSchema,
  })
  .strict();

const putScalingPolicySchema = z
  .object({
    PolicyName: policyNameSchema,
    ServiceNamespace: serviceNamespaceSchema,
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
    PolicyType: policyTypeSchema.optional(),
    StepScalingPolicyConfiguration: stepScalingConfigSchema.optional(),
    TargetTrackingScalingPolicyConfiguration: targetTrackingConfigSchema.optional(),
  })
  .strict();

const putScheduledActionSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ScheduledActionName: z.string().min(1).max(256),
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
    Schedule: z.string().min(1).max(1600).optional(),
    Timezone: z.string().min(1).max(1600).optional(),
    StartTime: z.string().min(1).optional(),
    EndTime: z.string().min(1).optional(),
    ScalableTargetAction: scalableTargetActionSchema.optional(),
  })
  .strict();

const registerScalableTargetSchema = z
  .object({
    ServiceNamespace: serviceNamespaceSchema,
    ResourceId: resourceIdSchema,
    ScalableDimension: scalableDimensionSchema,
    MinCapacity: z.number().int().min(0).optional(),
    MaxCapacity: z.number().int().min(0).optional(),
    RoleARN: z.string().min(1).max(1600).optional(),
    SuspendedState: suspendedStateSchema.optional(),
    Tags: tagMapSchema.optional(),
  })
  .strict();

const tagResourceSchema = z
  .object({
    ResourceARN: resourceArnSchema,
    Tags: tagMapSchema,
  })
  .strict();

const untagResourceSchema = z
  .object({
    ResourceARN: resourceArnSchema,
    TagKeys: tagKeysSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApplicationAutoScalingClient): readonly McpTool[] {
  return [
    {
      name: "delete_scaling_policy",
      description:
        "Delete a scaling policy from a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.DeleteScalingPolicy).",
      method: "POST",
      path: targetPath("DeleteScalingPolicy"),
      operationId: "DeleteScalingPolicy",
      inputSchema: deleteScalingPolicySchema,
      handler: (input) =>
        run(deleteScalingPolicySchema, input, async (parsed): Promise<JsonObject> =>
          client.deleteScalingPolicy({
            PolicyName: parsed.PolicyName,
            ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
            ResourceId: parsed.ResourceId,
            ScalableDimension: parsed.ScalableDimension,
          })
        ),
    },
    {
      name: "delete_scheduled_action",
      description:
        "Delete a scheduled action from a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.DeleteScheduledAction).",
      method: "POST",
      path: targetPath("DeleteScheduledAction"),
      operationId: "DeleteScheduledAction",
      inputSchema: deleteScheduledActionSchema,
      handler: (input) =>
        run(deleteScheduledActionSchema, input, async (parsed): Promise<JsonObject> =>
          client.deleteScheduledAction({
            ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
            ScheduledActionName: parsed.ScheduledActionName,
            ResourceId: parsed.ResourceId,
            ScalableDimension: parsed.ScalableDimension,
          })
        ),
    },
    {
      name: "deregister_scalable_target",
      description:
        "Deregister a scalable target; its scaling policies and scheduled actions are deleted (POST /#X-Amz-Target=AnyScaleFrontendService.DeregisterScalableTarget).",
      method: "POST",
      path: targetPath("DeregisterScalableTarget"),
      operationId: "DeregisterScalableTarget",
      inputSchema: deregisterScalableTargetSchema,
      handler: (input) =>
        run(deregisterScalableTargetSchema, input, async (parsed): Promise<JsonObject> =>
          client.deregisterScalableTarget({
            ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
            ResourceId: parsed.ResourceId,
            ScalableDimension: parsed.ScalableDimension,
          })
        ),
    },
    {
      name: "describe_scalable_targets",
      description:
        "List the scalable targets registered in a service namespace (POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScalableTargets).",
      method: "POST",
      path: targetPath("DescribeScalableTargets"),
      operationId: "DescribeScalableTargets",
      inputSchema: describeScalableTargetsSchema,
      handler: (input) =>
        run(
          describeScalableTargetsSchema,
          input,
          async (parsed): Promise<DescribeScalableTargetsResponse> =>
            client.describeScalableTargets({
              ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
              ResourceIds: parsed.ResourceIds,
              ScalableDimension: parsed.ScalableDimension,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
            })
        ),
    },
    {
      name: "describe_scaling_activities",
      description:
        "List the scaling activities of the previous six weeks (POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScalingActivities).",
      method: "POST",
      path: targetPath("DescribeScalingActivities"),
      operationId: "DescribeScalingActivities",
      inputSchema: describeScalingActivitiesSchema,
      handler: (input) =>
        run(
          describeScalingActivitiesSchema,
          input,
          async (parsed): Promise<DescribeScalingActivitiesResponse> =>
            client.describeScalingActivities({
              ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
              ResourceId: parsed.ResourceId,
              ScalableDimension: parsed.ScalableDimension,
              IncludeNotScaledActivities: parsed.IncludeNotScaledActivities,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
            })
        ),
    },
    {
      name: "describe_scaling_policies",
      description:
        "List the scaling policies for a service namespace and scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScalingPolicies).",
      method: "POST",
      path: targetPath("DescribeScalingPolicies"),
      operationId: "DescribeScalingPolicies",
      inputSchema: describeScalingPoliciesSchema,
      handler: (input) =>
        run(
          describeScalingPoliciesSchema,
          input,
          async (parsed): Promise<DescribeScalingPoliciesResponse> =>
            client.describeScalingPolicies({
              ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
              PolicyNames: parsed.PolicyNames,
              ResourceId: parsed.ResourceId,
              ScalableDimension: parsed.ScalableDimension,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
            })
        ),
    },
    {
      name: "describe_scheduled_actions",
      description:
        "List the scheduled actions for a service namespace and scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.DescribeScheduledActions).",
      method: "POST",
      path: targetPath("DescribeScheduledActions"),
      operationId: "DescribeScheduledActions",
      inputSchema: describeScheduledActionsSchema,
      handler: (input) =>
        run(
          describeScheduledActionsSchema,
          input,
          async (parsed): Promise<DescribeScheduledActionsResponse> =>
            client.describeScheduledActions({
              ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
              ScheduledActionNames: parsed.ScheduledActionNames,
              ResourceId: parsed.ResourceId,
              ScalableDimension: parsed.ScalableDimension,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
            })
        ),
    },
    {
      name: "list_tags_for_resource",
      description:
        "Return all tags of a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.ListTagsForResource).",
      method: "POST",
      path: targetPath("ListTagsForResource"),
      operationId: "ListTagsForResource",
      inputSchema: listTagsForResourceSchema,
      handler: (input) =>
        run(
          listTagsForResourceSchema,
          input,
          async (parsed): Promise<ListTagsForResourceResponse> =>
            client.listTagsForResource({ ResourceARN: parsed.ResourceARN })
        ),
    },
    {
      name: "put_scaling_policy",
      description:
        "Create or update a scaling policy for a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.PutScalingPolicy).",
      method: "POST",
      path: targetPath("PutScalingPolicy"),
      operationId: "PutScalingPolicy",
      inputSchema: putScalingPolicySchema,
      handler: (input) =>
        run(putScalingPolicySchema, input, async (parsed): Promise<PutScalingPolicyResponse> =>
          client.putScalingPolicy({
            PolicyName: parsed.PolicyName,
            ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
            ResourceId: parsed.ResourceId,
            ScalableDimension: parsed.ScalableDimension,
            PolicyType: parsed.PolicyType,
            StepScalingPolicyConfiguration: parsed.StepScalingPolicyConfiguration,
            TargetTrackingScalingPolicyConfiguration: parsed.TargetTrackingScalingPolicyConfiguration,
          })
        ),
    },
    {
      name: "put_scheduled_action",
      description:
        "Create or update a scheduled action for a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.PutScheduledAction).",
      method: "POST",
      path: targetPath("PutScheduledAction"),
      operationId: "PutScheduledAction",
      inputSchema: putScheduledActionSchema,
      handler: (input) =>
        run(putScheduledActionSchema, input, async (parsed): Promise<JsonObject> =>
          client.putScheduledAction({
            ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
            ScheduledActionName: parsed.ScheduledActionName,
            ResourceId: parsed.ResourceId,
            ScalableDimension: parsed.ScalableDimension,
            Schedule: parsed.Schedule,
            Timezone: parsed.Timezone,
            StartTime: parsed.StartTime,
            EndTime: parsed.EndTime,
            ScalableTargetAction: parsed.ScalableTargetAction,
          })
        ),
    },
    {
      name: "register_scalable_target",
      description:
        "Register or update a scalable target with capacity limits and optional tags (POST /#X-Amz-Target=AnyScaleFrontendService.RegisterScalableTarget).",
      method: "POST",
      path: targetPath("RegisterScalableTarget"),
      operationId: "RegisterScalableTarget",
      inputSchema: registerScalableTargetSchema,
      handler: (input) =>
        run(
          registerScalableTargetSchema,
          input,
          async (parsed): Promise<RegisterScalableTargetResponse> =>
            client.registerScalableTarget({
              ServiceNamespace: parsed.ServiceNamespace as ServiceNamespace,
              ResourceId: parsed.ResourceId,
              ScalableDimension: parsed.ScalableDimension,
              MinCapacity: parsed.MinCapacity,
              MaxCapacity: parsed.MaxCapacity,
              RoleARN: parsed.RoleARN,
              SuspendedState: parsed.SuspendedState,
              Tags: parsed.Tags,
            })
        ),
    },
    {
      name: "tag_resource",
      description:
        "Add or edit tags on a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.TagResource).",
      method: "POST",
      path: targetPath("TagResource"),
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(tagResourceSchema, input, async (parsed): Promise<JsonObject> =>
          client.tagResource({ ResourceARN: parsed.ResourceARN, Tags: parsed.Tags })
        ),
    },
    {
      name: "untag_resource",
      description:
        "Remove tags from a scalable target (POST /#X-Amz-Target=AnyScaleFrontendService.UntagResource).",
      method: "POST",
      path: targetPath("UntagResource"),
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, async (parsed): Promise<JsonObject> =>
          client.untagResource({ ResourceARN: parsed.ResourceARN, TagKeys: parsed.TagKeys })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApplicationAutoScalingClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApplicationAutoScalingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApplicationAutoScalingClient());
