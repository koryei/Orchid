import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Authorization Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-authorization-authorization-rolebasedcalls-2018-01-01-preview-swag";
const SERVER_VERSION = "0.0.1";

const PROVIDER_PATH = "/providers/Microsoft.Authorization/providerOperations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const RESOURCE_BASE = `${SUBSCRIPTION_PATH}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization`;
const SCOPE_ASSIGNMENTS = "/{scope}/providers/Microsoft.Authorization/roleAssignments";
const SCOPE_DEFINITIONS = "/{scope}/providers/Microsoft.Authorization/roleDefinitions";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (defaults to 2018-01-01-preview)");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The filter to apply on the operation");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Specifies whether to expand the values");

const resourceProviderNamespaceSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The namespace of the resource provider");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group");

const scopeSchema = z
  .string()
  .min(1)
  .describe("The scope of the role assignment or role definition");

const roleIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified role ID, e.g. /subscriptions/{guid}/providers/Microsoft.Authorization/roleDefinitions/{id}"
  );

const roleAssignmentNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the role assignment, any valid GUID");

const roleDefinitionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The ID of the role definition");

const permissionSchema = z
  .object({
    actions: z.array(z.string()).optional(),
    dataActions: z.array(z.string()).optional(),
    notActions: z.array(z.string()).optional(),
    notDataActions: z.array(z.string()).optional(),
  })
  .strict();

const roleAssignmentPropertiesSchema = z
  .object({
    canDelegate: z.boolean().optional().describe("The delegation flag used for creating a role assignment"),
    principalId: z.string().min(1).describe("The principal ID assigned to the role"),
    roleDefinitionId: z.string().min(1).describe("The role definition ID used in the role assignment"),
  })
  .strict();

const roleAssignmentCreateSchema = z
  .object({
    properties: roleAssignmentPropertiesSchema.optional(),
  })
  .strict();

