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
  "apisguru-apis-azure.com-authorization-authorization-racalls-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments";
const BY_ID_PATH = "/{roleAssignmentId}";
const SCOPE_PATH = "/{scope}/providers/Microsoft.Authorization/roleAssignments";
const SCOPED_PATH = "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01-preview");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The filter to apply on the operation. Use $filter=atScope() to return all role assignments at or above the scope. Use $filter=principalId eq {id} to return all role assignments at, above or below the scope for the specified principal."
  );

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const resourceProviderNamespaceSchema = z
  .string()
  .min(1)
  .describe("The namespace of the resource provider");

const parentResourcePathSchema = z
  .string()
  .min(1)
  .describe("The parent resource identity");

const resourceTypeSchema = z.string().min(1).describe("The resource type of the resource");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource to get role assignments for");

const roleAssignmentIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the role assignment");

const scopeSchema = z.string().min(1).describe("The scope of the role assignment");

const roleAssignmentNameSchema = z
  .string()
  .min(1)
  .describe("The name of the role assignment");

const roleAssignmentPropertiesSchema = z
  .object({
    canDelegate: z.boolean().optional().describe("The delegation flag used for creating a role assignment"),
    principalId: z
      .string()
      .optional()
      .describe(
        "The principal ID assigned to the role. This maps to the ID inside the Active Directory. It can point to a user, service principal, or security group."
      ),
    roleDefinitionId: z
      .string()
      .optional()
      .describe("The role definition ID used in the role assignment"),
  })
  .strict();

const createParametersSchema = z
  .object({
    properties: roleAssignmentPropertiesSchema.optional(),
  })
  .strict()
  .describe("Role assignment create parameters");

const listQueryShape = {
  filter: filterSchema,
  apiVersion: apiVersionSchema,
};

const listSubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ...listQueryShape })
  .strict();

const listResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...listQueryShape,
  })
  .strict();

const listResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    parentResourcePath: parentResourcePathSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
    ...listQueryShape,
  })
  .strict();

const byIdSchema = z
  .object({ roleAssignmentId: roleAssignmentIdSchema, apiVersion: apiVersionSchema })
  .strict();

const createByIdSchema = z
  .object({
    roleAssignmentId: roleAssignmentIdSchema,
    apiVersion: apiVersionSchema,
    body: createParametersSchema,
  })
  .strict();

const listScopeSchema = z
  .object({ scope: scopeSchema, ...listQueryShape })
  .strict();

const scopedSchema = z
  .object({
    scope: scopeSchema,
    roleAssignmentName: roleAssignmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createScopedSchema = z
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "role_assignments_list",
      description: `Gets all role assignments for the subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "RoleAssignments_List",
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.roleAssignmentsList({
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource_group",
      description: `Gets role assignments for a resource group from GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "RoleAssignments_ListForResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.roleAssignmentsListForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_list_for_resource",
      description: `Gets role assignments for a resource from GET ${RESOURCE_PATH}.`,
      method: "GET",
      path: RESOURCE_PATH,
      operationId: "RoleAssignments_ListForResource",
      inputSchema: listResourceSchema,
      handler: (input) =>
        run(listResourceSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.roleAssignmentsListForResource({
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
      description: `Deletes a role assignment from DELETE ${BY_ID_PATH}.`,
      method: "DELETE",
      path: BY_ID_PATH,
      operationId: "RoleAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.roleAssignmentsDeleteById({
            roleAssignmentId: parsed.roleAssignmentId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_get_by_id",
      description: `Gets a role assignment by ID from GET ${BY_ID_PATH}.`,
      method: "GET",
      path: BY_ID_PATH,
      operationId: "RoleAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.roleAssignmentsGetById({
            roleAssignmentId: parsed.roleAssignmentId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_create_by_id",
      description: `Creates a role assignment by ID from PUT ${BY_ID_PATH}.`,
      method: "PUT",
      path: BY_ID_PATH,
      operationId: "RoleAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.roleAssignmentsCreateById({
            roleAssignmentId: parsed.roleAssignmentId,
            apiVersion: parsed.apiVersion,
            body: parsed.body as RoleAssignmentCreateParameters,
          })
        ),
    },
    {
      name: "role_assignments_list_for_scope",
      description: `Gets role assignments for a scope from GET ${SCOPE_PATH}.`,
      method: "GET",
      path: SCOPE_PATH,
      operationId: "RoleAssignments_ListForScope",
      inputSchema: listScopeSchema,
      handler: (input) =>
        run(listScopeSchema, input, async (parsed): Promise<RoleAssignmentListResult> =>
          client.roleAssignmentsListForScope({
            scope: parsed.scope,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_delete",
      description: `Deletes a role assignment from DELETE ${SCOPED_PATH}.`,
      method: "DELETE",
      path: SCOPED_PATH,
      operationId: "RoleAssignments_Delete",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<RoleAssignment | undefined> =>
          client.roleAssignmentsDelete({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_get",
      description: `Get the specified role assignment from GET ${SCOPED_PATH}.`,
      method: "GET",
      path: SCOPED_PATH,
      operationId: "RoleAssignments_Get",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.roleAssignmentsGet({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "role_assignments_create",
      description: `Creates a role assignment from PUT ${SCOPED_PATH}.`,
      method: "PUT",
      path: SCOPED_PATH,
      operationId: "RoleAssignments_Create",
      inputSchema: createScopedSchema,
      handler: (input) =>
        run(createScopedSchema, input, async (parsed): Promise<RoleAssignment> =>
          client.roleAssignmentsCreate({
            scope: parsed.scope,
            roleAssignmentName: parsed.roleAssignmentName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as RoleAssignmentCreateParameters,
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
