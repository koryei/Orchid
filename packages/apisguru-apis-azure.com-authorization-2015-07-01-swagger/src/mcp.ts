import { z } from "zod";
import {
  ApiError,
  AuthorizationClient,
  type PermissionGetResult,
  type ProviderOperationsMetadata,
  type ProviderOperationsMetadataListResult,
  type RoleAssignment,
  type RoleAssignmentCreateParameters,
  type RoleAssignmentListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-authorization-2015-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group (case insensitive).");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter applied to the operation, for example atScope() or principalId eq {id}.");
const expandSchema = z.string().optional().describe("Specifies whether to expand the values.");
const scopeSchema = z
  .string()
  .min(1)
  .describe("The scope of the role assignment or role definition, such as /subscriptions/{id}.");
const roleAssignmentIdParamSchema = z
  .string()
  .min(1)
  .describe("The fully qualified ID of the role assignment, including scope, resource name and resource type.");
const roleAssignmentNameSchema = z.string().min(1).describe("The name of the role assignment (a GUID).");
const roleDefinitionIdSchema = z.string().min(1).describe("The ID of the role definition.");
const resourceProviderNamespaceSchema = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePathSchema = z.string().min(1).describe("The parent resource identity.");
const resourceTypeSchema = z.string().min(1).describe("The resource type of the resource.");
const resourceNameSchema = z.string().min(1).describe("The name of the resource.");

const permissionSchema = z
  .object({
    actions: z.array(z.string()).optional().describe("Allowed actions."),
    notActions: z.array(z.string()).optional().describe("Denied actions."),
  })
  .strict();

const roleAssignmentPropertiesSchema = z
  .object({
    principalId: z.string().optional().describe("The principal ID assigned to the role."),
    roleDefinitionId: z.string().optional().describe("The role definition ID used in the role assignment."),
  })
  .strict();

const roleAssignmentCreateParametersSchema: z.ZodType<RoleAssignmentCreateParameters> = z
  .object({
    properties: roleAssignmentPropertiesSchema.describe("The role assignment properties."),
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

const roleDefinitionSchema: z.ZodType<RoleDefinition> = z
  .object({
    id: z.string().optional().describe("The role definition ID."),
    name: z.string().optional().describe("The role definition name."),
    properties: roleDefinitionPropertiesSchema.optional().describe("The role definition properties."),
    type: z.string().optional().describe("The role definition type."),
  })
  .strict();

const elevateAccessSchema = z.object({}).strict();

const providerOperationsListSchema = z.object({ expand: expandSchema }).strict();

const providerOperationsGetSchema = z
  .object({ resourceProviderNamespace: resourceProviderNamespaceSchema, expand: expandSchema })
  .strict();

const listBySubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema })
  .strict();

const listForResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, filter: filterSchema })
  .strict();

const permissionsForResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const resourceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    parentResourcePath: parentResourcePathSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const roleAssignmentsForResourceSchema = resourceScopeSchema.extend({ filter: filterSchema }).strict();

const roleAssignmentIdSchema = z.object({ roleAssignmentId: roleAssignmentIdParamSchema }).strict();

const roleAssignmentIdWithBodySchema = z
  .object({
    roleAssignmentId: roleAssignmentIdParamSchema,
    body: roleAssignmentCreateParametersSchema.describe("Parameters for the role assignment."),
  })
  .strict();

const listForScopeSchema = z.object({ scope: scopeSchema, filter: filterSchema }).strict();

const roleAssignmentKeySchema = z
  .object({ scope: scopeSchema, roleAssignmentName: roleAssignmentNameSchema })
  .strict();

const roleAssignmentCreateSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    body: roleAssignmentCreateParametersSchema.describe("Parameters for the role assignment."),
  })
  .strict();

const roleDefinitionKeySchema = z
  .object({ scope: scopeSchema, roleDefinitionId: roleDefinitionIdSchema })
  .strict();

