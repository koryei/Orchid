import { z } from "zod";
import {
  ApiError,
  PolicyClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2018-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains policy assignments.");
const filterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the operation ('atScope()' or 'policyDefinitionId eq {value}').");
const policyAssignmentIdSchema = z
  .string()
  .min(1)
  .describe(
    "The ID of the policy assignment, format '{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}'."
  );
const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the policy assignment (management group, subscription, resource group or resource)."
  );
const policyAssignmentNameSchema = z.string().min(1).describe("The name of the policy assignment.");

const identitySchema = z
  .object({
    principalId: z.string().optional().describe("The principal ID of the resource identity."),
    tenantId: z.string().optional().describe("The tenant ID of the resource identity."),
    type: z
      .enum(["SystemAssigned", "None"])
      .optional()
      .describe("The identity type."),
  })
  .strict();

const policyAssignmentPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Message returned in case of policy violation."),
    displayName: z.string().optional().describe("The display name of the policy assignment."),
    metadata: z.record(z.unknown()).optional().describe("The policy assignment metadata."),
    notScopes: z.array(z.string()).optional().describe("The policy's excluded scopes."),
    parameters: z.record(z.unknown()).optional().describe("Parameters used in the policy rule."),
    policyDefinitionId: z
      .string()
      .optional()
      .describe("The ID of the policy definition or policy set definition being assigned."),
    scope: z.string().optional().describe("The scope for the policy assignment."),
  })
  .strict();

const policySkuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the policy sku. Possible values are A0 and A1."),
    tier: z.string().optional().describe("The policy sku tier. Possible values are Free and Standard."),
  })
  .strict();

const policyAssignmentSchema: z.ZodType<PolicyAssignment> = z
  .object({
    id: z.string().optional().describe("The ID of the policy assignment."),
    identity: identitySchema.optional(),
    location: z
      .string()
      .optional()
      .describe("The location of the policy assignment. Only required when utilizing managed identity."),
    name: z.string().optional().describe("The name of the policy assignment."),
    properties: policyAssignmentPropertiesSchema.optional(),
    sku: policySkuSchema.optional(),
    type: z.string().optional().describe("The type of the policy assignment."),
  })
  .strict() as z.ZodType<PolicyAssignment>;

const listForSubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema })
  .strict();

const listForResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
  })
  .strict();

const listForResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z
      .string()
      .min(1)
      .describe("The namespace of the resource provider, e.g. Microsoft.Compute."),
    parentResourcePath: z
      .string()
      .describe("The parent resource path. Use an empty string if there is none."),
    resourceType: z.string().min(1).describe("The resource type name, e.g. 'sites'."),
    resourceName: z.string().min(1).describe("The name of the resource."),
    filter: filterSchema,
  })
  .strict();

const byIdSchema = z.object({ policyAssignmentId: policyAssignmentIdSchema }).strict();

const byIdWithBodySchema = z
  .object({
    policyAssignmentId: policyAssignmentIdSchema,
    body: policyAssignmentSchema.describe("Parameters for the policy assignment."),
  })
  .strict();

const byScopeSchema = z
  .object({ scope: scopeSchema, policyAssignmentName: policyAssignmentNameSchema })
  .strict();

const byScopeWithBodySchema = z
  .object({
    scope: scopeSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    body: policyAssignmentSchema.describe("Parameters for the policy assignment."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicyClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list",
      description: "Retrieves all policy assignments that apply to a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_List",
      inputSchema: listForSubscriptionSchema,
      handler: (input) =>
        run(
          listForSubscriptionSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listPolicyAssignments(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description: "Retrieves all policy assignments that apply to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: listForResourceGroupSchema,
      handler: (input) =>
        run(
          listForResourceGroupSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listPolicyAssignmentsForResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description: "Retrieves all policy assignments that apply to a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: listForResourceSchema,
      handler: (input) =>
        run(
          listForResourceSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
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
      description: "Deletes a policy assignment given its full ID.",
      method: "DELETE",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_DeleteById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(byIdSchema, input, async (parsed): Promise<PolicyAssignment | undefined> =>
          client.deletePolicyAssignmentById(parsed.policyAssignmentId)
        ),
    },
    {
      name: "policy_assignments_get_by_id",
      description: "Retrieves the policy assignment with the given ID.",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      inputSchema: byIdSchema,
      handler: (input) =>
        run(
          byIdSchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.getPolicyAssignmentById(parsed.policyAssignmentId)
        ),
    },
    {
      name: "policy_assignments_create_by_id",
      description: "Creates or updates a policy assignment with the given ID.",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      inputSchema: byIdWithBodySchema,
      handler: (input) =>
        run(
          byIdWithBodySchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.createPolicyAssignmentById(parsed.policyAssignmentId, parsed.body)
        ),
    },
    {
      name: "policy_assignments_delete",
      description: "Deletes a policy assignment, given its name and the scope it was created in.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Delete",
      inputSchema: byScopeSchema,
      handler: (input) =>
        run(byScopeSchema, input, async (parsed): Promise<PolicyAssignment | undefined> =>
          client.deletePolicyAssignment(parsed.scope, parsed.policyAssignmentName)
        ),
    },
    {
      name: "policy_assignments_get",
      description: "Retrieves a single policy assignment, given its name and scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: byScopeSchema,
      handler: (input) =>
        run(
          byScopeSchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.getPolicyAssignment(parsed.scope, parsed.policyAssignmentName)
        ),
    },
    {
      name: "policy_assignments_create",
      description: "Creates or updates a policy assignment with the given scope and name.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: byScopeWithBodySchema,
      handler: (input) =>
        run(
          byScopeWithBodySchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.createPolicyAssignment(parsed.scope, parsed.policyAssignmentName, parsed.body)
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyClient());
