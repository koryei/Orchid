import { z } from "zod";
import { AuthorizationClient, type ClientOptions } from "./client.js";

const permissionSchema = z
  .object({
    actions: z.array(z.string()).optional().describe("Allowed actions."),
    dataActions: z.array(z.string()).optional().describe("Allowed Data actions."),
    notActions: z.array(z.string()).optional().describe("Denied actions."),
    notDataActions: z.array(z.string()).optional().describe("Denied Data actions."),
  })
  .strict();

const roleDefinitionPropertiesSchema = z
  .object({
    assignableScopes: z.array(z.string()).optional().describe("Role definition assignable scopes."),
    description: z.string().optional().describe("The role definition description."),
    permissions: z.array(permissionSchema).optional().describe("Role definition permissions."),
    roleName: z.string().optional().describe("The role name."),
    type: z.string().optional().describe("The role type."),
  })
  .strict();

const roleDefinitionSchema = z
  .object({
    properties: roleDefinitionPropertiesSchema.optional().describe("The role definition properties."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const resourceProviderNamespace = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePath = z.string().min(1).describe("The parent resource identity.");
const resourceType = z.string().min(1).describe("The resource type of the resource.");
const resourceName = z.string().min(1).describe("The name of the resource to get the permissions for.");
const scope = z.string().min(1).describe("The scope of the role definition.");
const roleDefinitionId = z.string().min(1).describe("The ID of the role definition.");
const roleId = z
  .string()
  .min(1)
  .describe(
    "The fully qualified role definition ID. Use /subscriptions/{guid}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId} for subscription level role definitions, or /providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId} for tenant level role definitions."
  );

export const PermissionsListForResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();

export const PermissionsListForResourceInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    resourceProviderNamespace,
    parentResourcePath,
    resourceType,
    resourceName,
  })
  .strict();

export const RoleDefinitionsListInput = z
  .object({
    scope,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("The filter to apply on the operation. Use atScopeAndBelow filter to search below the given scope as well."),
  })
  .strict();

export const RoleDefinitionsDeleteInput = z.object({ scope, roleDefinitionId }).strict();

export const RoleDefinitionsGetInput = z.object({ scope, roleDefinitionId }).strict();

export const RoleDefinitionsCreateOrUpdateInput = z
  .object({
    scope,
    roleDefinitionId,
    body: roleDefinitionSchema.describe("The values for the role definition."),
  })
  .strict();

export const RoleDefinitionsGetByIdInput = z.object({ roleId }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new AuthorizationClient(options);
  return [
    {
      name: "authorization_permissions_list_for_resource_group",
      description: "Gets all permissions the caller has for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      operationId: "Permissions_ListForResourceGroup",
      inputSchema: PermissionsListForResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PermissionsListForResourceGroupInput.parse(input);
        return client.listPermissionsForResourceGroup(parsed);
      },
    },
    {
      name: "authorization_permissions_list_for_resource",
      description: "Gets all permissions the caller has for a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      operationId: "Permissions_ListForResource",
      inputSchema: PermissionsListForResourceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PermissionsListForResourceInput.parse(input);
        return client.listPermissionsForResource(parsed);
      },
    },
    {
      name: "authorization_role_definitions_list",
      description: "Get all role definitions that are applicable at scope and above.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions",
      operationId: "RoleDefinitions_List",
      inputSchema: RoleDefinitionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoleDefinitionsListInput.parse(input);
        return client.listRoleDefinitions(parsed);
      },
    },
    {
      name: "authorization_role_definitions_delete",
      description: "Deletes a role definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_Delete",
      inputSchema: RoleDefinitionsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoleDefinitionsDeleteInput.parse(input);
        const result = await client.deleteRoleDefinition(parsed);
        return { deleted: true, roleDefinition: result ?? null };
      },
    },
    {
      name: "authorization_role_definitions_get",
      description: "Get role definition by name (GUID).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_Get",
      inputSchema: RoleDefinitionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoleDefinitionsGetInput.parse(input);
        return client.getRoleDefinition(parsed);
      },
    },
    {
      name: "authorization_role_definitions_create_or_update",
      description: "Creates or updates a role definition.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_CreateOrUpdate",
      inputSchema: RoleDefinitionsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoleDefinitionsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateRoleDefinition(parsed);
      },
    },
    {
      name: "authorization_role_definitions_get_by_id",
      description: "Gets a role definition by ID.",
      method: "GET",
      path: "/{roleId}",
      operationId: "RoleDefinitions_GetById",
      inputSchema: RoleDefinitionsGetByIdInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RoleDefinitionsGetByIdInput.parse(input);
        return client.getRoleDefinitionById(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
