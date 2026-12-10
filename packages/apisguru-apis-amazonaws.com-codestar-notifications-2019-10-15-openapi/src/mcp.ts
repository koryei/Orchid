/**
 * Semantic MCP server for the AWS CodeStar Notifications API (2019-10-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CodeStarNotificationsClient,
  UNTAG_RESOURCE_PATH,
  untagPath,
  type CreateNotificationRuleRequest,
  type DeleteNotificationRuleRequest,
  type DeleteTargetRequest,
  type DescribeNotificationRuleRequest,
  type EventTypeSummary,
  type JsonObject,
  type ListEventTypesFilter,
  type ListEventTypesRequest,
  type ListNotificationRulesFilter,
  type ListNotificationRulesRequest,
  type ListTagsForResourceRequest,
  type ListTargetsFilter,
  type ListTargetsRequest,
  type NotificationRuleSummary,
  type SubscribeRequest,
  type TagResourceRequest,
  type Target,
  type TargetSummary,
  type UnsubscribeRequest,
  type UpdateNotificationRuleRequest,
} from "./client";

const arnSchema = z
  .string()
  .regex(/^arn:aws[^:\s]*:codestar-notifications:[^:\s]+:\d{12}:notificationrule\/(.*\S)?$/)
  .describe(
    "ARN of a notification rule, e.g. arn:aws:codestar-notifications:us-east-1:123456789012:notificationrule/abc123."
  );

const ruleNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/[A-Za-z0-9\-_ ]+$/)
  .describe("Name of the notification rule, unique in the AWS account.");

const eventTypeIdSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Event type ID, e.g. codepipeline-pipeline-pipeline-execution-failed.");

const eventTypeIdsSchema = z
  .array(eventTypeIdSchema)
  .describe("Event types that trigger notifications for the rule.");

const resourceSchema = z
  .string()
  .regex(/^arn:aws[^:\s]*:[^:\s]*:[^:\s]*:[0-9]{12}:[^\s]+$/)
  .describe("ARN of the resource watched by the rule, e.g. a CodePipeline pipeline.");

const targetAddressSchema = z
  .string()
  .min(1)
  .max(320)
  .describe("ARN of the Chatbot topic or Chatbot client that receives notifications.");

const targetTypeSchema = z
  .string()
  .regex(/^[A-Za-z]+$/)
  .describe("Target type: SNS for Chatbot topics, AWSChatbotSlack for Chatbot clients.");

const targetSchema = z
  .object({
    TargetType: targetTypeSchema.optional(),
    TargetAddress: targetAddressSchema.optional(),
  })
  .strict()
  .describe("Chatbot topic or client associated with a notification rule.");

const targetsSchema = z
  .array(targetSchema)
  .max(10)
  .describe("Up to 10 targets that receive the notifications.");

const detailTypeSchema = z
  .enum(["BASIC", "FULL"])
  .describe("BASIC sends the CloudWatch event contents, FULL adds supplemental detail.");

const statusSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("ENABLED sends notifications, DISABLED suspends them.");

const tagsSchema = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tags to associate with the notification rule; keys cannot start with aws.");

const clientRequestTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\w:/-]+$/)
  .describe("Idempotency token so a repeated request cannot create duplicate rules.");

const nextTokenSchema = z
  .string()
  .regex(/^[\w/+=]+$/)
  .describe("Enumeration token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return, between 1 and 100.");

const tagKeysSchema = z
  .array(
    z
      .string()
      .min(1)
      .max(128)
      .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  )
  .describe("Key names of the tags to remove.");

const eventTypesFilterSchema = z
  .object({
    Name: z.enum(["RESOURCE_TYPE", "SERVICE_NAME"]).describe("Filter attribute name."),
    Value: z.string().describe("Resource type or service name to filter by."),
  })
  .strict()
  .describe("Filter applied to the returned event types.");

const notificationRulesFilterSchema = z
  .object({
    Name: z
      .enum(["EVENT_TYPE_ID", "CREATED_BY", "RESOURCE", "TARGET_ADDRESS"])
      .describe("Filter attribute name."),
    Value: z.string().max(2048).describe("Value the attribute must match."),
  })
  .strict()
  .describe("Filter applied to the returned notification rules.");

const targetsFilterSchema = z
  .object({
    Name: z
      .enum(["TARGET_TYPE", "TARGET_ADDRESS", "TARGET_STATUS"])
      .describe("Filter attribute name."),
    Value: z.string().max(2048).describe("Value the attribute must match."),
  })
  .strict()
  .describe("Filter applied to the returned targets.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeStarNotificationsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeStarNotificationsClient) => Promise<unknown>;
}

let sharedClient: CodeStarNotificationsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeStarNotificationsClient {
  if (sharedClient === null) {
    sharedClient = new CodeStarNotificationsClient();
  }
  return sharedClient;
}

/** Resets the lazily created default client (used by tests). */
export function resetSharedClient(): void {
  sharedClient = null;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CodeStarNotificationsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateNotificationRule",
    description:
      "Creates a notification rule that specifies which events to notify about and which targets receive them.",
    method: "POST",
    path: "/createNotificationRule",
    inputSchema: z
      .object({
        Name: ruleNameSchema,
        EventTypeIds: eventTypeIdsSchema,
        Resource: resourceSchema,
        Targets: targetsSchema,
        DetailType: detailTypeSchema,
        ClientRequestToken: clientRequestTokenSchema.optional(),
        Tags: tagsSchema.optional(),
        Status: statusSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createNotificationRule(input as CreateNotificationRuleRequest),
  }),
  defineTool({
    name: "DeleteNotificationRule",
    description: "Deletes a notification rule for a resource.",
    method: "POST",
    path: "/deleteNotificationRule",
    inputSchema: z.object({ Arn: arnSchema }).strict(),
    handler: (input, client) =>
      client.deleteNotificationRule(input as DeleteNotificationRuleRequest),
  }),
  defineTool({
    name: "DeleteTarget",
    description: "Deletes a specified target for notifications.",
    method: "POST",
    path: "/deleteTarget",
    inputSchema: z
      .object({
        TargetAddress: targetAddressSchema,
        ForceUnsubscribeAll: z
          .boolean()
          .describe("When true, delete every association of this target with all rules.")
          .optional(),
      })
      .strict(),
    handler: (input, client) => client.deleteTarget(input as DeleteTargetRequest),
  }),
  defineTool({
    name: "DescribeNotificationRule",
    description: "Returns information about a specified notification rule.",
    method: "POST",
    path: "/describeNotificationRule",
    inputSchema: z.object({ Arn: arnSchema }).strict(),
    handler: (input, client) =>
      client.describeNotificationRule(input as DescribeNotificationRuleRequest),
  }),
  defineTool({
    name: "ListEventTypes",
    description:
      "Returns information about the event types available for configuring notifications.",
    method: "POST",
    path: "/listEventTypes",
    inputSchema: z
      .object({
        Filters: z
          .array(eventTypesFilterSchema)
          .describe("Filters by service or resource type.")
          .optional(),
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.listEventTypes(input as ListEventTypesRequest),
  }),
  defineTool({
    name: "ListNotificationRules",
    description: "Returns a list of the notification rules for an AWS account.",
    method: "POST",
    path: "/listNotificationRules",
    inputSchema: z
      .object({
        Filters: z
          .array(notificationRulesFilterSchema)
          .describe("Filters by event type, owner, resource or target address.")
          .optional(),
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listNotificationRules(input as ListNotificationRulesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of the tags associated with a notification rule.",
    method: "POST",
    path: "/listTagsForResource",
    inputSchema: z.object({ Arn: arnSchema }).strict(),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListTargets",
    description: "Returns a list of the notification rule targets for an AWS account.",
    method: "POST",
    path: "/listTargets",
    inputSchema: z
      .object({
        Filters: z
          .array(targetsFilterSchema)
          .describe("Filters by target type, address or status.")
          .optional(),
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.listTargets(input as ListTargetsRequest),
  }),
  defineTool({
    name: "Subscribe",
    description:
      "Associates a Chatbot topic or client with a notification rule so it can receive notifications.",
    method: "POST",
    path: "/subscribe",
    inputSchema: z
      .object({
        Arn: arnSchema,
        Target: targetSchema,
        ClientRequestToken: clientRequestTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.subscribe(input as SubscribeRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a set of provided tags with a notification rule.",
    method: "POST",
    path: "/tagResource",
    inputSchema: z.object({ Arn: arnSchema, Tags: tagsSchema }).strict(),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "Unsubscribe",
    description:
      "Removes an association between a notification rule and a Chatbot topic so it stops receiving notifications.",
    method: "POST",
    path: "/unsubscribe",
    inputSchema: z.object({ Arn: arnSchema, TargetAddress: targetAddressSchema }).strict(),
    handler: (input, client) => client.unsubscribe(input as UnsubscribeRequest),
  }),
  defineTool({
    name: "UntagResource",
    description:
      "Removes the association between one or more provided tags and a notification rule.",
    method: "POST",
    path: UNTAG_RESOURCE_PATH,
    inputSchema: z.object({ resourceArn: arnSchema, tagKeys: tagKeysSchema }).strict(),
    handler: (input, client) =>
      client.untagResource({
        resourceArn: input.resourceArn,
        tagKeys: input.tagKeys,
      }),
  }),
  defineTool({
    name: "UpdateNotificationRule",
    description:
      "Updates a notification rule: its events, status, targets, name or detail type.",
    method: "POST",
    path: "/updateNotificationRule",
    inputSchema: z
      .object({
        Arn: arnSchema,
        Name: ruleNameSchema.optional(),
        Status: statusSchema.optional(),
        EventTypeIds: eventTypeIdsSchema.optional(),
        Targets: targetsSchema.optional(),
        DetailType: detailTypeSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateNotificationRule(input as UpdateNotificationRuleRequest),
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
  client?: CodeStarNotificationsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Re-exported helpers so MCP consumers can build paths without the client. */
export { untagPath };
export type {
  EventTypeSummary,
  JsonObject,
  ListEventTypesFilter,
  ListNotificationRulesFilter,
  ListTargetsFilter,
  NotificationRuleSummary,
  Target,
  TargetSummary,
};
