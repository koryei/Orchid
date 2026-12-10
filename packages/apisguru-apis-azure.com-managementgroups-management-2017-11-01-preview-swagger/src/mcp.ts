import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagementGroup,
  type ManagementGroupListResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Management Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-managementgroups-management-2017-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const groupId = z
  .string()
  .min(1)
  .describe("Management group ID, e.g. 00000000-0000-0000-0000-000000000001");
const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription ID, e.g. 00000000-0000-0000-0000-000000000011");
const expand = z
  .literal("children")
  .optional()
  .describe("$expand=children requests inclusion of children in the response payload");
const recurse = z
  .boolean()
  .optional()
  .describe("$recurse=true requests inclusion of the entire hierarchy in the response payload");
const skipToken = z
  .string()
  .min(1)
  .optional()
  .describe("Page continuation token taken from a previous response nextLink");
const cacheControl = z
  .string()
  .min(1)
  .optional()
  .describe("Cache-Control request header; no-cache bypasses server caches");

const listSchema = z.object({ skipToken, cacheControl }).strict();
const getSchema = z.object({ groupId, expand, recurse, cacheControl }).strict();
const createSchema = z
  .object({
    groupId,
    displayName: z.string().min(1).optional().describe("The friendly name of the management group"),
    parentId: z
      .string()
      .min(1)
      .optional()
      .describe("The fully qualified ID of the parent management group"),
    cacheControl,
  })
  .strict();
const updateSchema = createSchema;
const deleteSchema = z.object({ groupId, cacheControl }).strict();
const subscriptionSchema = z.object({ groupId, subscriptionId, cacheControl }).strict();
const operationsSchema = z.object({}).strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_management_groups",
      description:
        "List management groups for the authenticated user from GET /providers/Microsoft.Management/managementGroups.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups",
      operationId: "ManagementGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ManagementGroupListResult> =>
          client.listManagementGroups({ skipToken: parsed.skipToken }, { cacheControl: parsed.cacheControl })
        ),
    },
    {
      name: "get_management_group",
      description:
        "Get the details of a management group, optionally expanding children or the whole hierarchy.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.getManagementGroup(
            parsed.groupId,
            { expand: parsed.expand, recurse: parsed.recurse },
            { cacheControl: parsed.cacheControl }
          )
        ),
    },
    {
      name: "create_or_update_management_group",
      description:
        "Create a management group or update it when it already exists via PUT on /providers/Microsoft.Management/managementGroups/{groupId}.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.createOrUpdateManagementGroup(
            parsed.groupId,
            { displayName: parsed.displayName, parentId: parsed.parentId },
            { cacheControl: parsed.cacheControl }
          )
        ),
    },
    {
      name: "update_management_group",
      description:
        "Update an existing management group via PATCH on /providers/Microsoft.Management/managementGroups/{groupId}.",
      method: "PATCH",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ManagementGroup> =>
          client.updateManagementGroup(
            parsed.groupId,
            { displayName: parsed.displayName, parentId: parsed.parentId },
            { cacheControl: parsed.cacheControl }
          )
        ),
    },
    {
      name: "delete_management_group",
      description:
        "Delete a management group; fails when it still contains child resources, via DELETE on /providers/Microsoft.Management/managementGroups/{groupId}.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: string }> => {
          await client.deleteManagementGroup(parsed.groupId, { cacheControl: parsed.cacheControl });
          return { deleted: parsed.groupId };
        }),
    },
    {
      name: "add_subscription_to_management_group",
      description:
        "Associate an existing subscription with a management group via PUT on /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      operationId: "ManagementGroupSubscriptions_Create",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<{ associated: string }> => {
          await client.createManagementGroupSubscription(parsed.groupId, parsed.subscriptionId, {
            cacheControl: parsed.cacheControl,
          });
          return { associated: parsed.subscriptionId };
        }),
    },
    {
      name: "remove_subscription_from_management_group",
      description:
        "De-associate a subscription from a management group via DELETE on /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
      operationId: "ManagementGroupSubscriptions_Delete",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<{ deassociated: string }> => {
          await client.deleteManagementGroupSubscription(parsed.groupId, parsed.subscriptionId, {
            cacheControl: parsed.cacheControl,
          });
          return { deassociated: parsed.subscriptionId };
        }),
    },
    {
      name: "list_operations",
      description:
        "List all available Microsoft.Management REST API operations from GET /providers/Microsoft.Management/operations.",
      method: "GET",
      path: "/providers/Microsoft.Management/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
