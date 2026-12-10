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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policyassignments-2017-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group that contains policy assignments.");
const filterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the operation, for example atScope().");
const scopeSchema = z
  .string()
  .min(1)
  .describe("The scope of the policy assignment, such as subscriptions/{subscription-id}.");
const policyAssignmentIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the policy assignment, of the form /{scope}/providers/Microsoft.Authorization/policyAssignments/{name}."
  );
const policyAssignmentNameSchema = z.string().min(1).describe("The name of the policy assignment.");
const resourceProviderNamespaceSchema = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePathSchema = z.string().min(1).describe("The parent resource path.");
const resourceTypeSchema = z.string().min(1).describe("The resource type.");
const resourceNameSchema = z.string().min(1).describe("The name of the resource with policy assignments.");

const policySkuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the policy sku. Possible values are A0 and A1."),
    tier: z.string().optional().describe("The policy sku tier. Possible values are Free and Standard."),
  })
  .strict();

const policyAssignmentPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Message shown in case of a policy violation."),
    displayName: z.string().optional().describe("The display name of the policy assignment."),
    metadata: z.record(z.unknown()).optional().describe("The policy assignment metadata."),
    notScopes: z.array(z.string()).optional().describe("The policy's excluded scopes."),
    parameters: z.record(z.unknown()).optional().describe("Required if a parameter is used in the policy rule."),
    policyDefinitionId: z.string().optional().describe("The ID of the policy definition."),
    scope: z.string().optional().describe("The scope for the policy assignment."),
  })
  .strict();

const policyAssignmentSchema: z.ZodType<PolicyAssignment> = z
  .object({
    id: z.string().optional().describe("The ID of the policy assignment."),
    name: z.string().optional().describe("The name of the policy assignment."),
    properties: policyAssignmentPropertiesSchema.optional().describe("The policy assignment properties."),
    sku: policySkuSchema.optional().describe("The policy sku."),
    type: z.string().optional().describe("The type of the policy assignment."),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, filter: filterSchema }).strict();

const listForResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, filter: filterSchema })
  .strict();

const listForResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    parentResourcePath: parentResourcePathSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
    filter: filterSchema,
  })
  .strict();

const policyAssignmentIdSchemaObject = z.object({ policyAssignmentId: policyAssignmentIdSchema }).strict();

const policyAssignmentIdWithBodySchema = z
  .object({
    policyAssignmentId: policyAssignmentIdSchema,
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
export function createMcpTools(client: PolicyAssignmentsClient): readonly McpTool[] {
  return [
    {
      name: "policy_assignments_list",
      description: "Gets all the policy assignments for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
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
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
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
      inputSchema: policyAssignmentIdSchemaObject,
      handler: (input) =>
        run(policyAssignmentIdSchemaObject, input, async (parsed): Promise<null> => {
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
      inputSchema: policyAssignmentIdSchemaObject,
      handler: (input) =>
        run(
          policyAssignmentIdSchemaObject,
          input,
          async (parsed): Promise<PolicyAssignment> => client.getPolicyAssignmentById(parsed.policyAssignmentId)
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
        run(
          policyAssignmentIdWithBodySchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.createPolicyAssignmentById(parsed.policyAssignmentId, parsed.body)
        ),
    },
    {
      name: "policy_assignments_delete",
      description: "Deletes a policy assignment.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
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
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Get",
      inputSchema: policyAssignmentKeySchema,
      handler: (input) =>
        run(
          policyAssignmentKeySchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.getPolicyAssignment(parsed.scope, parsed.policyAssignmentName)
        ),
    },
    {
      name: "policy_assignments_create",
      description: "Creates a policy assignment.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      operationId: "PolicyAssignments_Create",
      inputSchema: policyAssignmentCreateSchema,
      handler: (input) =>
        run(
          policyAssignmentCreateSchema,
          input,
          async (parsed): Promise<PolicyAssignment> =>
            client.createPolicyAssignment(parsed.scope, parsed.policyAssignmentName, parsed.body)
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
