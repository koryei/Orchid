import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RoleAssignment,
  type RoleAssignmentCreateParameters,
  type RoleAssignmentListResult,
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

/** Semantic MCP server exposing every role assignments operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2018-01-01-previe";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ROLE_ASSIGNMENTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_GROUP_ROLE_ASSIGNMENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_ROLE_ASSIGNMENTS =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}" +
  "/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments";
const ROLE_ID_PATH = "/{roleId}";
const SCOPE_ROLE_ASSIGNMENTS = "/{scope}/providers/Microsoft.Authorization/roleAssignments";
const SCOPE_ROLE_ASSIGNMENT = "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2018-01-01-preview");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The filter to apply on the operation. Use $filter=atScope() to return all role assignments at or above the scope. " +
      "Use $filter=principalId eq {id} to return all role assignments at, above or below the scope for the specified principal."
  );

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the role assignment. Can be any REST resource instance, e.g. '/subscriptions/{subscription-id}/' or " +
      "'/subscriptions/{subscription-id}/resourceGroups/{resource-group-name}'."
  );

const roleAssignmentNameSchema = z
  .string()
  .min(1)
  .describe("The name of the role assignment. It can be any valid GUID");

const roleIdSchema = z
  .string()
  .min(1)
  .describe("The fully qualified ID of the role assignment, e.g. /subscriptions/{sub}/providers/Microsoft.Authorization/roleAssignments/{guid}");

const roleAssignmentPropertiesSchema = z
  .object({
    canDelegate: z.boolean().optional().describe("The delegation flag used for creating a role assignment"),
    principalId: z
      .string()
      .min(1)
      .describe("The principal ID assigned to the role. Maps to the ID inside the Active Directory"),
    roleDefinitionId: z
      .string()
      .min(1)
      .describe("The role definition ID used in the role assignment"),
  })
  .strict()
  .describe("Role assignment properties");

const createBodySchema = z
  .object({
    properties: roleAssignmentPropertiesSchema,
  })
  .strict()
  .describe("Parameters for the role assignment");

const listSubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z.string().min(1).describe("The namespace of the resource provider"),
    parentResourcePath: z.string().min(1).describe("The parent resource identity"),
    resourceType: z.string().min(1).describe("The resource type of the resource"),
    resourceName: z.string().min(1).describe("The name of the resource to get role assignments for"),
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listScopeSchema = z
  .object({
    scope: scopeSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const roleIdSchemaObject = z
  .object({
    roleId: roleIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createByIdSchema = z
  .object({
    roleId: roleIdSchema,
    body: createBodySchema,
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

const createAssignmentSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    body: createBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

function asBody(value: z.infer<typeof createBodySchema>): RoleAssignmentCreateParameters {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "role_assignments_list",
      description: `Gets all role assignments for the subscription from GET ${SUBSCRIPTION_ROLE_ASSIGNMENTS}.`,
      method: "GET",
      path: SUBSCRIPTION_ROLE_ASSIGNMENTS,
      operationId: "RoleAssignments_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignments({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource_group",
      description: `Gets role assignments for a resource group from GET ${RESOURCE_GROUP_ROLE_ASSIGNMENTS}.`,
      method: "GET",
      path: RESOURCE_GROUP_ROLE_ASSIGNMENTS,
      operationId: "RoleAssignments_ListForResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignmentsForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource",
      description: `Gets role assignments for a resource from GET ${RESOURCE_ROLE_ASSIGNMENTS}.`,
      method: "GET",
      path: RESOURCE_ROLE_ASSIGNMENTS,
      operationId: "RoleAssignments_ListForResource",
      inputSchema: listResourceSchema,
      handler: (input) =>
        run(listResourceSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignmentsForResource({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceProviderNamespace: parsed.resourceProviderNamespace,
            parentResourcePath: parsed.parentResourcePath,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_scope",
      description: `Gets role assignments for a scope from GET ${SCOPE_ROLE_ASSIGNMENTS}.`,
      method: "GET",
      path: SCOPE_ROLE_ASSIGNMENTS,
      operationId: "RoleAssignments_ListForScope",
      inputSchema: listScopeSchema,
      handler: (input) =>
        run(listScopeSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listRoleAssignmentsForScope({
            scope: parsed.scope,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_delete_by_id",
      description: `Deletes a role assignment by its full ID from DELETE ${ROLE_ID_PATH}.`,
      method: "DELETE",
      path: ROLE_ID_PATH,
      operationId: "RoleAssignments_DeleteById",
      inputSchema: roleIdSchemaObject,
      handler: (input) =>
        run(roleIdSchemaObject, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.deleteRoleAssignmentById({ roleId: parsed.roleId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_get_by_id",
      description: `Gets a role assignment by its full ID from GET ${ROLE_ID_PATH}.`,
      method: "GET",
      path: ROLE_ID_PATH,
      operationId: "RoleAssignments_GetById",
      inputSchema: roleIdSchemaObject,
      handler: (input) =>
        run(roleIdSchemaObject, input, async (parsed): Promise<RoleAssignment> =>
          client.getRoleAssignmentById({ roleId: parsed.roleId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_create_by_id",
      description: `Creates a role assignment by its full ID from PUT ${ROLE_ID_PATH}.`,
      method: "PUT",
      path: ROLE_ID_PATH,
      operationId: "RoleAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.createRoleAssignmentById({
            roleId: parsed.roleId,
            body: asBody(parsed.body),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_delete",
      description: `Deletes a role assignment from DELETE ${SCOPE_ROLE_ASSIGNMENT}.`,
      method: "DELETE",
      path: SCOPE_ROLE_ASSIGNMENT,
      operationId: "RoleAssignments_Delete",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.deleteRoleAssignment({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_get",
      description: `Gets the specified role assignment from GET ${SCOPE_ROLE_ASSIGNMENT}.`,
      method: "GET",
      path: SCOPE_ROLE_ASSIGNMENT,
      operationId: "RoleAssignments_Get",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.getRoleAssignment({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_create",
      description: `Creates a role assignment from PUT ${SCOPE_ROLE_ASSIGNMENT}.`,
      method: "PUT",
      path: SCOPE_ROLE_ASSIGNMENT,
      operationId: "RoleAssignments_Create",
      inputSchema: createAssignmentSchema,
      handler: (input) =>
        run(createAssignmentSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.createRoleAssignment({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            body: asBody(parsed.body),
            apiVersion: parsed.apiVersion,
          })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
