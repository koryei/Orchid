import { z } from "zod";
import {
  RemediationsClient,
  ApiError,
  type Remediation,
  type RemediationDeploymentsListResult,
  type RemediationListResult,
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

/** Semantic MCP server exposing every operation of the Remediations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const managementGroupIdSchema = z.string().min(1).describe("Management group ID.");
const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const resourceIdSchema = z
  .string()
  .min(1)
  .describe("Resource ID of the target resource, without a leading slash.");
const remediationNameSchema = z.string().min(1).describe("The name of the remediation.");
const topSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Maximum number of records to return.");
const filterSchema = z.string().optional().describe("OData filter expression.");

const remediationBodySchema = z
  .object({
    id: z.string().optional().describe("The ID of the remediation."),
    name: z.string().optional().describe("The name of the remediation."),
    type: z.string().optional().describe("The type of the remediation."),
    properties: z
      .object({
        policyAssignmentId: z
          .string()
          .optional()
          .describe("The resource ID of the policy assignment that should be remediated."),
        policyDefinitionReferenceId: z
          .string()
          .optional()
          .describe("The policy definition reference ID of the individual definition that should be remediated."),
        filters: z
          .object({
            locations: z.array(z.string()).optional().describe("The resource locations that will be remediated."),
          })
          .strict()
          .optional()
          .describe("The filters that determine which resources to remediate."),
      })
      .strict()
      .optional()
      .describe("The remediation properties."),
  })
  .strict();

const listMgSchema = z
  .object({ managementGroupId: managementGroupIdSchema, top: topSchema, filter: filterSchema })
  .strict();
const keyMgSchema = z
  .object({ managementGroupId: managementGroupIdSchema, remediationName: remediationNameSchema })
  .strict();
const putMgSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    remediationName: remediationNameSchema,
    body: remediationBodySchema.describe("The remediation parameters."),
  })
  .strict();
const listDeploymentsMgSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    remediationName: remediationNameSchema,
    top: topSchema,
  })
  .strict();

const listSubSchema = z
  .object({ subscriptionId: subscriptionIdSchema, top: topSchema, filter: filterSchema })
  .strict();
const keySubSchema = z
  .object({ subscriptionId: subscriptionIdSchema, remediationName: remediationNameSchema })
  .strict();
const putSubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    remediationName: remediationNameSchema,
    body: remediationBodySchema.describe("The remediation parameters."),
  })
  .strict();
const listDeploymentsSubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    remediationName: remediationNameSchema,
    top: topSchema,
  })
  .strict();

const listRgSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: topSchema,
    filter: filterSchema,
  })
  .strict();
const keyRgSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    remediationName: remediationNameSchema,
  })
  .strict();
const putRgSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    remediationName: remediationNameSchema,
    body: remediationBodySchema.describe("The remediation parameters."),
  })
  .strict();
const listDeploymentsRgSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    remediationName: remediationNameSchema,
    top: topSchema,
  })
  .strict();

const listResSchema = z
  .object({ resourceId: resourceIdSchema, top: topSchema, filter: filterSchema })
  .strict();
const keyResSchema = z
  .object({ resourceId: resourceIdSchema, remediationName: remediationNameSchema })
  .strict();
const putResSchema = z
  .object({
    resourceId: resourceIdSchema,
    remediationName: remediationNameSchema,
    body: remediationBodySchema.describe("The remediation parameters."),
  })
  .strict();
const listDeploymentsResSchema = z
  .object({ resourceId: resourceIdSchema, remediationName: remediationNameSchema, top: topSchema })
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
export function createMcpTools(client: RemediationsClient): readonly McpTool[] {
  return [
    // --- Management group scope ----------------------------------------------
    {
      name: "remediations_list_for_management_group",
      description: "Gets all remediations for the management group.",
      method: "GET",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations",
      operationId: "Remediations_ListForManagementGroup",
      inputSchema: listMgSchema,
      handler: (input) =>
        run(listMgSchema, input, async (parsed): Promise<RemediationListResult> =>
          client.listForManagementGroup(parsed.managementGroupId, { top: parsed.top, filter: parsed.filter })
        ),
    },
    {
      name: "remediations_get_at_management_group",
      description: "Gets an existing remediation at management group scope.",
      method: "GET",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_GetAtManagementGroup",
      inputSchema: keyMgSchema,
      handler: (input) =>
        run(keyMgSchema, input, async (parsed): Promise<Remediation> =>
          client.getAtManagementGroup(parsed.managementGroupId, parsed.remediationName)
        ),
    },
    {
      name: "remediations_create_or_update_at_management_group",
      description: "Creates or updates a remediation at management group scope.",
      method: "PUT",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_CreateOrUpdateAtManagementGroup",
      inputSchema: putMgSchema,
      handler: (input) =>
        run(putMgSchema, input, async (parsed): Promise<Remediation> =>
          client.createOrUpdateAtManagementGroup(parsed.managementGroupId, parsed.remediationName, parsed.body)
        ),
    },
    {
      name: "remediations_delete_at_management_group",
      description: "Deletes an existing remediation at management group scope.",
      method: "DELETE",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_DeleteAtManagementGroup",
      inputSchema: keyMgSchema,
      handler: (input) =>
        run(keyMgSchema, input, async (parsed): Promise<Remediation | null> => {
          const deleted = await client.deleteAtManagementGroup(parsed.managementGroupId, parsed.remediationName);
          return deleted ?? null;
        }),
    },
    {
      name: "remediations_cancel_at_management_group",
      description: "Cancels a remediation at management group scope.",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      operationId: "Remediations_CancelAtManagementGroup",
      inputSchema: keyMgSchema,
      handler: (input) =>
        run(keyMgSchema, input, async (parsed): Promise<Remediation> =>
          client.cancelAtManagementGroup(parsed.managementGroupId, parsed.remediationName)
        ),
    },
    {
      name: "remediations_list_deployments_at_management_group",
      description: "Gets all deployments for a remediation at management group scope.",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      operationId: "Remediations_ListDeploymentsAtManagementGroup",
      inputSchema: listDeploymentsMgSchema,
      handler: (input) =>
        run(listDeploymentsMgSchema, input, async (parsed): Promise<RemediationDeploymentsListResult> =>
          client.listDeploymentsAtManagementGroup(parsed.managementGroupId, parsed.remediationName, {
            top: parsed.top,
          })
        ),
    },

    // --- Subscription scope --------------------------------------------------
    {
      name: "remediations_list_for_subscription",
      description: "Gets all remediations for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations",
      operationId: "Remediations_ListForSubscription",
      inputSchema: listSubSchema,
      handler: (input) =>
        run(listSubSchema, input, async (parsed): Promise<RemediationListResult> =>
          client.listForSubscription(parsed.subscriptionId, { top: parsed.top, filter: parsed.filter })
        ),
    },
    {
      name: "remediations_get_at_subscription",
      description: "Gets an existing remediation at subscription scope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_GetAtSubscription",
      inputSchema: keySubSchema,
      handler: (input) =>
        run(keySubSchema, input, async (parsed): Promise<Remediation> =>
          client.getAtSubscription(parsed.subscriptionId, parsed.remediationName)
        ),
    },
    {
      name: "remediations_create_or_update_at_subscription",
      description: "Creates or updates a remediation at subscription scope.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_CreateOrUpdateAtSubscription",
      inputSchema: putSubSchema,
      handler: (input) =>
        run(putSubSchema, input, async (parsed): Promise<Remediation> =>
          client.createOrUpdateAtSubscription(parsed.subscriptionId, parsed.remediationName, parsed.body)
        ),
    },
    {
      name: "remediations_delete_at_subscription",
      description: "Deletes an existing remediation at subscription scope.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_DeleteAtSubscription",
      inputSchema: keySubSchema,
      handler: (input) =>
        run(keySubSchema, input, async (parsed): Promise<Remediation | null> => {
          const deleted = await client.deleteAtSubscription(parsed.subscriptionId, parsed.remediationName);
          return deleted ?? null;
        }),
    },
    {
      name: "remediations_cancel_at_subscription",
      description: "Cancels a remediation at subscription scope.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      operationId: "Remediations_CancelAtSubscription",
      inputSchema: keySubSchema,
      handler: (input) =>
        run(keySubSchema, input, async (parsed): Promise<Remediation> =>
          client.cancelAtSubscription(parsed.subscriptionId, parsed.remediationName)
        ),
    },
    {
      name: "remediations_list_deployments_at_subscription",
      description: "Gets all deployments for a remediation at subscription scope.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      operationId: "Remediations_ListDeploymentsAtSubscription",
      inputSchema: listDeploymentsSubSchema,
      handler: (input) =>
        run(listDeploymentsSubSchema, input, async (parsed): Promise<RemediationDeploymentsListResult> =>
          client.listDeploymentsAtSubscription(parsed.subscriptionId, parsed.remediationName, {
            top: parsed.top,
          })
        ),
    },

    // --- Resource group scope ------------------------------------------------
    {
      name: "remediations_list_for_resource_group",
      description: "Gets all remediations for the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations",
      operationId: "Remediations_ListForResourceGroup",
      inputSchema: listRgSchema,
      handler: (input) =>
        run(listRgSchema, input, async (parsed): Promise<RemediationListResult> =>
          client.listForResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            top: parsed.top,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "remediations_get_at_resource_group",
      description: "Gets an existing remediation at resource group scope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_GetAtResourceGroup",
      inputSchema: keyRgSchema,
      handler: (input) =>
        run(keyRgSchema, input, async (parsed): Promise<Remediation> =>
          client.getAtResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.remediationName)
        ),
    },
    {
      name: "remediations_create_or_update_at_resource_group",
      description: "Creates or updates a remediation at resource group scope.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_CreateOrUpdateAtResourceGroup",
      inputSchema: putRgSchema,
      handler: (input) =>
        run(putRgSchema, input, async (parsed): Promise<Remediation> =>
          client.createOrUpdateAtResourceGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.remediationName,
            parsed.body
          )
        ),
    },
    {
      name: "remediations_delete_at_resource_group",
      description: "Deletes an existing remediation at resource group scope.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_DeleteAtResourceGroup",
      inputSchema: keyRgSchema,
      handler: (input) =>
        run(keyRgSchema, input, async (parsed): Promise<Remediation | null> => {
          const deleted = await client.deleteAtResourceGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.remediationName
          );
          return deleted ?? null;
        }),
    },
    {
      name: "remediations_cancel_at_resource_group",
      description: "Cancels a remediation at resource group scope.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      operationId: "Remediations_CancelAtResourceGroup",
      inputSchema: keyRgSchema,
      handler: (input) =>
        run(keyRgSchema, input, async (parsed): Promise<Remediation> =>
          client.cancelAtResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.remediationName)
        ),
    },
    {
      name: "remediations_list_deployments_at_resource_group",
      description: "Gets all deployments for a remediation at resource group scope.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      operationId: "Remediations_ListDeploymentsAtResourceGroup",
      inputSchema: listDeploymentsRgSchema,
      handler: (input) =>
        run(listDeploymentsRgSchema, input, async (parsed): Promise<RemediationDeploymentsListResult> =>
          client.listDeploymentsAtResourceGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.remediationName,
            { top: parsed.top }
          )
        ),
    },

    // --- Individual resource scope -------------------------------------------
    {
      name: "remediations_list_for_resource",
      description: "Gets all remediations for a resource.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations",
      operationId: "Remediations_ListForResource",
      inputSchema: listResSchema,
      handler: (input) =>
        run(listResSchema, input, async (parsed): Promise<RemediationListResult> =>
          client.listForResource(parsed.resourceId, { top: parsed.top, filter: parsed.filter })
        ),
    },
    {
      name: "remediations_get_at_resource",
      description: "Gets an existing remediation at resource scope.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_GetAtResource",
      inputSchema: keyResSchema,
      handler: (input) =>
        run(keyResSchema, input, async (parsed): Promise<Remediation> =>
          client.getAtResource(parsed.resourceId, parsed.remediationName)
        ),
    },
    {
      name: "remediations_create_or_update_at_resource",
      description: "Creates or updates a remediation at resource scope.",
      method: "PUT",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_CreateOrUpdateAtResource",
      inputSchema: putResSchema,
      handler: (input) =>
        run(putResSchema, input, async (parsed): Promise<Remediation> =>
          client.createOrUpdateAtResource(parsed.resourceId, parsed.remediationName, parsed.body)
        ),
    },
    {
      name: "remediations_delete_at_resource",
      description: "Deletes an existing remediation at individual resource scope.",
      method: "DELETE",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}",
      operationId: "Remediations_DeleteAtResource",
      inputSchema: keyResSchema,
      handler: (input) =>
        run(keyResSchema, input, async (parsed): Promise<Remediation | null> => {
          const deleted = await client.deleteAtResource(parsed.resourceId, parsed.remediationName);
          return deleted ?? null;
        }),
    },
    {
      name: "remediations_cancel_at_resource",
      description: "Cancels a remediation at resource scope.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel",
      operationId: "Remediations_CancelAtResource",
      inputSchema: keyResSchema,
      handler: (input) =>
        run(keyResSchema, input, async (parsed): Promise<Remediation> =>
          client.cancelAtResource(parsed.resourceId, parsed.remediationName)
        ),
    },
    {
      name: "remediations_list_deployments_at_resource",
      description: "Gets all deployments for a remediation at resource scope.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments",
      operationId: "Remediations_ListDeploymentsAtResource",
      inputSchema: listDeploymentsResSchema,
      handler: (input) =>
        run(listDeploymentsResSchema, input, async (parsed): Promise<RemediationDeploymentsListResult> =>
          client.listDeploymentsAtResource(parsed.resourceId, parsed.remediationName, { top: parsed.top })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RemediationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RemediationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RemediationsClient());