const roleDefinitionPropertiesSchema = z
  .object({
    assignableScopes: z.array(z.string()).optional(),
    description: z.string().optional(),
    permissions: z.array(permissionSchema).optional(),
    roleName: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const roleDefinitionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: roleDefinitionPropertiesSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const providerListSchema = z
  .object({
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const providerGetSchema = z
  .object({
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    parentResourcePath: z.string().describe("The parent resource identity"),
    resourceType: z.string().describe("The resource type of the resource"),
    resourceName: z.string().min(1).describe("The name of the resource"),
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const roleIdSchemaInput = z
  .object({
    roleId: roleIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const roleIdCreateSchema = z
  .object({
    roleId: roleIdSchema,
    parameters: roleAssignmentCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scopeOnlySchema = z
  .object({
    scope: scopeSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentCreateSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    parameters: roleAssignmentCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionSchema = z
  .object({
    scope: scopeSchema,
    roleDefinitionId: roleDefinitionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionCreateSchema = z
  .object({
    scope: scopeSchema,
    roleDefinitionId: roleDefinitionIdSchema,
    parameters: roleDefinitionSchema,
    apiVersion: apiVersionSchema,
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
      name: "provider_operations_metadata_list",
      description: "Gets provider operations metadata for all resource providers.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "ProviderOperationsMetadata_List",
      inputSchema: providerListSchema,
      handler: (input) =>
        run(providerListSchema, input, async (parsed): Promise<ProviderOperationsMetadataListResult> =>
          client.listProviderOperationsMetadata({ expand: parsed.expand, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "provider_operations_metadata_get",
      description: "Gets provider operations metadata for the specified resource provider.",
      method: "GET",
      path: `${PROVIDER_PATH}/{resourceProviderNamespace}`,
      operationId: "ProviderOperationsMetadata_Get",
      inputSchema: providerGetSchema,
      handler: (input) =>
        run(providerGetSchema, input, async (parsed): Promise<ProviderOperationsMetadata> =>
          client.getProviderOperationsMetadata(parsed.resourceProviderNamespace, {
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list",
      description: "Gets all role assignments for the subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Authorization/roleAssignments`,
      operationId: "RoleAssignments_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignments({ filter: parsed.filter, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_list_for_resource_group",
      description: "Gets role assignments for a resource group.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments`,
      operationId: "RoleAssignments_ListForResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignmentsForResourceGroup(parsed.resourceGroupName, {
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "permissions_list_for_resource_group",
      description: "Gets all permissions the caller has for a resource group.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions`,
      operationId: "Permissions_ListForResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<PermissionGetResult> =>
          client.listPermissionsForResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "permissions_list_for_resource",
      description: "Gets all permissions the caller has for a resource.",
      method: "GET",
      path: `${RESOURCE_BASE}/permissions`,
      operationId: "Permissions_ListForResource",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed): Promise<PermissionGetResult> =>
          client.listPermissionsForResource(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderNamespace: parsed.resourceProviderNamespace,
              parentResourcePath: parsed.parentResourcePath,
              resourceType: parsed.resourceType,
              resourceName: parsed.resourceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "role_assignments_list_for_resource",
      description: "Gets role assignments for a resource.",
      method: "GET",
      path: `${RESOURCE_BASE}/roleAssignments`,
      operationId: "RoleAssignments_ListForResource",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignmentsForResource(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderNamespace: parsed.resourceProviderNamespace,
              parentResourcePath: parsed.parentResourcePath,
              resourceType: parsed.resourceType,
              resourceName: parsed.resourceName,
            },
            { filter: parsed.filter, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "role_assignments_delete_by_id",
      description: "Deletes a role assignment by its fully qualified ID.",
      method: "DELETE",
      path: "/{roleId}",
      operationId: "RoleAssignments_DeleteById",
      inputSchema: roleIdSchemaInput,
      handler: (input) =>
        run(roleIdSchemaInput, input, async (parsed): Promise<RoleAssignment> =>
          client.deleteRoleAssignmentById(parsed.roleId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_get_by_id",
      description: "Gets a role assignment by ID.",
      method: "GET",
      path: "/{roleId}",
      operationId: "RoleAssignments_GetById",
      inputSchema: roleIdSchemaInput,
      handler: (input) =>
        run(roleIdSchemaInput, input, async (parsed): Promise<RoleAssignment> =>
          client.getRoleAssignmentById(parsed.roleId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_create_by_id",
      description: "Creates a role assignment by ID.",
      method: "PUT",
      path: "/{roleId}",
      operationId: "RoleAssignments_CreateById",
      inputSchema: roleIdCreateSchema,
      handler: (input) =>
        run(roleIdCreateSchema, input, async (parsed): Promise<RoleAssignment> => {
          const body: RoleAssignmentCreateParameters = parsed.parameters;
          return client.createRoleAssignmentById(parsed.roleId, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "role_assignments_list_for_scope",
      description: "Gets role assignments for a scope.",
      method: "GET",
      path: SCOPE_ASSIGNMENTS,
      operationId: "RoleAssignments_ListForScope",
      inputSchema: scopeOnlySchema,
      handler: (input) =>
        run(scopeOnlySchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignmentsForScope(parsed.scope, {
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_delete",
      description: "Deletes a role assignment.",
      method: "DELETE",
      path: `${SCOPE_ASSIGNMENTS}/{roleAssignmentName}`,
      operationId: "RoleAssignments_Delete",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.deleteRoleAssignment(parsed.scope, parsed.roleAssignmentName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_get",
      description: "Get the specified role assignment.",
      method: "GET",
      path: `${SCOPE_ASSIGNMENTS}/{roleAssignmentName}`,
      operationId: "RoleAssignments_Get",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.getRoleAssignment(parsed.scope, parsed.roleAssignmentName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_create",
      description: "Creates a role assignment.",
      method: "PUT",
      path: `${SCOPE_ASSIGNMENTS}/{roleAssignmentName}`,
      operationId: "RoleAssignments_Create",
      inputSchema: assignmentCreateSchema,
      handler: (input) =>
        run(assignmentCreateSchema, input, async (parsed): Promise<RoleAssignment> => {
          const body: RoleAssignmentCreateParameters = parsed.parameters;
          return client.createRoleAssignment(parsed.scope, parsed.roleAssignmentName, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "role_definitions_list",
      description: "Get all role definitions that are applicable at scope and above.",
      method: "GET",
      path: SCOPE_DEFINITIONS,
      operationId: "RoleDefinitions_List",
      inputSchema: scopeOnlySchema,
      handler: (input) =>
        run(scopeOnlySchema, input, async (parsed): Promise<RoleDefinitionListResult> =>
          client.listRoleDefinitions(parsed.scope, { filter: parsed.filter, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_definitions_delete",
      description: "Deletes a role definition.",
      method: "DELETE",
      path: `${SCOPE_DEFINITIONS}/{roleDefinitionId}`,
      operationId: "RoleDefinitions_Delete",
      inputSchema: definitionSchema,
      handler: (input) =>
        run(definitionSchema, input, async (parsed): Promise<RoleDefinition> =>
          client.deleteRoleDefinition(parsed.scope, parsed.roleDefinitionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_definitions_get",
      description: "Get role definition by name (GUID).",
      method: "GET",
      path: `${SCOPE_DEFINITIONS}/{roleDefinitionId}`,
      operationId: "RoleDefinitions_Get",
      inputSchema: definitionSchema,
      handler: (input) =>
        run(definitionSchema, input, async (parsed): Promise<RoleDefinition> =>
          client.getRoleDefinition(parsed.scope, parsed.roleDefinitionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_definitions_create_or_update",
      description: "Creates or updates a role definition.",
      method: "PUT",
      path: `${SCOPE_DEFINITIONS}/{roleDefinitionId}`,
      operationId: "RoleDefinitions_CreateOrUpdate",
      inputSchema: definitionCreateSchema,
      handler: (input) =>
        run(definitionCreateSchema, input, async (parsed): Promise<RoleDefinition> => {
          const body: RoleDefinition = parsed.parameters;
          return client.createOrUpdateRoleDefinition(parsed.scope, parsed.roleDefinitionId, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "role_definitions_get_by_id",
      description: "Gets a role definition by its fully qualified ID.",
      method: "GET",
      path: "/{roleId}?disambiguation_dummy",
      operationId: "RoleDefinitions_GetById",
      inputSchema: roleIdSchemaInput,
      handler: (input) =>
        run(roleIdSchemaInput, input, async (parsed): Promise<RoleDefinition> =>
          client.getRoleDefinitionById(parsed.roleId, { apiVersion: parsed.apiVersion })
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
