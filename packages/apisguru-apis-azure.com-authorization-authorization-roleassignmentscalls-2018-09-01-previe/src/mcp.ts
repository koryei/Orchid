import { z } from "zod";
import {
  ApiError,
  RoleAssignmentsClient,
  type ClientOptions,
  type PrincipalType,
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

/** Semantic MCP server exposing every operation of the Role Assignments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2018-09-01-previe";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/" +
  "{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments";
const BY_ID_PATH = "/{roleId}";
const SCOPE_PATH = "/{scope}/providers/Microsoft.Authorization/roleAssignments";
const ASSIGNMENT_PATH = `${SCOPE_PATH}/{roleAssignmentName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-09-01-preview");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Filter to apply on the operation. Use $filter=atScope() to return all role assignments at or above the scope. " +
      "Use $filter=principalId eq {id} to return all role assignments at, above or below the scope for the principal."
  );

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the role assignment. It can be any REST resource instance, for example " +
      "'/subscriptions/{subscription-id}/' or '/subscriptions/{subscription-id}/resourceGroups/{resource-group-name}'."
  );

const roleIdSchema = z.string().min(1).describe("The ID of the role assignment (full Azure resource ID).");

const roleAssignmentNameSchema = z
  .string()
  .min(1)
  .describe("The name of the role assignment. It can be any valid GUID.");

const principalTypeSchema = z
  .enum([
    "User",
    "Group",
    "ServicePrincipal",
    "Unknown",
    "DirectoryRoleTemplate",
    "ForeignGroup",
    "Application",
    "MSI",
    "DirectoryObjectOrGroup",
    "Everyone",
  ])
  .describe("The principal type of the assigned principal ID.");

const createParametersSchema = z
  .object({
    properties: z
      .object({
        roleDefinitionId: z.string().min(1).describe("The role definition ID used in the role assignment."),
        principalId: z
          .string()
          .min(1)
          .describe("The principal ID assigned to the role (user, service principal or security group)."),
        principalType: principalTypeSchema.optional(),
        canDelegate: z.boolean().optional().describe("The delegation flag used for creating a role assignment."),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters for the role assignment.");

const subscriptionListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z.string().min(1).describe("The namespace of the resource provider."),
    parentResourcePath: z.string().min(1).describe("The parent resource identity."),
    resourceType: z.string().min(1).describe("The resource type of the resource."),
    resourceName: z.string().min(1).describe("The name of the resource to get role assignments for."),
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const byIdSchema = z.object({ roleId: roleIdSchema, apiVersion: apiVersionSchema }).strict();

const createByIdSchema = z
  .object({
    roleId: roleIdSchema,
    apiVersion: apiVersionSchema,
    body: createParametersSchema,
  })
  .strict();

const scopeListSchema = z
  .object({ scope: scopeSchema, filter: filterSchema, apiVersion: apiVersionSchema })
  .strict();

const assignmentSchema = z
  .object({ scope: scopeSchema, roleAssignmentName: roleAssignmentNameSchema, apiVersion: apiVersionSchema })
  .strict();

const createSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    apiVersion: apiVersionSchema,
    body: createParametersSchema,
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

function toCreateParameters(body: z.infer<typeof createParametersSchema>): RoleAssignmentCreateParameters {
  const properties: RoleAssignmentCreateParameters["properties"] = {
    roleDefinitionId: body.properties.roleDefinitionId,
    principalId: body.properties.principalId,
    ...(body.properties.principalType === undefined
      ? {}
      : { principalType: body.properties.principalType as PrincipalType }),
    ...(body.properties.canDelegate === undefined ? {} : { canDelegate: body.properties.canDelegate }),
  };
  return { properties };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RoleAssignmentsClient): readonly McpTool[] {
  return [
    {
      name: "role_assignments_list",
      description:
        "Gets all role assignments for the subscription from GET " + `${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "RoleAssignments_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource_group",
      description: "Gets role assignments for a resource group from GET " + `${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "RoleAssignments_ListForResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource",
      description: "Gets role assignments for a resource from GET " + `${RESOURCE_PATH}.`,
      method: "GET",
      path: RESOURCE_PATH,
      operationId: "RoleAssignments_ListForResource",
      inputSchema: resourceListSchema,
      handler: (input) =>
        run(resourceListSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listForResource({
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
      name: "role_assignments_delete_by_id",
      description: "Deletes a role assignment by its full resource ID via DELETE " + `${BY_ID_PATH}.`,
      method: "DELETE",
      path: BY_ID_PATH,
      operationId: "RoleAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.deleteById({ roleId: parsed.roleId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_get_by_id",
      description: "Gets a role assignment by its full resource ID via GET " + `${BY_ID_PATH}.`,
      method: "GET",
      path: BY_ID_PATH,
      operationId: "RoleAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.getById({ roleId: parsed.roleId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_create_by_id",
      description: "Creates a role assignment by its full resource ID via PUT " + `${BY_ID_PATH}.`,
      method: "PUT",
      path: BY_ID_PATH,
      operationId: "RoleAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.createById({
            roleId: parsed.roleId,
            apiVersion: parsed.apiVersion,
            body: toCreateParameters(parsed.body),
          })
        ),
    },
    {
      name: "role_assignments_list_for_scope",
      description: "Gets role assignments for a scope from GET " + `${SCOPE_PATH}.`,
      method: "GET",
      path: SCOPE_PATH,
      operationId: "RoleAssignments_ListForScope",
      inputSchema: scopeListSchema,
      handler: (input) =>
        run(scopeListSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listForScope({ scope: parsed.scope, filter: parsed.filter, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "role_assignments_delete",
      description: "Deletes a role assignment by scope and name via DELETE " + `${ASSIGNMENT_PATH}.`,
      method: "DELETE",
      path: ASSIGNMENT_PATH,
      operationId: "RoleAssignments_Delete",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.delete({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_get",
      description: "Gets the specified role assignment via GET " + `${ASSIGNMENT_PATH}.`,
      method: "GET",
      path: ASSIGNMENT_PATH,
      operationId: "RoleAssignments_Get",
      inputSchema: assignmentSchema,
      handler: (input) =>
        run(assignmentSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.get({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_create",
      description: "Creates a role assignment via PUT " + `${ASSIGNMENT_PATH}.`,
      method: "PUT",
      path: ASSIGNMENT_PATH,
      operationId: "RoleAssignments_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.create({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
            body: toCreateParameters(parsed.body),
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RoleAssignmentsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RoleAssignmentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RoleAssignmentsClient());

export type { ClientOptions };
