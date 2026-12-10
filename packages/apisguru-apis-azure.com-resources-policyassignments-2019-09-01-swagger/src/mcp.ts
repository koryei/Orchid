import { z } from "zod";
import {
  ApiError,
  PolicyAssignmentsClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2019-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const managementGroupIdSchema = z.string().min(1).describe("The ID of the management group.");
const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group that contains policy assignments.");
const filterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the operation: atScope() or policyDefinitionId eq '{value}'.");
const requiredFilterSchema = z
  .string()
  .min(1)
  .describe("The filter to apply on the operation: atScope() or policyDefinitionId eq '{value}'.");
const resourceProviderNamespaceSchema = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePathSchema = z
  .string()
  .describe("The parent resource path. Use an empty string if there is none.");
const resourceTypeSchema = z.string().min(1).describe("The resource type name.");
const resourceNameSchema = z.string().min(1).describe("The name of the resource.");
const policyAssignmentIdSchema = z
  .string()
  .min(1)
  .describe(
    "The ID of the policy assignment, formatted as '{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}'."
  );
const scopeSchema = z
  .string()
  .min(1)
  .describe("The scope of the policy assignment, such as /subscriptions/{subscriptionId}.");
const policyAssignmentNameSchema = z.string().min(1).describe("The name of the policy assignment.");

const parameterValuesValueSchema = z
  .object({ value: z.unknown().optional().describe("The value of the parameter.") })
  .strict();

const parameterValuesSchema = z
  .record(parameterValuesValueSchema)
  .describe("The parameter values for the policy rule, keyed by parameter name.");

const identitySchema = z
  .object({
    principalId: z.string().optional().describe("The principal ID of the resource identity."),
    tenantId: z.string().optional().describe("The tenant ID of the resource identity."),
    type: z
      .enum(["SystemAssigned", "None"])
      .optional()
      .describe("The identity type, the only required field when adding a system assigned identity."),
  })
  .strict();

const policySkuSchema = z
  .object({
    name: z.string().describe("The name of the policy sku. Possible values are A0 and A1."),
    tier: z.string().optional().describe("The policy sku tier. Possible values are Free and Standard."),
  })
  .strict();

const policyAssignmentPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Message returned in case of a policy violation."),
    displayName: z.string().optional().describe("The display name of the policy assignment."),
    enforcementMode: z
      .enum(["Default", "DoNotEnforce"])
      .optional()
      .describe("The policy assignment enforcement mode."),
    metadata: z.record(z.unknown()).optional().describe("The policy assignment metadata."),
    notScopes: z.array(z.string()).optional().describe("The policy's excluded scopes."),
    parameters: parameterValuesSchema.optional(),
    policyDefinitionId: z
      .string()
      .optional()
      .describe("The ID of the policy definition or policy set definition being assigned."),
    scope: z.string().optional().describe("The scope for the policy assignment."),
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
    properties: policyAssignmentPropertiesSchema.optional().describe("The policy assignment properties."),
    sku: policySkuSchema.optional(),
    type: z.string().optional().describe("The type of the policy assignment."),
  })
  .strict();

const managementGroupListSchema = z
  .object({ managementGroupId: managementGroupIdSchema, filter: requiredFilterSchema })
  .strict();

const subscriptionListSchema = z.object({ subscriptionId: subscriptionIdSchema, filter: filterSchema }).strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
  })
  .strict();

const resourceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    parentResourcePath: parentResourcePathSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const resourceListSchema = resourceScopeSchema.extend({ filter: filterSchema }).strict();

const policyAssignmentIdSchemaObject = z.object({ policyAssignmentId: policyAssignmentIdSchema }).strict();

const policyAssignmentIdWithBodySchema = z
  .object({
    policyAssignmentId: policyAssignmentIdSchema,
    body: policyAssignmentSchema.describe("Parameters for policy assignment."),
  })
  .strict();

const policyAssignmentKeySchema = z
  .object({ scope: scopeSchema, policyAssignmentName: policyAssignmentNameSchema })
  .strict();

const policyAssignmentCreateSchema = z
  .object({
    scope: scopeSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    body: policyAssignmentSchema.describe("Parameters for the policy assignment."),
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
export function createMcpTools(client: PolicyAssignmentsClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list_for_management_group",
      description: "Retrieves all policy assignments that apply to a management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForManagementGroup",
      inputSchema: managementGroupListSchema,
      handler: (input) =>
        run(
          managementGroupListSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listForManagementGroup(parsed.managementGroupId, { filter: parsed.filter })
        ),
    },
    {
      name: "policy_assignments_list",
      description: "Retrieves all policy assignments that apply to a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.list(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description: "Retrieves all policy assignments that apply to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description: "Retrieves all policy assignments that apply to a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: resourceListSchema,
      handler: (input) =>
        run(
          resourceListSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listForResource(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceProviderNamespace,
              parsed.parentResourcePath,
              parsed.resourceType,
              parsed.resourceName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "policy_assignments_delete_by_id",
      description: "Deletes a policy assignment by its fully qualified ID.",
      method: "DELETE",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_DeleteById",
      inputSchema: policyAssignmentIdSchemaObject,
      handler: (input) =>
        run(policyAssignmentIdSchemaObject, input, async (parsed): Promise<null> => {
          await client.deleteById(parsed.policyAssignmentId);
          return null;
        }),
    },
    {
      name: "policy_assignments_get_by_id",
      description: "Retrieves the policy assignment with the given ID.",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      inputSchema: policyAssignmentIdSchemaObject,
      handler: (input) =>
        run(
          policyAssignmentIdSchemaObject,
          input,
          async (parsed): Promise<PolicyAssignment> => client.getById(parsed.policyAssignmentId)
        ),
    },
    {
      name: "policy_assignments_create_by_id",
      description: "Creates or updates a policy assignment with the given ID.",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      inputSchema: policyAssignmentIdWithBodySchema,
      handler: (input) =>
        run(
          policyAssignmentIdWithBodySchema,
          input,
          async (parsed): Promise<PolicyAssignment> => client.createById(parsed.policyAssignmentId, parsed.body)
        ),
    },
    {
      name: "policy_assignments_delete",
      description: "Deletes a policy assignment given its name and scope.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Delete",
      inputSchema: policyAssignmentKeySchema,
      handler: (input) =>
        run(policyAssignmentKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.scope, parsed.policyAssignmentName);
          return null;
        }),
    },
    {
      name: "policy_assignments_get",
      description: "Retrieves a single policy assignment given its name and scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: policyAssignmentKeySchema,
      handler: (input) =>
        run(
          policyAssignmentKeySchema,
          input,
          async (parsed): Promise<PolicyAssignment> => client.get(parsed.scope, parsed.policyAssignmentName)
        ),
    },
    {
      name: "policy_assignments_create",
      description: "Creates or updates a policy assignment with the given scope and name.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: policyAssignmentCreateSchema,
      handler: (input) =>
        run(
          policyAssignmentCreateSchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.create(parsed.scope, parsed.policyAssignmentName, parsed.body)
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
