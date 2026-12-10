import { z } from "zod";
import {
  AuthorizationManagementClient,
  type RoleAssignment,
  type RoleAssignmentListResult,
  type RequestOptions,
} from "./client.js";

export interface MCPToolContext {
  client: AuthorizationManagementClient;
}

export interface MCPToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export interface MCPTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, context: MCPToolContext) => Promise<MCPToolResult>;
}

function textResult(payload: unknown): MCPToolResult {
  return { content: [{ type: "text", text: JSON.stringify(payload) }] };
}

function errorResult(error: unknown): MCPToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text", text: message }], isError: true };
}

function queryOptions(filter: string | undefined): RequestOptions {
  return filter === undefined ? {} : { query: { $filter: filter } };
}

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const scope = z
  .string()
  .min(1)
  .describe("The scope of the role assignments, for example /subscriptions/{subscription-id}/.");
const roleAssignmentName = z.string().min(1).describe("The name of the role assignment, usually a GUID.");
const roleAssignmentId = z
  .string()
  .min(1)
  .describe("The fully qualified ID of the role assignment.");
const filter = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The filter to apply on the operation. Use $filter=atScope() to return all role assignments at or above the scope. Use $filter=principalId eq {id} to return all role assignments at, above or below the scope for the specified principal."
  );
const createParameters = z
  .object({
    properties: z
      .object({
        principalId: z.string().optional().describe("The principal ID assigned to the role."),
        roleDefinitionId: z.string().optional().describe("The role definition ID used in the role assignment."),
        canDelegate: z.boolean().optional().describe("The delegation flag used for creating a role assignment."),
      })
      .optional()
      .describe("Role assignment properties."),
  })
  .describe("Parameters for the role assignment.");

export const MCP_TOOLS: MCPTool[] = [
  {
    name: "role_assignments_list",
    description: "Gets all role assignments for the subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_List",
    inputSchema: z.object({ subscriptionId, filter }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[0]!.inputSchema.parse(input) as { subscriptionId: string; filter?: string };
      try {
        const result: RoleAssignmentListResult = await context.client.roleAssignmentsList(
          parsed.subscriptionId,
          queryOptions(parsed.filter)
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_list_for_resource_group",
    description: "Gets role assignments for a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResourceGroup",
    inputSchema: z.object({ subscriptionId, resourceGroupName, filter }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[1]!.inputSchema.parse(input) as {
        subscriptionId: string;
        resourceGroupName: string;
        filter?: string;
      };
      try {
        const result = await context.client.roleAssignmentsListForResourceGroup(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          queryOptions(parsed.filter)
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_list_for_resource",
    description: "Gets role assignments for a resource.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResource",
    inputSchema: z.object({
      subscriptionId,
      resourceGroupName,
      resourceProviderNamespace: z.string().min(1).describe("The namespace of the resource provider."),
      parentResourcePath: z.string().min(1).describe("The parent resource identity."),
      resourceType: z.string().min(1).describe("The resource type of the resource."),
      resourceName: z.string().min(1).describe("The name of the resource to get role assignments for."),
      filter,
    }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[2]!.inputSchema.parse(input) as {
        subscriptionId: string;
        resourceGroupName: string;
        resourceProviderNamespace: string;
        parentResourcePath: string;
        resourceType: string;
        resourceName: string;
        filter?: string;
      };
      try {
        const result = await context.client.roleAssignmentsListForResource(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.resourceProviderNamespace,
          parsed.parentResourcePath,
          parsed.resourceType,
          parsed.resourceName,
          queryOptions(parsed.filter)
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_list_for_scope",
    description: "Gets role assignments for a scope.",
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForScope",
    inputSchema: z.object({ scope, filter }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[3]!.inputSchema.parse(input) as { scope: string; filter?: string };
      try {
        const result = await context.client.roleAssignmentsListForScope(parsed.scope, queryOptions(parsed.filter));
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_delete_by_id",
    description: "Deletes a role assignment by ID.",
    method: "DELETE",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_DeleteById",
    inputSchema: z.object({ roleAssignmentId }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[4]!.inputSchema.parse(input) as { roleAssignmentId: string };
      try {
        const result: RoleAssignment = await context.client.roleAssignmentsDeleteById(parsed.roleAssignmentId);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_get_by_id",
    description: "Gets a role assignment by ID.",
    method: "GET",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_GetById",
    inputSchema: z.object({ roleAssignmentId }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[5]!.inputSchema.parse(input) as { roleAssignmentId: string };
      try {
        const result = await context.client.roleAssignmentsGetById(parsed.roleAssignmentId);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_create_by_id",
    description: "Creates a role assignment by ID.",
    method: "PUT",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_CreateById",
    inputSchema: z.object({ roleAssignmentId, parameters: createParameters }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[6]!.inputSchema.parse(input) as {
        roleAssignmentId: string;
        parameters: z.infer<typeof createParameters>;
      };
      try {
        const result = await context.client.roleAssignmentsCreateById(parsed.roleAssignmentId, parsed.parameters);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_delete",
    description: "Deletes a role assignment.",
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Delete",
    inputSchema: z.object({ scope, roleAssignmentName }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[7]!.inputSchema.parse(input) as { scope: string; roleAssignmentName: string };
      try {
        const result = await context.client.roleAssignmentsDelete(parsed.scope, parsed.roleAssignmentName);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_get",
    description: "Get the specified role assignment.",
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Get",
    inputSchema: z.object({ scope, roleAssignmentName }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[8]!.inputSchema.parse(input) as { scope: string; roleAssignmentName: string };
      try {
        const result = await context.client.roleAssignmentsGet(parsed.scope, parsed.roleAssignmentName);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
  {
    name: "role_assignments_create",
    description: "Creates a role assignment.",
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Create",
    inputSchema: z.object({ scope, roleAssignmentName, parameters: createParameters }),
    handler: async (input, context) => {
      const parsed = MCP_TOOLS[9]!.inputSchema.parse(input) as {
        scope: string;
        roleAssignmentName: string;
        parameters: z.infer<typeof createParameters>;
      };
      try {
        const result = await context.client.roleAssignmentsCreate(
          parsed.scope,
          parsed.roleAssignmentName,
          parsed.parameters
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  },
];

export const MCP_SERVER_INFO = {
  name: "authorization-management-mcp",
  version: "2017-10-01-preview",
  description:
    "Semantic MCP server for Azure Authorization role assignments (RoleAssignments API, 2017-10-01-preview).",
} as const;
