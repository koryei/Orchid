import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PermissionGetResult,
  type RoleDefinition,
  type RoleDefinitionListResult,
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

/** Semantic MCP server exposing every operation of the Azure Authorization API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-authorization-authorization-roledefinitionscalls-2015-07-01-swagge";
const SERVER_VERSION = "2015-07-01";

const permissionSchema = z
  .object({
    actions: z.array(z.string()).optional().describe("Allowed actions"),
    notActions: z.array(z.string()).optional().describe("Denied actions"),
  })
  .strict();

const roleDefinitionPropertiesSchema = z
  .object({
    roleName: z.string().optional().describe("The role name"),
    description: z.string().optional().describe("The role definition description"),
    type: z.string().optional().describe("The role type"),
    permissions: z.array(permissionSchema).optional().describe("Role definition permissions"),
    assignableScopes: z.array(z.string()).optional().describe("Role definition assignable scopes"),
  })
  .strict();

const roleDefinitionBodySchema = z
  .object({
    id: z.string().optional().describe("The role definition ID (read-only on the service)"),
    name: z.string().optional().describe("The role definition name (read-only on the service)"),
    type: z.string().optional().describe("The role definition type (read-only on the service)"),
    properties: roleDefinitionPropertiesSchema.optional().describe("Role definition properties"),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
    resourceGroupName: z.string().min(1).describe("The resource group name (case insensitive)"),
  })
  .strict();

const resourcePermissionsSchema = subscriptionSchema
  .extend({
    resourceProviderNamespace: z.string().min(1).describe("The namespace of the resource provider"),
    parentResourcePath: z.string().describe("The parent resource identity"),
    resourceType: z.string().describe("The resource type of the resource"),
    resourceName: z.string().min(1).describe("The name of the resource"),
  })
  .strict();

const roleDefinitionIdOnlySchema = z
  .object({
    roleDefinitionId: z
      .string()
      .min(1)
      .describe(
        "The fully qualified role definition ID, e.g. /subscriptions/{guid}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}"
      ),
  })
  .strict();

const listSchema = z
  .object({
    scope: z.string().min(1).describe("The scope of the role definition"),
    filter: z
      .string()
      .optional()
      .describe("The filter to apply on the operation; use atScopeAndBelow to search below the scope as well"),
  })
  .strict();

const scopedSchema = z
  .object({
    scope: z.string().min(1).describe("The scope of the role definition"),
    roleDefinitionId: z.string().min(1).describe("The ID of the role definition (GUID)"),
  })
  .strict();

const createOrUpdateSchema = scopedSchema
  .extend({
    body: roleDefinitionBodySchema.describe("The values for the role definition"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "permissions_list_for_resource_group",
      description: "Gets all permissions the caller has for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      operationId: "Permissions_ListForResourceGroup",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PermissionGetResult> =>
          client.listPermissionsForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "permissions_list_for_resource",
      description: "Gets all permissions the caller has for a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      operationId: "Permissions_ListForResource",
      inputSchema: resourcePermissionsSchema,
      handler: (input) =>
        run(resourcePermissionsSchema, input, async (parsed): Promise<PermissionGetResult> =>
          client.listPermissionsForResource(parsed)
        ),
    },
    {
      name: "role_definitions_get_by_id",
      description: "Gets a role definition by its fully qualified ID.",
      method: "GET",
      path: "/{roleDefinitionId}",
      operationId: "RoleDefinitions_GetById",
      inputSchema: roleDefinitionIdOnlySchema,
      handler: (input) =>
        run(roleDefinitionIdOnlySchema, input, async (parsed): Promise<RoleDefinition> =>
          client.getRoleDefinitionById(parsed.roleDefinitionId)
        ),
    },
    {
      name: "role_definitions_list",
      description: "Get all role definitions that are applicable at scope and above.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions",
      operationId: "RoleDefinitions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<RoleDefinitionListResult> =>
          client.listRoleDefinitions({ scope: parsed.scope, filter: parsed.filter })
        ),
    },
    {
      name: "role_definitions_delete",
      description: "Deletes a role definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_Delete",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<RoleDefinition> => client.deleteRoleDefinition(parsed)),
    },
    {
      name: "role_definitions_get",
      description: "Get role definition by name (GUID).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_Get",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<RoleDefinition> => client.getRoleDefinition(parsed)),
    },
    {
      name: "role_definitions_create_or_update",
      description: "Creates or updates a role definition.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<RoleDefinition> =>
          client.createOrUpdateRoleDefinition(
            { scope: parsed.scope, roleDefinitionId: parsed.roleDefinitionId },
            parsed.body
          )
        ),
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
