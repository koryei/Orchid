import { z } from "zod";
import {
  ApiError,
  PolicyClient,
  type ClientOptions,
  type PolicyAssignment,
  type PolicyAssignmentListResult,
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

/** Semantic MCP server exposing every operation of the Azure Policy Assignments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2016-12-01-swagger";
const SERVER_VERSION = "2016-12-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const filter = z.string().optional().describe("OData filter applied to the policy assignment listing");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group names allow letters, digits, '-', '_', '.', '(' and ')'")
  .describe("The name of the resource group that contains policy assignments");
const policyAssignmentName = z.string().min(1).describe("The name of the policy assignment");
const policyAssignmentId = z
  .string()
  .min(1)
  .describe("The ID of the policy assignment, e.g. /{scope}/providers/Microsoft.Authorization/policyAssignments/{name}");
const scope = z
  .string()
  .min(1)
  .describe("The scope of the policy assignment: a subscription, resource group or resource ARM path");
const resourceProviderNamespace = z.string().min(1).describe("The namespace of the resource provider");
const parentResourcePath = z.string().describe("The parent resource path (may be empty)");
const resourceType = z.string().min(1).describe("The resource type, e.g. virtualMachines");
const resourceName = z.string().min(1).describe("The name of the resource with policy assignments");

const assignmentProperties = z
  .object({
    description: z.string().optional(),
    displayName: z.string().optional(),
    parameters: z.record(z.unknown()).optional(),
    policyDefinitionId: z.string().optional(),
    scope: z.string().optional(),
  })
  .strict();

const policyAssignment = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: assignmentProperties.optional(),
  })
  .strict();

const listSchema = z.object({ subscriptionId, filter }).strict();
const listForResourceGroupSchema = z.object({ subscriptionId, filter, resourceGroupName }).strict();
const listForResourceSchema = z
  .object({
    subscriptionId,
    filter,
    resourceGroupName,
    resourceProviderNamespace,
    parentResourcePath,
    resourceType,
    resourceName,
  })
  .strict();
const byIdSchema = z.object({ policyAssignmentId }).strict();
const createByIdSchema = z.object({ policyAssignmentId, body: policyAssignment }).strict();
const assignmentKeySchema = z.object({ scope, policyAssignmentName }).strict();
const createSchema = z.object({ scope, policyAssignmentName, body: policyAssignment }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
export function createMcpTools(client: PolicyClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list",
      description:
        "Gets all the policy assignments for a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.list({ subscriptionId: parsed.subscriptionId, filter: parsed.filter })
        ),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description:
        "Gets the policy assignments of a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: listForResourceGroupSchema,
      handler: (input) =>
        run(
          listForResourceGroupSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listForResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description:
        "Gets the policy assignments for a single resource from GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: listForResourceSchema,
      handler: (input) =>
        run(
          listForResourceSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listForResource({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderNamespace: parsed.resourceProviderNamespace,
              parentResourcePath: parsed.parentResourcePath,
              resourceType: parsed.resourceType,
              resourceName: parsed.resourceName,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "policy_assignments_delete_by_id",
      description: "Deletes a policy assignment by its full ARM id from DELETE /{policyAssignmentId}.",
      method: "DELETE",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<PolicyAssignment> => client.deleteById(parsed.policyAssignmentId)),
    },
    {
      name: "policy_assignments_get_by_id",
      description: "Gets a policy assignment by its full ARM id from GET /{policyAssignmentId}.",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<PolicyAssignment> => client.getById(parsed.policyAssignmentId)),
    },
    {
      name: "policy_assignments_create_by_id",
      description: "Creates a policy assignment by its full ARM id with PUT /{policyAssignmentId}.",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (parsed): Promise<PolicyAssignment> =>
          client.createById(parsed.policyAssignmentId, parsed.body)
        ),
    },
    {
      name: "policy_assignments_delete",
      description:
        "Deletes a policy assignment at a scope from DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Delete",
      inputSchema: assignmentKeySchema,
      handler: (input) =>
        run(assignmentKeySchema, input, async (parsed): Promise<PolicyAssignment | undefined> => {
          const result = await client.delete(parsed.scope, parsed.policyAssignmentName);
          return result;
        }),
    },
    {
      name: "policy_assignments_get",
      description:
        "Gets a policy assignment from GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: assignmentKeySchema,
      handler: (input) =>
        run(assignmentKeySchema, input, async (parsed): Promise<PolicyAssignment> =>
          client.get(parsed.scope, parsed.policyAssignmentName)
        ),
    },
    {
      name: "policy_assignments_create",
      description:
        "Creates a policy assignment at a scope with PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}. Assignments are inherited by child resources.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PolicyAssignment> =>
          client.create(parsed.scope, parsed.policyAssignmentName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyClient());

export type { ClientOptions };
