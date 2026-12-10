/**
 * Semantic MCP server for the Amazon EventBridge Scheduler API (2021-06-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SchedulerClient,
  type CreateScheduleGroupRequest,
  type CreateScheduleRequest,
  type JsonObject,
  type Tag,
  type UpdateScheduleRequest,
} from "./client";

const nameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z-_.]+$/)
  .describe("The name of the schedule or schedule group.");

const groupNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z-_.]+$/)
  .describe("The name of the schedule group.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1224)
  .describe("The Amazon Resource Name (ARN) of the EventBridge Scheduler resource.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Unique, case-sensitive idempotency token for the request.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Token returned by a previous call to retrieve the next set of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Limits the number of results returned by the operation.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The key for the tag."),
    Value: z.string().min(1).max(256).describe("The value for the tag."),
  })
  .describe("Tag to associate with a schedule group.");

const stateSchema = z.enum(["ENABLED", "DISABLED"]).describe("Whether the schedule is enabled.");

const flexibleTimeWindowSchema = z
  .object({
    MaximumWindowInMinutes: z
      .number()
      .int()
      .min(1)
      .max(1440)
      .optional()
      .describe("The maximum time window during which a schedule can be invoked."),
    Mode: z
      .enum(["OFF", "FLEXIBLE"])
      .describe("Determines whether the schedule is invoked within a flexible time window."),
  })
  .describe("A time window during which EventBridge Scheduler invokes the schedule.");

const targetSchema = z
  .object({
    Arn: z.string().min(1).max(1600).describe("The Amazon Resource Name (ARN) of the target."),
    RoleArn: z
      .string()
      .min(1)
      .max(1600)
      .describe("The ARN of the IAM role used to invoke the target."),
    DeadLetterConfig: z
      .object({ Arn: z.string().min(1).max(1600).optional() })
      .optional()
      .describe("Dead-letter queue for events that could not be delivered."),
    Input: z.string().min(1).optional().describe("The text, or well-formed JSON, passed to the target."),
    RetryPolicy: z
      .object({
        MaximumEventAgeInSeconds: z.number().int().min(60).max(86400).optional(),
        MaximumRetryAttempts: z.number().int().min(0).max(185).optional(),
      })
      .optional()
      .describe("Retry policy applied when delivering to the target."),
    SqsParameters: z
      .object({ MessageGroupId: z.string().min(1).max(128).optional() })
      .optional()
      .describe("Amazon SQS SendMessage templated target parameters."),
    KinesisParameters: z
      .object({ PartitionKey: z.string().min(1).max(256) })
      .optional()
      .describe("Amazon Kinesis PutRecord templated target parameters."),
    EventBridgeParameters: z
      .object({ DetailType: z.string().min(1).max(128), Source: z.string().min(1).max(256) })
      .optional()
      .describe("EventBridge PutEvents templated target parameters."),
    EcsParameters: z
      .object({ TaskDefinitionArn: z.string().min(1).max(1600) })
      .describe("Amazon ECS RunTask templated target parameters.")
      .optional(),
    SageMakerPipelineParameters: z
      .object({
        PipelineParameterList: z
          .array(z.object({ Name: z.string().min(1).max(256), Value: z.string().min(1).max(1024) }))
          .max(200)
          .optional(),
      })
      .optional()
      .describe("Amazon SageMaker StartPipelineExecution templated target parameters."),
  })
  .describe("The schedule's target.");

const scheduleInputShape = {
  FlexibleTimeWindow: flexibleTimeWindowSchema,
  ScheduleExpression: z
    .string()
    .min(1)
    .max(256)
    .describe("at(...), rate(...) or cron(...) expression defining when the schedule runs."),
  Target: targetSchema,
  ActionAfterCompletion: z
    .enum(["NONE", "DELETE"])
    .optional()
    .describe("Action applied to the schedule after the target has been invoked."),
  ClientToken: clientTokenSchema.optional(),
  Description: z.string().max(512).optional().describe("The description of the schedule."),
  EndDate: z.string().datetime().optional().describe("UTC date before which the target is invoked."),
  GroupName: groupNameSchema.optional().describe("The schedule group to associate with."),
  KmsKeyArn: z.string().min(1).max(2048).optional().describe("Customer managed KMS key ARN."),
  ScheduleExpressionTimezone: z
    .string()
    .min(1)
    .max(50)
    .optional()
    .describe("Timezone in which the scheduling expression is evaluated."),
  StartDate: z
    .string()
    .datetime()
    .optional()
    .describe("UTC date after which the target starts being invoked."),
  State: stateSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SchedulerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SchedulerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SchedulerClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SchedulerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SchedulerClient {
  if (sharedClient === null) {
    sharedClient = new SchedulerClient();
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
    handler: (input: unknown, client?: SchedulerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateSchedule",
    description: "Creates the specified EventBridge Scheduler schedule.",
    method: "POST",
    path: "/schedules/{Name}",
    inputSchema: z.object({ Name: nameSchema, ...scheduleInputShape }),
    handler: (input, client) => {
      const { Name, ...rest } = input;
      return client.createSchedule(Name, rest as CreateScheduleRequest);
    },
  }),
  defineTool({
    name: "DeleteSchedule",
    description: "Deletes the specified EventBridge Scheduler schedule.",
    method: "DELETE",
    path: "/schedules/{Name}",
    inputSchema: z.object({
      Name: nameSchema,
      clientToken: clientTokenSchema.optional(),
      groupName: groupNameSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteSchedule(input.Name, {
        clientToken: input.clientToken,
        groupName: input.groupName,
      }),
  }),
  defineTool({
    name: "GetSchedule",
    description: "Retrieves the specified EventBridge Scheduler schedule.",
    method: "GET",
    path: "/schedules/{Name}",
    inputSchema: z.object({ Name: nameSchema, groupName: groupNameSchema.optional() }),
    handler: (input, client) => client.getSchedule(input.Name, { groupName: input.groupName }),
  }),
  defineTool({
    name: "UpdateSchedule",
    description: "Updates the specified EventBridge Scheduler schedule.",
    method: "PUT",
    path: "/schedules/{Name}",
    inputSchema: z.object({ Name: nameSchema, ...scheduleInputShape }),
    handler: (input, client) => {
      const { Name, ...rest } = input;
      return client.updateSchedule(Name, rest as UpdateScheduleRequest);
    },
  }),
  defineTool({
    name: "CreateScheduleGroup",
    description: "Creates the specified EventBridge Scheduler schedule group.",
    method: "POST",
    path: "/schedule-groups/{Name}",
    inputSchema: z.object({
      Name: nameSchema,
      ClientToken: clientTokenSchema.optional(),
      Tags: z.array(tagSchema).max(200).optional().describe("Tags for the schedule group."),
    }),
    handler: (input, client) => {
      const { Name, ...rest } = input;
      return client.createScheduleGroup(Name, rest as CreateScheduleGroupRequest);
    },
  }),
  defineTool({
    name: "DeleteScheduleGroup",
    description:
      "Deletes the specified schedule group together with every schedule associated with it.",
    method: "DELETE",
    path: "/schedule-groups/{Name}",
    inputSchema: z.object({ Name: nameSchema, clientToken: clientTokenSchema.optional() }),
    handler: (input, client) =>
      client.deleteScheduleGroup(input.Name, { clientToken: input.clientToken }),
  }),
  defineTool({
    name: "GetScheduleGroup",
    description: "Retrieves the specified EventBridge Scheduler schedule group.",
    method: "GET",
    path: "/schedule-groups/{Name}",
    inputSchema: z.object({ Name: nameSchema }),
    handler: (input, client) => client.getScheduleGroup(input.Name),
  }),
  defineTool({
    name: "ListScheduleGroups",
    description: "Returns a paginated list of your schedule groups.",
    method: "GET",
    path: "/schedule-groups",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NamePrefix: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9a-zA-Z-_.]+$/)
        .optional()
        .describe("Name prefix used to filter schedule groups."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listScheduleGroups(input),
  }),
  defineTool({
    name: "ListSchedules",
    description: "Returns a paginated list of your EventBridge Scheduler schedules.",
    method: "GET",
    path: "/schedules",
    inputSchema: z.object({
      ScheduleGroup: groupNameSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NamePrefix: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9a-zA-Z-_.]+$/)
        .optional()
        .describe("Schedule name prefix used to filter the list."),
      NextToken: nextTokenSchema.optional(),
      State: stateSchema.optional(),
    }),
    handler: (input, client) => client.listSchedules(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags associated with the EventBridge Scheduler resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags (key-value pairs) to the specified schedule group.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      Tags: z.array(tagSchema).max(200).describe("The list of tags to associate with the group."),
    }),
    handler: (input, client) => client.tagResource(input.ResourceArn, { Tags: input.Tags as Tag[] }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified schedule group.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#TagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      TagKeys: z
        .array(z.string().min(1).max(128))
        .max(200)
        .describe("The list of tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.TagKeys),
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
  client?: SchedulerClient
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
