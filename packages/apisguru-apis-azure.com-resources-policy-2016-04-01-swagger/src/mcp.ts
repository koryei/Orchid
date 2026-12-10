import { z } from "zod";
import {
  ApiError,
  PolicyClient,
  type PolicyAssignment,
  type PolicyAssignmentListResult,
  type PolicyDefinition,
  type PolicyDefinitionListResult,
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

/** Semantic MCP server exposing every operation of the Azure Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policy-2016-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group (case insensitive).");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter applied to the operation, for example atScope() or $top=10.");
const scopeSchema = z
  .string()
  .min(1)
  .describe("The scope of the policy assignment, such as /subscriptions/{id} or a resource group path.");
const policyAssignmentIdParamSchema = z
  .string()
  .min(1)
  .describe("The fully qualified ID of the policy assignment, including scope, name and resource type.");
const policyAssignmentNameSchema = z.string().min(1).describe("The name of the policy assignment.");
const policyDefinitionNameSchema = z.string().min(1).describe("The name of the policy definition.");
const resourceProviderNamespaceSchema = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePathSchema = z.string().min(1).describe("The parent resource path.");
const resourceTypeSchema = z.string().min(1).describe("The resource type.");
const resourceNameSchema = z.string().min(1).describe("The name of the resource with policy assignments.");

const policyAssignmentPropertiesSchema = z
  .object({
    displayName: z.string().optional().describe("The display name of the policy assignment."),
    policyDefinitionId: z.string().optional().describe("The ID of the policy definition."),
    scope: z.string().optional().describe("The scope for the policy assignment."),
  })
  .strict();

const policyAssignmentSchema: z.ZodType<PolicyAssignment> = z
  .object({
    id: z.string().optional().describe("The ID of the policy assignment."),
    name: z.string().optional().describe("The name of the policy assignment."),
    properties: policyAssignmentPropertiesSchema.optional().describe("The policy assignment properties."),
    type: z.string().optional().describe("The type of the policy assignment."),
  })
  .strict();

const policyDefinitionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The policy definition description."),
    displayName: z.string().optional().describe("The display name of the policy definition."),
    policyRule: z.record(z.string(), z.unknown()).optional().describe("The policy rule."),
    policyType: z
      .enum(["NotSpecified", "BuiltIn", "Custom"])
      .optional()
      .describe("The type of policy definition."),
  })
  .strict();

const policyDefinitionSchema: z.ZodType<PolicyDefinition> = z
  .object({
    id: z.string().optional().describe("The ID of the policy definition."),
    name: z.string().optional().describe("The name of the policy definition."),
    properties: policyDefinitionPropertiesSchema.optional().describe("The policy definition properties."),
  })
  .strict();

const listBySubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema })
  .strict();

const policyDefinitionKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, policyDefinitionName: policyDefinitionNameSchema })
  .strict();

const policyDefinitionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionSchema.describe("The policy definition properties."),
  })
  .strict();

const listForResourceGroupSchema = z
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

const listForResourceSchema = resourceScopeSchema.extend({ filter: filterSchema }).strict();

const policyAssignmentIdSchema = z.object({ policyAssignmentId: policyAssignmentIdParamSchema }).strict();

const policyAssignmentIdWithBodySchema = z
  .object({
    policyAssignmentId: policyAssignmentIdParamSchema,
    body: policyAssignmentSchema.describe("Parameters for the policy assignment."),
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
export function createMcpTools(client: PolicyClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list",
      description: "Gets all the policy assignments for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyassignments",
      operationId: "PolicyAssignments_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listPolicyAssignments(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "policy_definitions_list",
      description: "Gets all the policy definitions for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions",
      operationId: "PolicyDefinitions_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<PolicyDefinitionListResult> =>
            client.listPolicyDefinitions(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "policy_definitions_delete",
      description: "Deletes a policy definition.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Delete",
      inputSchema: policyDefinitionKeySchema,
      handler: (input) =>
        run(policyDefinitionKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName);
          return null;
        }),
    },
    {
      name: "policy_definitions_get",
      description: "Gets the policy definition.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Get",
      inputSchema: policyDefinitionKeySchema,
      handler: (input) =>
        run(policyDefinitionKeySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getPolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName)
        ),
    },
    {
      name: "policy_definitions_create_or_update",
      description: "Creates or updates a policy definition.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdate",
      inputSchema: policyDefinitionBodySchema,
      handler: (input) =>
        run(policyDefinitionBodySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.createOrUpdatePolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName, parsed.body)
        ),
    },
    {
      name: "policy_assignments_list_for_resource_group",
      description: "Gets policy assignments for the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      operationId: "PolicyAssignments_ListForResourceGroup",
      inputSchema: listForResourceGroupSchema,
      handler: (input) =>
        run(
          listForResourceGroupSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listPolicyAssignmentsForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "policy_assignments_list_for_resource",
      description: "Gets policy assignments for a resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyassignments",
      operationId: "PolicyAssignments_ListForResource",
      inputSchema: listForResourceSchema,
      handler: (input) =>
        run(
          listForResourceSchema,
          input,
          async (parsed): Promise<PolicyAssignmentListResult> =>
            client.listPolicyAssignmentsForResource(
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
      inputSchema: policyAssignmentIdSchema,
      handler: (input) =>
        run(policyAssignmentIdSchema, input, async (parsed): Promise<null> => {
          await client.deletePolicyAssignmentById(parsed.policyAssignmentId);
          return null;
        }),
    },
    {
      name: "policy_assignments_get_by_id",
      description: "Gets a policy assignment by its fully qualified ID.",
      method: "GET",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_GetById",
      inputSchema: policyAssignmentIdSchema,
      handler: (input) =>
        run(policyAssignmentIdSchema, input, async (parsed): Promise<PolicyAssignment> =>
          client.getPolicyAssignmentById(parsed.policyAssignmentId)
        ),
    },
    {
      name: "policy_assignments_create_by_id",
      description: "Creates a policy assignment by its fully qualified ID.",
      method: "PUT",
      path: "/{policyAssignmentId}",
      operationId: "PolicyAssignments_CreateById",
      inputSchema: policyAssignmentIdWithBodySchema,
      handler: (input) =>
        run(policyAssignmentIdWithBodySchema, input, async (parsed): Promise<PolicyAssignment> =>
          client.createPolicyAssignmentById(parsed.policyAssignmentId, parsed.body)
        ),
    },
    {
      name: "policy_assignments_delete",
      description: "Deletes a policy assignment.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Delete",
      inputSchema: policyAssignmentKeySchema,
      handler: (input) =>
        run(policyAssignmentKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePolicyAssignment(parsed.scope, parsed.policyAssignmentName);
          return null;
        }),
    },
    {
      name: "policy_assignments_get",
      description: "Gets a policy assignment.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: policyAssignmentKeySchema,
      handler: (input) =>
        run(policyAssignmentKeySchema, input, async (parsed): Promise<PolicyAssignment> =>
          client.getPolicyAssignment(parsed.scope, parsed.policyAssignmentName)
        ),
    },
    {
      name: "policy_assignments_create",
      description: "Creates a policy assignment.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: policyAssignmentCreateSchema,
      handler: (input) =>
        run(policyAssignmentCreateSchema, input, async (parsed): Promise<PolicyAssignment> =>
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
