import { z } from "zod";
import {
  ApiError,
  IpGroupsClient,
  type IpGroup,
  type IpGroupListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Azure IpGroups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ipgroups-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const ipGroupsNameSchema = z.string().min(1).describe("The name of the IpGroups resource.");
const expandSchema = z
  .string()
  .optional()
  .describe("Expands resourceIds (of Firewalls/Network Security Groups etc.) back referenced by the IpGroups.");

const ipGroupPropertiesSchema = z
  .object({
    firewalls: z
      .array(z.object({ id: z.string().optional().describe("Resource ID.") }).strict())
      .optional()
      .describe("List of references to Azure resources that this IpGroups is associated with."),
    ipAddresses: z
      .array(z.string())
      .optional()
      .describe("IpAddresses/IpAddressPrefixes in the IpGroups resource."),
    provisioningState: z
      .enum(["Succeeded", "Updating", "Deleting", "Failed"])
      .optional()
      .describe("The current provisioning state."),
  })
  .strict();

const ipGroupSchema: z.ZodType<IpGroup> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: ipGroupPropertiesSchema.optional().describe("The IpGroups property information."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const ipGroupKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ipGroupsName: ipGroupsNameSchema,
  })
  .strict();

const ipGroupGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ipGroupsName: ipGroupsNameSchema,
    expand: expandSchema,
  })
  .strict();

const ipGroupTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ipGroupsName: ipGroupsNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to the update IpGroups operation."),
  })
  .strict();

const ipGroupCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ipGroupsName: ipGroupsNameSchema,
    body: ipGroupSchema.describe("Parameters supplied to the create or update IpGroups operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IpGroupsClient): readonly McpTool[] {
  return [
    {
      name: "ip_groups_list",
      description: "Gets all IpGroups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ipGroups",
      operationId: "IpGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<IpGroupListResult> => client.listIpGroups(parsed.subscriptionId)
        ),
    },
    {
      name: "ip_groups_list_by_resource_group",
      description: "Gets all IpGroups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups",
      operationId: "IpGroups_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<IpGroupListResult> =>
            client.listIpGroupsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "ip_groups_delete",
      description: "Deletes the specified IpGroups.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      operationId: "IpGroups_Delete",
      inputSchema: ipGroupKeySchema,
      handler: (input) =>
        run(ipGroupKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteIpGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.ipGroupsName);
          return null;
        }),
    },
    {
      name: "ip_groups_get",
      description: "Gets the specified IpGroups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      operationId: "IpGroups_Get",
      inputSchema: ipGroupGetSchema,
      handler: (input) =>
        run(
          ipGroupGetSchema,
          input,
          async (parsed): Promise<IpGroup> =>
            client.getIpGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.ipGroupsName, {
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "ip_groups_update_groups",
      description: "Updates tags of an IpGroups resource.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      operationId: "IpGroups_UpdateGroups",
      inputSchema: ipGroupTagsSchema,
      handler: (input) =>
        run(
          ipGroupTagsSchema,
          input,
          async (parsed): Promise<IpGroup> =>
            client.updateIpGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ipGroupsName,
              parsed.body
            )
        ),
    },
    {
      name: "ip_groups_create_or_update",
      description: "Creates or updates an IpGroups in a specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}",
      operationId: "IpGroups_CreateOrUpdate",
      inputSchema: ipGroupCreateSchema,
      handler: (input) =>
        run(
          ipGroupCreateSchema,
          input,
          async (parsed): Promise<IpGroup> =>
            client.createOrUpdateIpGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ipGroupsName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IpGroupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IpGroupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IpGroupsClient());
