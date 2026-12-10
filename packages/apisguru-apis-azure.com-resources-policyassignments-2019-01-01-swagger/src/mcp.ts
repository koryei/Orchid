import { z } from "zod";
import {
  ApiError,
  PolicyAssignmentsClient,
  type ClientOptions,
  type PolicyAssignment,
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

/** Semantic MCP server exposing every operation of the Policy Assignments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group containing the policy assignments.");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter: 'atScope()' or \"policyDefinitionId eq '{value}'\".");

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned", "None"]).optional().describe("The identity type."),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the policy sku. Possible values are A0 and A1."),
    tier: z.string().optional().describe("The policy sku tier. Possible values are Free and Standard."),
  })
  .strict();

const assignmentBodySchema = z
  .object({
    identity: identitySchema.optional().describe("Managed identity of the assignment."),
    location: z.string().optional().describe("Location, required only with a managed identity."),
    properties: z
      .object({
        description: z.string().optional(),
        displayName: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
        notScopes: z.array(z.string()).optional(),
        parameters: z.record(z.unknown()).optional(),
        policyDefinitionId: z.string().optional(),
        scope: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("The policy assignment properties."),
    sku: skuSchema.optional(),
  })
  .strict()
  .describe("The policy assignment payload.");

const listSchema = z.object({ subscriptionId: subscriptionIdSchema, filter: filterSchema }).strict();

const listResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
  })
  .strict();

const listResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z
      .string()
      .min(1)
      .describe("The namespace of the resource provider, e.g. Microsoft.Compute."),
    parentResourcePath: z.string().describe("The parent resource path, empty string when none."),
    resourceType: z.string().min(1).describe("The resource type name, e.g. sites."),
    resourceName: z.string().min(1).describe("The name of the resource."),
    filter: filterSchema,
  })
  .strict();

const byIdSchema = z
  .object({
    policyAssignmentId: z
      .string()
      .min(1)
      .describe(
        "The ID of the policy assignment: '{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}'."
      ),
  })
  .strict();

const byScopeSchema = z
  .object({
    scope: z
      .string()
      .min(1)
      .describe("The scope of the policy assignment, e.g. subscriptions/{subscriptionId}."),
    policyAssignmentName: z.string().min(1).describe("The name of the policy assignment."),
  })
  .strict();

const createByIdSchema = z
  .object({ policyAssignmentId: byIdSchema.shape.policyAssignmentId, body: assignmentBodySchema })
  .strict();

const createSchema = z
  .object({
    scope: byScopeSchema.shape.scope,
    policyAssignmentName: byScopeSchema.shape.policyAssignmentName,
    body: assignmentBodySchema,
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
export function createMcpTools(client: PolicyAssignmentsClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list",
      description:
        "Retrieves all policy assignments that apply to a subscription, optionally filtered by $filter.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.listPolicyAssignments(parsed)),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description: "Retrieves all policy assignments that apply to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed) =>
          client.listPolicyAssignmentsForResourceGroup(parsed)
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description: "Retrieves all policy assignments that apply to a specific resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: listResourceSchema,
      handler: (input) =>
        run(listResourceSchema, input, async (parsed) =>
          client.listPolicyAssignmentsForResource(parsed)
        ),
    },
    {
      name: "policy_assignments_delete_by_id",
      description: "Deletes the policy assignment with the given full resource ID.",
      method: "DELETE",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed) => client.deletePolicyAssignmentById(parsed)),
    },
    {
      name: "policy_assignments_get_by_id",
      description: "Retrieves the policy assignment with the given full resource ID.",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) => run(byIdSchema, input, async (parsed) => client.getPolicyAssignmentById(parsed)),
    },
    {
      name: "policy_assignments_create_by_id",
      description: "Creates or updates the policy assignment with the given full resource ID.",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (parsed) =>
          client.createPolicyAssignmentById({
            policyAssignmentId: parsed.policyAssignmentId,
            body: parsed.body as PolicyAssignment,
          })
        ),
    },
    {
      name: "policy_assignments_delete",
      description: "Deletes a policy assignment given its scope and name.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Delete",
      inputSchema: byScopeSchema,
      handler: (input) => run(byScopeSchema, input, async (parsed) => client.deletePolicyAssignment(parsed)),
    },
    {
      name: "policy_assignments_get",
      description: "Retrieves a single policy assignment given its scope and name.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: byScopeSchema,
      handler: (input) => run(byScopeSchema, input, async (parsed) => client.getPolicyAssignment(parsed)),
    },
    {
      name: "policy_assignments_create",
      description: "Creates or updates a policy assignment with the given scope and name.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createPolicyAssignment({
            scope: parsed.scope,
            policyAssignmentName: parsed.policyAssignmentName,
            body: parsed.body as PolicyAssignment,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyAssignmentsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyAssignmentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyAssignmentsClient());

export type { ClientOptions };
