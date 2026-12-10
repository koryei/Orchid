/**
 * Semantic MCP server for AWS Resource Groups (2017-11-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ResourceGroupsClient,
  resourceTagsPath,
  type CreateGroupInput,
  type DeleteGroupInput,
  type GetGroupConfigurationInput,
  type GetGroupInput,
  type GetGroupQueryInput,
  type GroupResourcesInput,
  type JsonObject,
  type ListGroupResourcesInput,
  type ListGroupsInput,
  type PutGroupConfigurationInput,
  type SearchResourcesInput,
  type TagInput,
  type UngroupResourcesInput,
  type UntagInput,
  type UpdateAccountSettingsInput,
  type UpdateGroupInput,
  type UpdateGroupQueryInput,
} from "./client";

const groupNameSchema = z
  .string()
  .min(1)
  .max(300)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Resource group name; letters, numbers, hyphens, periods and underscores.");

const groupStringSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Resource group name or resource group ARN.");

const arnPathSchema = z
  .string()
  .min(12)
  .max(1600)
  .regex(/^arn:aws(-[a-z]+)*:resource-groups:[a-z]{2}(-[a-z]+)+-\d{1}:[0-9]{12}:group\/[a-zA-Z0-9_.-]{1,300}$/)
  .describe("ARN of the resource group whose tags are being read or written.");

const descriptionSchema = z
  .string()
  .max(1024)
  .regex(/^[\sa-zA-Z0-9_.-]*$/)
  .describe("Group description; letters, numbers, hyphens, underscores, periods and spaces.");

const queryTypeSchema = z
  .enum(["TAG_FILTERS_1_0", "CLOUDFORMATION_STACK_1_0"])
  .describe("Query flavour: tag filters or CloudFormation stack membership.");

const resourceQuerySchema = z
  .object({
    Type: queryTypeSchema.optional(),
    Query: z
      .string()
      .max(4096)
      .optional()
      .describe('JSON encoded query body, for example {"ResourceTypeFilters":["AWS::AllSupported"]}.'),
  })
  .describe("Query that defines a group or a resource search.");

const tagsSchema = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tag key to tag value map.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("Tag keys to remove from the group.");

const configurationItemSchema = z
  .object({
    Type: z
      .string()
      .max(40)
      .regex(/^AWS::[a-zA-Z0-9]+::[a-zA-Z0-9]+$/)
      .describe("Configuration item type, for example AWS::EC2::HostManagement."),
    Parameters: z
      .array(
        z.object({
          Name: z.string().min(1).max(80).describe("Parameter name, for example allowed-host-count."),
          Values: z.array(z.string().min(1).max(256)).optional().describe("Parameter values."),
        })
      )
      .optional()
      .describe("Parameters for this configuration item."),
  })
  .describe("One item of a group service configuration.");

const configurationSchema = z
  .array(configurationItemSchema)
  .max(2)
  .describe("Service configuration items; at most two.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Page size between 1 and 50.");

const nextTokenSchema = z
  .string()
  .max(8192)
  .describe("Opaque pagination token from a previous truncated response.");

const resourceArnsSchema = z
  .array(z.string().min(1).max(2048).describe("ARN of one AWS resource."))
  .min(1)
  .max(10)
  .describe("Between one and ten resource ARNs.");

const resourceFiltersSchema = z
  .array(
    z.object({
      Name: z.enum(["resource-type"]).describe("Filter name; only resource-type is supported."),
      Values: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(5)
        .describe("Resource types such as AWS::EC2::Instance."),
    })
  )
  .describe("Filters applied to a ListGroupResources call.");

const groupFiltersSchema = z
  .array(
    z.object({
      Name: z
        .enum(["resource-type", "configuration-type"])
        .describe("Filter name for ListGroups."),
      Values: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(5)
        .describe("Filter values such as AWS::S3::Bucket."),
    })
  )
  .describe("Filters applied to a ListGroups call.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ResourceGroupsClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ResourceGroupsClient;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ResourceGroupsClient) => Promise<unknown>;
}

let sharedClient: ResourceGroupsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ResourceGroupsClient {
  if (sharedClient === null) {
    sharedClient = new ResourceGroupsClient();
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
    handler: (input: unknown, client?: ResourceGroupsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateGroup",
    description:
      "Creates a resource group with a name, optional query and optional service configuration.",
    method: "POST",
    path: "/groups",
    inputSchema: z.object({
      Name: groupNameSchema,
      Description: descriptionSchema.optional(),
      ResourceQuery: resourceQuerySchema.optional(),
      Tags: tagsSchema.optional(),
      Configuration: configurationSchema.optional(),
    }),
    handler: (input, client) => client.createGroup(input as CreateGroupInput),
  }),
  defineTool({
    name: "DeleteGroup",
    description: "Deletes a resource group without deleting any of its member resources.",
    method: "POST",
    path: "/delete-group",
    inputSchema: z.object({
      GroupName: groupNameSchema.optional(),
      Group: groupStringSchema.optional(),
    }),
    handler: (input, client) => client.deleteGroup(input as DeleteGroupInput),
  }),
  defineTool({
    name: "GetAccountSettings",
    description:
      "Retrieves the current status of optional features in Resource Groups for the account.",
    method: "POST",
    path: "/get-account-settings",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getAccountSettings(),
  }),
  defineTool({
    name: "GetGroup",
    description: "Returns metadata about one resource group.",
    method: "POST",
    path: "/get-group",
    inputSchema: z.object({
      GroupName: groupNameSchema.optional(),
      Group: groupStringSchema.optional(),
    }),
    handler: (input, client) => client.getGroup(input as GetGroupInput),
  }),
  defineTool({
    name: "GetGroupConfiguration",
    description: "Retrieves the service configuration attached to a resource group.",
    method: "POST",
    path: "/get-group-configuration",
    inputSchema: z.object({ Group: groupStringSchema.optional() }),
    handler: (input, client) =>
      client.getGroupConfiguration(input as GetGroupConfigurationInput),
  }),
  defineTool({
    name: "GetGroupQuery",
    description: "Retrieves the resource query attached to a resource group.",
    method: "POST",
    path: "/get-group-query",
    inputSchema: z.object({
      GroupName: groupNameSchema.optional(),
      Group: groupStringSchema.optional(),
    }),
    handler: (input, client) => client.getGroupQuery(input as GetGroupQueryInput),
  }),
  defineTool({
    name: "GetTags",
    description: "Lists the tags attached to a resource group identified by ARN.",
    method: "GET",
    path: "/resources/{Arn}/tags",
    inputSchema: z.object({ Arn: arnPathSchema }),
    handler: (input, client) => client.getTags(input.Arn),
  }),
  defineTool({
    name: "Tag",
    description: "Adds or overwrites tags on a resource group identified by ARN.",
    method: "PUT",
    path: "/resources/{Arn}/tags",
    inputSchema: z.object({ Arn: arnPathSchema, Tags: tagsSchema }),
    handler: (input, client) => client.tag(input.Arn, { Tags: input.Tags } as TagInput),
  }),
  defineTool({
    name: "Untag",
    description: "Removes the given tag keys from a resource group identified by ARN.",
    method: "PATCH",
    path: "/resources/{Arn}/tags",
    inputSchema: z.object({ Arn: arnPathSchema, Keys: tagKeysSchema }),
    handler: (input, client) => client.untag(input.Arn, { Keys: input.Keys } as UntagInput),
  }),
  defineTool({
    name: "GroupResources",
    description: "Adds up to ten resource ARNs to a statically configured resource group.",
    method: "POST",
    path: "/group-resources",
    inputSchema: z.object({ Group: groupStringSchema, ResourceArns: resourceArnsSchema }),
    handler: (input, client) => client.groupResources(input as GroupResourcesInput),
  }),
  defineTool({
    name: "UngroupResources",
    description: "Removes up to ten resource ARNs from a statically configured resource group.",
    method: "POST",
    path: "/ungroup-resources",
    inputSchema: z.object({ Group: groupStringSchema, ResourceArns: resourceArnsSchema }),
    handler: (input, client) => client.ungroupResources(input as UngroupResourcesInput),
  }),
  defineTool({
    name: "ListGroupResources",
    description: "Lists the resources that are members of a resource group, with pagination.",
    method: "POST",
    path: "/list-group-resources",
    inputSchema: z.object({
      GroupName: groupNameSchema.optional(),
      Group: groupStringSchema.optional(),
      Filters: resourceFiltersSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listGroupResources(input as ListGroupResourcesInput),
  }),
  defineTool({
    name: "ListGroups",
    description:
      "Lists the resource groups in the account, optionally filtered, with pagination.",
    method: "POST",
    path: "/groups-list",
    inputSchema: z.object({
      Filters: groupFiltersSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listGroups(input as ListGroupsInput),
  }),
  defineTool({
    name: "PutGroupConfiguration",
    description: "Attaches or replaces the service configuration of a resource group.",
    method: "POST",
    path: "/put-group-configuration",
    inputSchema: z.object({
      Group: groupStringSchema.optional(),
      Configuration: configurationSchema.optional(),
    }),
    handler: (input, client) =>
      client.putGroupConfiguration(input as PutGroupConfigurationInput),
  }),
  defineTool({
    name: "SearchResources",
    description: "Searches AWS resources in the account that match a resource query.",
    method: "POST",
    path: "/resources/search",
    inputSchema: z.object({
      ResourceQuery: resourceQuerySchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.searchResources(input as SearchResourcesInput),
  }),
  defineTool({
    name: "UpdateAccountSettings",
    description: "Turns the group lifecycle events feature on or off for the account.",
    method: "POST",
    path: "/update-account-settings",
    inputSchema: z.object({
      GroupLifecycleEventsDesiredStatus: z
        .enum(["ACTIVE", "INACTIVE"])
        .optional()
        .describe("Desired state of group lifecycle events."),
    }),
    handler: (input, client) =>
      client.updateAccountSettings(input as UpdateAccountSettingsInput),
  }),
  defineTool({
    name: "UpdateGroup",
    description: "Updates the description of an existing resource group.",
    method: "POST",
    path: "/update-group",
    inputSchema: z.object({
      GroupName: groupNameSchema.optional(),
      Group: groupStringSchema.optional(),
      Description: descriptionSchema.optional(),
    }),
    handler: (input, client) => client.updateGroup(input as UpdateGroupInput),
  }),
  defineTool({
    name: "UpdateGroupQuery",
    description: "Replaces the resource query attached to a resource group.",
    method: "POST",
    path: "/update-group-query",
    inputSchema: z.object({
      GroupName: groupNameSchema.optional(),
      Group: groupStringSchema.optional(),
      ResourceQuery: resourceQuerySchema,
    }),
    handler: (input, client) => client.updateGroupQuery(input as UpdateGroupQueryInput),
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
  client?: ResourceGroupsClient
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

/** Resolves the concrete request path of a tool, substituting path parameters. */
export function toolPath(tool: McpTool, params: Record<string, string> = {}): string {
  if (tool.path.includes("{Arn}")) {
    return resourceTagsPath(params.Arn ?? "");
  }
  return tool.path;
}
