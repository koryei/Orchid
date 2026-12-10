/**
 * Semantic MCP server for the Amazon Recycle Bin API (2021-06-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RecycleBinClient,
  type JsonObject,
  type ListRulesRequest,
  type ResourceTag,
  type Tag,
  type UpdateRuleRequest,
} from "./client";

const identifierSchema = z
  .string()
  .regex(/^[0-9a-zA-Z]{11}$/)
  .describe("The unique ID of the retention rule (11 alphanumeric characters).");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Name (ARN) of the retention rule.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Tag key.");

const tagValueSchema = z.string().max(256).describe("Tag value.");

const tagSchema = z
  .object({ Key: tagKeySchema, Value: tagValueSchema })
  .describe("A tag key and value pair.");

const resourceTagSchema = z
  .object({
    ResourceTagKey: z.string().min(1).max(128).describe("The resource tag key."),
    ResourceTagValue: z.string().max(256).optional().describe("The resource tag value."),
  })
  .describe("A resource tag used to identify resources retained by a rule.");

const retentionPeriodSchema = z
  .object({
    RetentionPeriodValue: z
      .number()
      .int()
      .min(1)
      .max(3650)
      .describe("Number of units the rule retains resources."),
    RetentionPeriodUnit: z.enum(["DAYS"]).describe("Unit of the retention period."),
  })
  .describe("How long the retention rule retains resources.");

const unlockDelaySchema = z
  .object({
    UnlockDelayValue: z
      .number()
      .int()
      .min(7)
      .max(30)
      .describe("Unlock delay period, in the given unit."),
    UnlockDelayUnit: z.enum(["DAYS"]).describe("Unit of the unlock delay."),
  })
  .describe("Unlock delay of a retention rule lock.");

const lockConfigurationSchema = z
  .object({ UnlockDelay: unlockDelaySchema })
  .describe("Lock configuration for a retention rule.");

const resourceTypeSchema = z
  .enum(["EBS_SNAPSHOT", "EC2_IMAGE"])
  .describe("Resource type retained by the rule.");

const lockStateSchema = z
  .enum(["locked", "pending_unlock", "unlocked"])
  .describe("Lock state of a retention rule.");

const descriptionSchema = z
  .string()
  .max(255)
  .regex(/^[\S ]{0,255}$/)
  .describe("The retention rule description.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return in a single call.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .regex(/^[A-Za-z0-9+/=]{1,2048}$/)
  .describe("Token for the next page of results.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RecycleBinClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RecycleBinClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: RecycleBinClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: RecycleBinClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RecycleBinClient {
  if (sharedClient === null) {
    sharedClient = new RecycleBinClient();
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
    handler: (input: unknown, client?: RecycleBinClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateRule",
    description:
      "Creates a Recycle Bin retention rule that retains deleted EBS snapshots or EBS-backed AMIs.",
    method: "POST",
    path: "/rules",
    inputSchema: z.object({
      RetentionPeriod: retentionPeriodSchema,
      ResourceType: resourceTypeSchema,
      Description: descriptionSchema.optional(),
      Tags: z.array(tagSchema).max(200).optional().describe("Tags to assign to the rule."),
      ResourceTags: z
        .array(resourceTagSchema)
        .max(50)
        .optional()
        .describe("Resource tags selecting which resources the rule retains."),
      LockConfiguration: lockConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.createRule(input),
  }),
  defineTool({
    name: "DeleteRule",
    description: "Deletes a Recycle Bin retention rule.",
    method: "DELETE",
    path: "/rules/{identifier}",
    inputSchema: z.object({ identifier: identifierSchema }),
    handler: (input, client) => client.deleteRule(input.identifier),
  }),
  defineTool({
    name: "GetRule",
    description: "Gets information about a Recycle Bin retention rule.",
    method: "GET",
    path: "/rules/{identifier}",
    inputSchema: z.object({ identifier: identifierSchema }),
    handler: (input, client) => client.getRule(input.identifier),
  }),
  defineTool({
    name: "UpdateRule",
    description:
      "Updates an existing Recycle Bin retention rule's description, resource tags or retention period.",
    method: "PATCH",
    path: "/rules/{identifier}",
    inputSchema: z.object({
      identifier: identifierSchema,
      RetentionPeriod: retentionPeriodSchema.optional(),
      Description: descriptionSchema.optional(),
      ResourceType: resourceTypeSchema.optional(),
      ResourceTags: z.array(resourceTagSchema).max(50).optional(),
    }),
    handler: (input, client) => {
      const { identifier, ...rest } = input;
      return client.updateRule(identifier, rest as UpdateRuleRequest);
    },
  }),
  defineTool({
    name: "ListRules",
    description: "Lists the Recycle Bin retention rules in the region.",
    method: "POST",
    path: "/list-rules",
    inputSchema: z.object({
      ResourceType: resourceTypeSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      ResourceTags: z.array(resourceTagSchema).max(50).optional(),
      LockState: lockStateSchema.optional(),
    }),
    handler: (input, client) => client.listRules(input as ListRulesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a retention rule.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns tags to the specified retention rule.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      Tags: z.array(tagSchema).max(200).describe("Tags to assign to the retention rule."),
    }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { Tags: input.Tags as Tag[] }),
  }),
  defineTool({
    name: "LockRule",
    description: "Locks a retention rule; a locked rule can't be modified or deleted.",
    method: "PATCH",
    path: "/rules/{identifier}/lock",
    inputSchema: z.object({
      identifier: identifierSchema,
      LockConfiguration: lockConfigurationSchema,
    }),
    handler: (input, client) =>
      client.lockRule(input.identifier, { LockConfiguration: input.LockConfiguration }),
  }),
  defineTool({
    name: "UnlockRule",
    description:
      "Unlocks a retention rule; it can be modified or deleted only after the unlock delay expires.",
    method: "PATCH",
    path: "/rules/{identifier}/unlock",
    inputSchema: z.object({ identifier: identifierSchema }),
    handler: (input, client) => client.unlockRule(input.identifier),
  }),
  defineTool({
    name: "UntagResource",
    description: "Unassigns tags from a retention rule.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(tagKeySchema)
        .max(200)
        .describe("Tag keys to unassign; every tag with these keys is removed."),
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
  client?: RecycleBinClient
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
