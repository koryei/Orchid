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

/** Semantic MCP server exposing every operation of the Role Assignments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2015-07-01-swagge";
const SERVER_VERSION = "0.0.1";

const LIST_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments";
const LIST_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments";
const LIST_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/" +
  "{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments";
const ROLE_ASSIGNMENT_ID_PATH = "/{roleAssignmentId}";
const LIST_SCOPE_PATH = "/{scope}/providers/Microsoft.Authorization/roleAssignments";
const ROLE_ASSIGNMENT_NAME_PATH =
  "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2015-07-01");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "OData filter. Use $filter=atScope() for assignments at or above the scope, or $filter=principalId eq {id} for a principal"
  );

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the role assignment, e.g. /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}"
  );

const roleAssignmentNameSchema = z
  .string()
  .min(1)
  .describe("The name of the role assignment (any valid GUID)");

const roleAssignmentIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the role assignment: /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}"
  );

const roleAssignmentCreateBodySchema = z
  .object({
    properties: z
      .object({
        roleDefinitionId: z.string().min(1).describe("The role definition ID used in the role assignment"),
        principalId: z
          .string()
          .min(1)
          .describe("The principal ID assigned to the role (user, service principal or security group)"),
      })
      .strict(),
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

const byIdSchema = z
  .object({
    roleAssignmentId: roleAssignmentIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createByIdSchema = z
  .object({
    roleAssignmentId: roleAssignmentIdSchema,
    body: roleAssignmentCreateBodySchema,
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

const byNameSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createByNameSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    body: roleAssignmentCreateBodySchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function toCreateParameters(parsed: z.infer<typeof roleAssignmentCreateBodySchema>): RoleAssignmentCreateParameters {
  return {
    properties: {
      roleDefinitionId: parsed.properties.roleDefinitionId,
      principalId: parsed.properties.principalId,
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "role_assignments_list",
      description: `Gets all role assignments for the subscription from GET ${LIST_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: LIST_SUBSCRIPTION_PATH,
      operationId: "RoleAssignments_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource_group",
      description: `Gets role assignments for a resource group from GET ${LIST_RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: LIST_RESOURCE_GROUP_PATH,
      operationId: "RoleAssignments_ListForResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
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
      description: `Gets role assignments for a resource from GET ${LIST_RESOURCE_PATH}.`,
      method: "GET",
      path: LIST_RESOURCE_PATH,
      operationId: "RoleAssignments_ListForResource",
      inputSchema: listResourceSchema,
      handler: (input) =>
        run(listResourceSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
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
      name: "role_assignments_get_by_id",
      description: `Gets a role assignment by its fully qualified ID from GET ${ROLE_ASSIGNMENT_ID_PATH}.`,
      method: "GET",
      path: ROLE_ASSIGNMENT_ID_PATH,
      operationId: "RoleAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.getById({
            roleAssignmentId: parsed.roleAssignmentId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_create_by_id",
      description: `Creates a role assignment by its fully qualified ID from PUT ${ROLE_ASSIGNMENT_ID_PATH}.`,
      method: "PUT",
      path: ROLE_ASSIGNMENT_ID_PATH,
      operationId: "RoleAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.createById({
            roleAssignmentId: parsed.roleAssignmentId,
            body: toCreateParameters(parsed.body),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_delete_by_id",
      description: `Deletes a role assignment by its fully qualified ID from DELETE ${ROLE_ASSIGNMENT_ID_PATH}.`,
      method: "DELETE",
      path: ROLE_ASSIGNMENT_ID_PATH,
      operationId: "RoleAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.deleteById({
            roleAssignmentId: parsed.roleAssignmentId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_scope",
      description: `Gets role assignments for a scope from GET ${LIST_SCOPE_PATH}.`,
      method: "GET",
      path: LIST_SCOPE_PATH,
      operationId: "RoleAssignments_ListForScope",
      inputSchema: listScopeSchema,
      handler: (input) =>
        run(listScopeSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.listForScope({
            scope: parsed.scope,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_get",
      description: `Gets the specified role assignment from GET ${ROLE_ASSIGNMENT_NAME_PATH}.`,
      method: "GET",
      path: ROLE_ASSIGNMENT_NAME_PATH,
      operationId: "RoleAssignments_Get",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.get({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_create",
      description: `Creates a role assignment from PUT ${ROLE_ASSIGNMENT_NAME_PATH}.`,
      method: "PUT",
      path: ROLE_ASSIGNMENT_NAME_PATH,
      operationId: "RoleAssignments_Create",
      inputSchema: createByNameSchema,
      handler: (input) =>
        run(createByNameSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.create({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            body: toCreateParameters(parsed.body),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_delete",
      description: `Deletes a role assignment from DELETE ${ROLE_ASSIGNMENT_NAME_PATH}.`,
      method: "DELETE",
      path: ROLE_ASSIGNMENT_NAME_PATH,
      operationId: "RoleAssignments_Delete",
      inputSchema: byNameSchema,
      handler: (input) =>
        run(byNameSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.remove({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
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