const roleDefinitionCreateSchema = z
  .object({
    scope: scopeSchema,
    roleDefinitionId: roleDefinitionIdSchema,
    body: roleDefinitionSchema.describe("The values for the role definition."),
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
export function createMcpTools(client: AuthorizationClient): readonly McpTool[] {
  return [
    {
      name: "elevate_access",
      description: "Elevates access for a Global Administrator.",
      method: "POST",
      path: "/providers/Microsoft.Authorization/elevateAccess",
      operationId: "ElevateAccess_Post",
      inputSchema: elevateAccessSchema,
      handler: (input) =>
        run(elevateAccessSchema, input, async (): Promise<null> => {
          await client.elevateAccess();
          return null;
        }),
    },
    {
      name: "provider_operations_list",
      description: "Gets provider operations metadata for all resource providers.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/providerOperations",
      operationId: "ProviderOperationsMetadata_List",
      inputSchema: providerOperationsListSchema,
      handler: (input) =>
        run(
          providerOperationsListSchema,
          input,
          async (parsed): Promise<ProviderOperationsMetadataListResult> =>
            client.listProviderOperations({ expand: parsed.expand })
        ),
    },
    {
      name: "provider_operations_get",
      description: "Gets provider operations metadata for the specified resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
      operationId: "ProviderOperationsMetadata_Get",
      inputSchema: providerOperationsGetSchema,
      handler: (input) =>
        run(
          providerOperationsGetSchema,
          input,
          async (parsed): Promise<ProviderOperationsMetadata> =>
            client.getProviderOperationsMetadata(parsed.resourceProviderNamespace, { expand: parsed.expand })
        ),
    },
    {
      name: "role_assignments_list",
      description: "Gets all role assignments for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
      operationId: "RoleAssignments_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<RoleAssignmentListResult> =>
            client.listRoleAssignments(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "role_assignments_list_for_resource_group",
      description: "Gets role assignments for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
      operationId: "RoleAssignments_ListForResourceGroup",
      inputSchema: listForResourceGroupSchema,
      handler: (input) =>
        run(
          listForResourceGroupSchema,
          input,
          async (parsed): Promise<RoleAssignmentListResult> =>
            client.listRoleAssignmentsForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "permissions_list_for_resource_group",
      description: "Gets all permissions the caller has for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      operationId: "Permissions_ListForResourceGroup",
      inputSchema: permissionsForResourceGroupSchema,
      handler: (input) =>
        run(
          permissionsForResourceGroupSchema,
          input,
          async (parsed): Promise<PermissionGetResult> =>
            client.listPermissionsForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "permissions_list_for_resource",
      description: "Gets all permissions the caller has for a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      operationId: "Permissions_ListForResource",
      inputSchema: resourceScopeSchema,
      handler: (input) =>
        run(
          resourceScopeSchema,
          input,
          async (parsed): Promise<PermissionGetResult> =>
            client.listPermissionsForResource(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceProviderNamespace,
              parsed.parentResourcePath,
              parsed.resourceType,
              parsed.resourceName
            )
        ),
    },
    {
      name: "role_assignments_list_for_resource",
      description: "Gets role assignments for a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
      operationId: "RoleAssignments_ListForResource",
      inputSchema: roleAssignmentsForResourceSchema,
      handler: (input) =>
        run(
          roleAssignmentsForResourceSchema,
          input,
          async (parsed): Promise<RoleAssignmentListResult> =>
            client.listRoleAssignmentsForResource(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceProviderNamespace,
              parsed.parentResourcePath,
              parsed.resourceType,
              parsed.resourceName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "role_assignments_delete_by_id",
      description: "Deletes a role assignment by its fully qualified ID.",
      method: "DELETE",
      path: "/{roleAssignmentId}",
      operationId: "RoleAssignments_DeleteById",
      inputSchema: roleAssignmentIdSchema,
      handler: (input) =>
        run(roleAssignmentIdSchema, input, async (parsed): Promise<null> => {
          await client.deleteRoleAssignmentById(parsed.roleAssignmentId);
          return null;
        }),
    },
    {
      name: "role_assignments_get_by_id",
      description: "Gets a role assignment by ID.",
      method: "GET",
      path: "/{roleAssignmentId}",
      operationId: "RoleAssignments_GetById",
      inputSchema: roleAssignmentIdSchema,
      handler: (input) =>
        run(
          roleAssignmentIdSchema,
          input,
          async (parsed): Promise<RoleAssignment> => client.getRoleAssignmentById(parsed.roleAssignmentId)
        ),
    },
    {
      name: "role_assignments_create_by_id",
      description: "Creates a role assignment by ID.",
      method: "PUT",
      path: "/{roleAssignmentId}",
      operationId: "RoleAssignments_CreateById",
      inputSchema: roleAssignmentIdWithBodySchema,
      handler: (input) =>
        run(
          roleAssignmentIdWithBodySchema,
          input,
          async (parsed): Promise<RoleAssignment> =>
            client.createRoleAssignmentById(parsed.roleAssignmentId, parsed.body)
        ),
    },
    {
      name: "role_assignments_list_for_scope",
      description: "Gets role assignments for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleAssignments",
      operationId: "RoleAssignments_ListForScope",
      inputSchema: listForScopeSchema,
      handler: (input) =>
        run(
          listForScopeSchema,
          input,
          async (parsed): Promise<RoleAssignmentListResult> =>
            client.listRoleAssignmentsForScope(parsed.scope, { filter: parsed.filter })
        ),
    },
    {
      name: "role_assignments_delete",
      description: "Deletes a role assignment.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      operationId: "RoleAssignments_Delete",
      inputSchema: roleAssignmentKeySchema,
      handler: (input) =>
        run(roleAssignmentKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRoleAssignment(parsed.scope, parsed.roleAssignmentName);
          return null;
        }),
    },
    {
      name: "role_assignments_get",
      description: "Get the specified role assignment.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      operationId: "RoleAssignments_Get",
      inputSchema: roleAssignmentKeySchema,
      handler: (input) =>
        run(
          roleAssignmentKeySchema,
          input,
          async (parsed): Promise<RoleAssignment> =>
            client.getRoleAssignment(parsed.scope, parsed.roleAssignmentName)
        ),
    },
    {
      name: "role_assignments_create",
      description: "Creates a role assignment.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      operationId: "RoleAssignments_Create",
      inputSchema: roleAssignmentCreateSchema,
      handler: (input) =>
        run(
          roleAssignmentCreateSchema,
          input,
          async (parsed): Promise<RoleAssignment> =>
            client.createRoleAssignment(parsed.scope, parsed.roleAssignmentName, parsed.body)
        ),
    },
    {
      name: "role_definitions_list",
      description: "Get all role definitions that are applicable at scope and above.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions",
      operationId: "RoleDefinitions_List",
      inputSchema: listForScopeSchema,
      handler: (input) =>
        run(
          listForScopeSchema,
          input,
          async (parsed): Promise<RoleDefinitionListResult> =>
            client.listRoleDefinitions(parsed.scope, { filter: parsed.filter })
        ),
    },
    {
      name: "role_definitions_delete",
      description: "Deletes a role definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_Delete",
      inputSchema: roleDefinitionKeySchema,
      handler: (input) =>
        run(roleDefinitionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteRoleDefinition(parsed.scope, parsed.roleDefinitionId);
          return null;
        }),
    },
    {
      name: "role_definitions_get",
      description: "Get role definition by name (GUID).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_Get",
      inputSchema: roleDefinitionKeySchema,
      handler: (input) =>
        run(
          roleDefinitionKeySchema,
          input,
          async (parsed): Promise<RoleDefinition> =>
            client.getRoleDefinition(parsed.scope, parsed.roleDefinitionId)
        ),
    },
    {
      name: "role_definitions_create_or_update",
      description: "Creates or updates a role definition.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      operationId: "RoleDefinitions_CreateOrUpdate",
      inputSchema: roleDefinitionCreateSchema,
      handler: (input) =>
        run(
          roleDefinitionCreateSchema,
          input,
          async (parsed): Promise<RoleDefinition> =>
            client.createOrUpdateRoleDefinition(parsed.scope, parsed.roleDefinitionId, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AuthorizationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AuthorizationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AuthorizationClient());
