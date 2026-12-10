import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments";
const LIST_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments";
const LIST_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments";
const BY_ID_PATH = "/{policyAssignmentId}";
const SCOPED_PATH = "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}";

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group that contains policy assignments.");
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter: 'atScope()' or \"policyDefinitionId eq '{value}'\".");
const policyAssignmentId = z
  .string()
  .min(1)
  .describe(
    "The policy assignment ID: '{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}'."
  );
const scope = z
  .string()
  .min(1)
  .describe("The scope of the policy assignment (management group, subscription, resource group or resource).");
const policyAssignmentName = z.string().min(1).describe("The name of the policy assignment.");

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned", "None"]).optional().describe("The identity type."),
  })
  .describe("Identity for the resource.");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The policy sku name (A0 or A1)."),
    tier: z.string().min(1).optional().describe("The policy sku tier (Free or Standard)."),
  })
  .describe("The policy sku.");

const propertiesSchema = z
  .object({
    description: z.string().optional(),
    displayName: z.string().optional(),
    enforcementMode: z.enum(["Default", "DoNotEnforce"]).optional(),
    metadata: z.record(z.unknown()).optional(),
    notScopes: z.array(z.string()).optional(),
    parameters: z.record(z.unknown()).optional(),
    policyDefinitionId: z.string().optional(),
    scope: z.string().optional(),
  })
  .describe("The policy assignment properties.");

const policyAssignmentSchema = z
  .object({
    identity: identitySchema.optional(),
    location: z.string().optional(),
    properties: propertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .describe("The policy assignment payload.");

const listSchema = z.object({ subscriptionId, filter }).strict();
const listForResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, filter }).strict();
const listForResourceSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    resourceProviderNamespace: z
      .string()
      .min(1)
      .describe("The namespace of the resource provider, e.g. Microsoft.Compute."),
    parentResourcePath: z.string().describe("The parent resource path; empty string when there is none."),
    resourceType: z.string().min(1).describe("The resource type name, e.g. 'sites'."),
    resourceName: z.string().min(1).describe("The name of the resource."),
    filter,
  })
  .strict();
const byIdSchema = z.object({ policyAssignmentId }).strict();
const createByIdSchema = z.object({ policyAssignmentId, body: policyAssignmentSchema }).strict();
const scopedSchema = z.object({ scope, policyAssignmentName }).strict();
const createScopedSchema = z.object({ scope, policyAssignmentName, body: policyAssignmentSchema }).strict();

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
      name: "policy_assignments_list",
      description:
        "Retrieves all policy assignments that apply to a subscription, optionally filtered by atScope() or policyDefinitionId.",
      method: "GET",
      path: LIST_PATH,
      operationId: "PolicyAssignments_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p): Promise<PolicyAssignmentListResult> =>
          client.listPolicyAssignments({ subscriptionId: p.subscriptionId, filter: p.filter })
        ),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description:
        "Retrieves all policy assignments that apply to a resource group, optionally filtered by atScope() or policyDefinitionId.",
      method: "GET",
      path: LIST_RG_PATH,
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: listForResourceGroupSchema,
      handler: (input) =>
        run(listForResourceGroupSchema, input, async (p): Promise<PolicyAssignmentListResult> =>
          client.listPolicyAssignmentsForResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            filter: p.filter,
          })
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description: "Retrieves all policy assignments that apply to a specific resource in a resource group.",
      method: "GET",
      path: LIST_RESOURCE_PATH,
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: listForResourceSchema,
      handler: (input) =>
        run(listForResourceSchema, input, async (p): Promise<PolicyAssignmentListResult> =>
          client.listPolicyAssignmentsForResource({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            resourceProviderNamespace: p.resourceProviderNamespace,
            parentResourcePath: p.parentResourcePath,
            resourceType: p.resourceType,
            resourceName: p.resourceName,
            filter: p.filter,
          })
        ),
    },
    {
      name: "policy_assignments_delete_by_id",
      description: "Deletes a policy assignment given its full ID.",
      method: "DELETE",
      path: BY_ID_PATH,
      operationId: "PolicyAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (p): Promise<PolicyAssignment | undefined> =>
          client.deletePolicyAssignmentById({ policyAssignmentId: p.policyAssignmentId })
        ),
    },
    {
      name: "policy_assignments_get_by_id",
      description: "Retrieves a policy assignment given its full ID.",
      method: "GET",
      path: BY_ID_PATH,
      operationId: "PolicyAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (p): Promise<PolicyAssignment> =>
          client.getPolicyAssignmentById({ policyAssignmentId: p.policyAssignmentId })
        ),
    },
    {
      name: "policy_assignments_create_by_id",
      description: "Creates or updates a policy assignment given its full ID.",
      method: "PUT",
      path: BY_ID_PATH,
      operationId: "PolicyAssignments_CreateById",
      inputSchema: createByIdSchema,
      handler: (input) =>
        run(createByIdSchema, input, async (p): Promise<PolicyAssignment> =>
          client.createPolicyAssignmentById({ policyAssignmentId: p.policyAssignmentId, body: p.body })
        ),
    },
    {
      name: "policy_assignments_delete",
      description: "Deletes a policy assignment given its scope and name.",
      method: "DELETE",
      path: SCOPED_PATH,
      operationId: "PolicyAssignments_Delete",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (p): Promise<PolicyAssignment | undefined> =>
          client.deletePolicyAssignment({ scope: p.scope, policyAssignmentName: p.policyAssignmentName })
        ),
    },
    {
      name: "policy_assignments_get",
      description: "Retrieves a policy assignment given its scope and name.",
      method: "GET",
      path: SCOPED_PATH,
      operationId: "PolicyAssignments_Get",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (p): Promise<PolicyAssignment> =>
          client.getPolicyAssignment({ scope: p.scope, policyAssignmentName: p.policyAssignmentName })
        ),
    },
    {
      name: "policy_assignments_create",
      description: "Creates or updates a policy assignment with the given scope and name.",
      method: "PUT",
      path: SCOPED_PATH,
      operationId: "PolicyAssignments_Create",
      inputSchema: createScopedSchema,
      handler: (input) =>
        run(createScopedSchema, input, async (p): Promise<PolicyAssignment> =>
          client.createPolicyAssignment({ scope: p.scope, policyAssignmentName: p.policyAssignmentName, body: p.body })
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
