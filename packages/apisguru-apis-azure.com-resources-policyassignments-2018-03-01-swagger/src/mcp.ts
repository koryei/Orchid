import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PolicyAssignment } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter: 'atScope()' or \"policyDefinitionId eq '{value}'\"");

const subscriptionSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group that contains policy assignments");

const listSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    filter: filterSchema,
  })
  .strict();

const listForResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    filter: filterSchema,
  })
  .strict();

const listForResourceSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    resourceProviderNamespace: z
      .string()
      .min(1)
      .describe("The namespace of the resource provider, e.g. Microsoft.Compute"),
    parentResourcePath: z
      .string()
      .describe("The parent resource path; use an empty string when there is none"),
    resourceType: z
      .string()
      .min(1)
      .describe("The resource type name, e.g. sites or domainNames"),
    resourceName: z.string().min(1).describe("The name of the resource"),
    filter: filterSchema,
  })
  .strict();

const policySkuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the policy sku: A0 or A1"),
    tier: z.string().min(1).optional().describe("The policy sku tier: Free or Standard"),
  })
  .strict();

const policyAssignmentPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Message returned in case of policy violation"),
    displayName: z.string().optional().describe("The display name of the policy assignment"),
    metadata: z.record(z.unknown()).optional().describe("The policy assignment metadata"),
    notScopes: z.array(z.string()).optional().describe("The policy's excluded scopes"),
    parameters: z.record(z.unknown()).optional().describe("Required if a parameter is used in the policy rule"),
    policyDefinitionId: z
      .string()
      .optional()
      .describe("The ID of the policy definition or policy set definition being assigned"),
    scope: z.string().optional().describe("The scope for the policy assignment"),
  })
  .strict();

const policyAssignmentSchema = z
  .object({
    id: z.string().optional().describe("The ID of the policy assignment"),
    name: z.string().optional().describe("The name of the policy assignment"),
    type: z.string().optional().describe("The type of the policy assignment"),
    properties: policyAssignmentPropertiesSchema.optional(),
    sku: policySkuSchema.optional().describe("The policy sku; optional and obsolete"),
  })
  .strict();

const byIdSchema = z
  .object({
    policyAssignmentId: z
      .string()
      .min(1)
      .describe(
        "The ID of the policy assignment: '{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}'"
      ),
  })
  .strict();

const createByIdSchema = z
  .object({
    policyAssignmentId: z
      .string()
      .min(1)
      .describe(
        "The ID of the policy assignment: '{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}'"
      ),
    body: policyAssignmentSchema.describe("Parameters for the policy assignment"),
  })
  .strict();

const byScopeSchema = z
  .object({
    scope: z
      .string()
      .min(1)
      .describe(
        "The scope of the policy assignment, e.g. 'subscriptions/{subscriptionId}' or 'subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}'"
      ),
    policyAssignmentName: z.string().min(1).describe("The name of the policy assignment"),
  })
  .strict();

const createByScopeSchema = z
  .object({
    scope: z
      .string()
      .min(1)
      .describe(
        "The scope of the policy assignment, e.g. 'subscriptions/{subscriptionId}' or 'subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}'"
      ),
    policyAssignmentName: z.string().min(1).describe("The name of the policy assignment"),
    body: policyAssignmentSchema.describe("Parameters for the policy assignment"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list",
      description:
        "Retrieves all policy assignments that apply to a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listPolicyAssignments({ subscriptionId: parsed.subscriptionId, filter: parsed.filter })
        ),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description:
        "Retrieves all policy assignments that apply to a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: listForResourceGroupSchema,
      handler: (input) =>
        run(listForResourceGroupSchema, input, (parsed) =>
          client.listPolicyAssignmentsForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description:
        "Retrieves all policy assignments that apply to a resource inside a resource group (GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: listForResourceSchema,
      handler: (input) =>
        run(listForResourceSchema, input, (parsed) =>
          client.listPolicyAssignmentsForResource({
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
      description:
        "Deletes a policy assignment by its full ID (DELETE /{policyAssignmentId}).",
      method: "DELETE",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, (parsed) =>
          client.deletePolicyAssignmentById({ policyAssignmentId: parsed.policyAssignmentId })
        ),
    },
    {
      name: "policy_assignments_get_by_id",
      description:
        "Retrieves a policy assignment by its full ID (GET /{policyAssignmentId}).",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, (parsed) =>
          client.getPolicyAssignmentById({ policyAssignmentId: parsed.policyAssignmentId })
        ),
    },
    {
      name: "policy_assignments_create_by_id",
      description:
        "Creates or updates a policy assignment by its full ID (PUT /{policyAssignmentId}).",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, (parsed) =>
          client.createPolicyAssignmentById({
            policyAssignmentId: parsed.policyAssignmentId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "policy_assignments_delete",
      description:
        "Deletes a policy assignment given its scope and name (DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}).",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Delete",
      inputSchema: byScopeSchema,
      handler: (input) =>
        run(byScopeSchema, input, (parsed) =>
          client.deletePolicyAssignment({
            scope: parsed.scope,
            policyAssignmentName: parsed.policyAssignmentName,
          })
        ),
    },
    {
      name: "policy_assignments_get",
      description:
        "Retrieves a single policy assignment given its scope and name (GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: byScopeSchema,
      handler: (input) =>
        run(byScopeSchema, input, (parsed) =>
          client.getPolicyAssignment({
            scope: parsed.scope,
            policyAssignmentName: parsed.policyAssignmentName,
          })
        ),
    },
    {
      name: "policy_assignments_create",
      description:
        "Creates or updates a policy assignment with the given scope and name (PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}).",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: createByScopeSchema,
      handler: (input) =>
        run(createByScopeSchema, input, (parsed) =>
          client.createPolicyAssignment({
            scope: parsed.scope,
            policyAssignmentName: parsed.policyAssignmentName,
            body: parsed.body,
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

export type { ClientOptions, PolicyAssignment };
