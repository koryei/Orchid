import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QueryOptions,
  type RemediationRequest,
  type RequestOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-remediations-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const MG_BASE =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations";
const RG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations";
const RES_BASE = "/{resourceId}/providers/Microsoft.PolicyInsights/remediations";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2019-07-01.");
const topSchema = z.number().int().min(0).optional().describe("Maximum number of records to return.");
const filterSchema = z.string().min(1).optional().describe("OData filter expression.");
const remediationNameSchema = z.string().min(1).describe("The name of the remediation.");

const mgScopeShape = {
  managementGroupId: z.string().min(1).describe("Management group ID."),
  managementGroupsNamespace: z
    .literal("Microsoft.Management")
    .optional()
    .describe('The namespace for Microsoft Management RP; only "Microsoft.Management" is allowed.'),
};
const subScopeShape = { subscriptionId: z.string().min(1).describe("Microsoft Azure subscription ID.") };
const rgScopeShape = {
  ...subScopeShape,
  resourceGroupName: z.string().min(1).describe("Resource group name."),
};
const resScopeShape = {
  resourceId: z
    .string()
    .min(1)
    .describe(
      "Resource ID, e.g. subscriptions/{subscriptionId}/resourcegroups/{group}/providers/{namespace}/{type}/{name} (leading slash optional)."
    ),
};

const bodySchema = z
  .object({
    properties: z
      .object({
        policyAssignmentId: z
          .string()
          .min(1)
          .optional()
          .describe("The resource ID of the policy assignment that should be remediated."),
        policyDefinitionReferenceId: z
          .string()
          .min(1)
          .optional()
          .describe("The policy definition reference ID of the individual definition that should be remediated."),
        resourceDiscoveryMode: z
          .enum(["ExistingNonCompliant", "ReEvaluateCompliance"])
          .optional()
          .describe("The way resources to remediate are discovered."),
        filters: z
          .object({ locations: z.array(z.string().min(1)).optional() })
          .strict()
          .optional()
          .describe("The filters that will be applied to determine which resources to remediate."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The remediation parameters.");

const mgList = z.object({ ...mgScopeShape, top: topSchema, filter: filterSchema, apiVersion: apiVersionSchema }).strict();
const mgItem = z.object({ ...mgScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema }).strict();
const mgPut = z
  .object({ ...mgScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema, body: bodySchema })
  .strict();
const mgDeploy = z
  .object({ ...mgScopeShape, remediationName: remediationNameSchema, top: topSchema, apiVersion: apiVersionSchema })
  .strict();

const subList = z.object({ ...subScopeShape, top: topSchema, filter: filterSchema, apiVersion: apiVersionSchema }).strict();
const subItem = z.object({ ...subScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema }).strict();
const subPut = z
  .object({ ...subScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema, body: bodySchema })
  .strict();
const subDeploy = z
  .object({ ...subScopeShape, remediationName: remediationNameSchema, top: topSchema, apiVersion: apiVersionSchema })
  .strict();

const rgList = z.object({ ...rgScopeShape, top: topSchema, filter: filterSchema, apiVersion: apiVersionSchema }).strict();
const rgItem = z.object({ ...rgScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema }).strict();
const rgPut = z
  .object({ ...rgScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema, body: bodySchema })
  .strict();
const rgDeploy = z
  .object({ ...rgScopeShape, remediationName: remediationNameSchema, top: topSchema, apiVersion: apiVersionSchema })
  .strict();

const resList = z.object({ ...resScopeShape, top: topSchema, filter: filterSchema, apiVersion: apiVersionSchema }).strict();
const resItem = z.object({ ...resScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema }).strict();
const resPut = z
  .object({ ...resScopeShape, remediationName: remediationNameSchema, apiVersion: apiVersionSchema, body: bodySchema })
  .strict();
const resDeploy = z
  .object({ ...resScopeShape, remediationName: remediationNameSchema, top: topSchema, apiVersion: apiVersionSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function queryOptions(parsed: { top?: number; filter?: string; apiVersion?: string }): QueryOptions {
  return { top: parsed.top, filter: parsed.filter, apiVersion: parsed.apiVersion };
}

function requestOptions(parsed: { apiVersion?: string }): RequestOptions {
  return { apiVersion: parsed.apiVersion };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "remediations_list_for_management_group",
      description: "Gets all remediations for the management group.",
      method: "GET",
      path: MG_BASE,
      operationId: "Remediations_ListForManagementGroup",
      inputSchema: mgList,
      handler: (input) =>
        run(mgList, input, (p) =>
          client.listForManagementGroup(
            {
              managementGroupId: p.managementGroupId,
              managementGroupsNamespace: p.managementGroupsNamespace,
            },
            queryOptions(p)
          )
        ),
    },
    {
      name: "remediations_get_at_management_group",
      description: "Gets an existing remediation at management group scope.",
      method: "GET",
      path: `${MG_BASE}/{remediationName}`,
      operationId: "Remediations_GetAtManagementGroup",
      inputSchema: mgItem,
      handler: (input) =>
        run(mgItem, input, (p) =>
          client.getAtManagementGroup(
            {
              managementGroupId: p.managementGroupId,
              managementGroupsNamespace: p.managementGroupsNamespace,
            },
            p.remediationName,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_create_or_update_at_management_group",
      description: "Creates or updates a remediation at management group scope.",
      method: "PUT",
      path: `${MG_BASE}/{remediationName}`,
      operationId: "Remediations_CreateOrUpdateAtManagementGroup",
      inputSchema: mgPut,
      handler: (input) =>
        run(mgPut, input, (p) =>
          client.createOrUpdateAtManagementGroup(
            {
              managementGroupId: p.managementGroupId,
              managementGroupsNamespace: p.managementGroupsNamespace,
            },
            p.remediationName,
            p.body as RemediationRequest,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_delete_at_management_group",
      description: "Deletes an existing remediation at management group scope.",
      method: "DELETE",
      path: `${MG_BASE}/{remediationName}`,
      operationId: "Remediations_DeleteAtManagementGroup",
      inputSchema: mgItem,
      handler: (input) =>
        run(mgItem, input, (p) =>
          client.deleteAtManagementGroup(
            {
              managementGroupId: p.managementGroupId,
              managementGroupsNamespace: p.managementGroupsNamespace,
            },
            p.remediationName,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_cancel_at_management_group",
      description: "Cancels a remediation at management group scope.",
      method: "POST",
      path: `${MG_BASE}/{remediationName}/cancel`,
      operationId: "Remediations_CancelAtManagementGroup",
      inputSchema: mgItem,
      handler: (input) =>
        run(mgItem, input, (p) =>
          client.cancelAtManagementGroup(
            {
              managementGroupId: p.managementGroupId,
              managementGroupsNamespace: p.managementGroupsNamespace,
            },
            p.remediationName,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_list_deployments_at_management_group",
      description: "Gets all deployments for a remediation at management group scope.",
      method: "POST",
      path: `${MG_BASE}/{remediationName}/listDeployments`,
      operationId: "Remediations_ListDeploymentsAtManagementGroup",
      inputSchema: mgDeploy,
      handler: (input) =>
        run(mgDeploy, input, (p) =>
          client.listDeploymentsAtManagementGroup(
            {
              managementGroupId: p.managementGroupId,
              managementGroupsNamespace: p.managementGroupsNamespace,
            },
            p.remediationName,
            { top: p.top, apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "remediations_list_for_subscription",
      description: "Gets all remediations for the subscription.",
      method: "GET",
      path: SUB_BASE,
      operationId: "Remediations_ListForSubscription",
      inputSchema: subList,
      handler: (input) =>
        run(subList, input, (p) =>
          client.listForSubscription({ subscriptionId: p.subscriptionId }, queryOptions(p))
        ),
    },
    {
      name: "remediations_get_at_subscription",
      description: "Gets an existing remediation at subscription scope.",
      method: "GET",
      path: `${SUB_BASE}/{remediationName}`,
      operationId: "Remediations_GetAtSubscription",
      inputSchema: subItem,
      handler: (input) =>
        run(subItem, input, (p) =>
          client.getAtSubscription({ subscriptionId: p.subscriptionId }, p.remediationName, requestOptions(p))
        ),
    },
    {
      name: "remediations_create_or_update_at_subscription",
      description: "Creates or updates a remediation at subscription scope.",
      method: "PUT",
      path: `${SUB_BASE}/{remediationName}`,
      operationId: "Remediations_CreateOrUpdateAtSubscription",
      inputSchema: subPut,
      handler: (input) =>
        run(subPut, input, (p) =>
          client.createOrUpdateAtSubscription(
            { subscriptionId: p.subscriptionId },
            p.remediationName,
            p.body as RemediationRequest,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_delete_at_subscription",
      description: "Deletes an existing remediation at subscription scope.",
      method: "DELETE",
      path: `${SUB_BASE}/{remediationName}`,
      operationId: "Remediations_DeleteAtSubscription",
      inputSchema: subItem,
      handler: (input) =>
        run(subItem, input, (p) =>
          client.deleteAtSubscription({ subscriptionId: p.subscriptionId }, p.remediationName, requestOptions(p))
        ),
    },
    {
      name: "remediations_cancel_at_subscription",
      description: "Cancels a remediation at subscription scope.",
      method: "POST",
      path: `${SUB_BASE}/{remediationName}/cancel`,
      operationId: "Remediations_CancelAtSubscription",
      inputSchema: subItem,
      handler: (input) =>
        run(subItem, input, (p) =>
          client.cancelAtSubscription({ subscriptionId: p.subscriptionId }, p.remediationName, requestOptions(p))
        ),
    },
    {
      name: "remediations_list_deployments_at_subscription",
      description: "Gets all deployments for a remediation at subscription scope.",
      method: "POST",
      path: `${SUB_BASE}/{remediationName}/listDeployments`,
      operationId: "Remediations_ListDeploymentsAtSubscription",
      inputSchema: subDeploy,
      handler: (input) =>
        run(subDeploy, input, (p) =>
          client.listDeploymentsAtSubscription({ subscriptionId: p.subscriptionId }, p.remediationName, {
            top: p.top,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "remediations_list_for_resource_group",
      description: "Gets all remediations for the resource group.",
      method: "GET",
      path: RG_BASE,
      operationId: "Remediations_ListForResourceGroup",
      inputSchema: rgList,
      handler: (input) =>
        run(rgList, input, (p) =>
          client.listForResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            queryOptions(p)
          )
        ),
    },
    {
      name: "remediations_get_at_resource_group",
      description: "Gets an existing remediation at resource group scope.",
      method: "GET",
      path: `${RG_BASE}/{remediationName}`,
      operationId: "Remediations_GetAtResourceGroup",
      inputSchema: rgItem,
      handler: (input) =>
        run(rgItem, input, (p) =>
          client.getAtResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            p.remediationName,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_create_or_update_at_resource_group",
      description: "Creates or updates a remediation at resource group scope.",
      method: "PUT",
      path: `${RG_BASE}/{remediationName}`,
      operationId: "Remediations_CreateOrUpdateAtResourceGroup",
      inputSchema: rgPut,
      handler: (input) =>
        run(rgPut, input, (p) =>
          client.createOrUpdateAtResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            p.remediationName,
            p.body as RemediationRequest,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_delete_at_resource_group",
      description: "Deletes an existing remediation at resource group scope.",
      method: "DELETE",
      path: `${RG_BASE}/{remediationName}`,
      operationId: "Remediations_DeleteAtResourceGroup",
      inputSchema: rgItem,
      handler: (input) =>
        run(rgItem, input, (p) =>
          client.deleteAtResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            p.remediationName,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_cancel_at_resource_group",
      description: "Cancels a remediation at resource group scope.",
      method: "POST",
      path: `${RG_BASE}/{remediationName}/cancel`,
      operationId: "Remediations_CancelAtResourceGroup",
      inputSchema: rgItem,
      handler: (input) =>
        run(rgItem, input, (p) =>
          client.cancelAtResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            p.remediationName,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_list_deployments_at_resource_group",
      description: "Gets all deployments for a remediation at resource group scope.",
      method: "POST",
      path: `${RG_BASE}/{remediationName}/listDeployments`,
      operationId: "Remediations_ListDeploymentsAtResourceGroup",
      inputSchema: rgDeploy,
      handler: (input) =>
        run(rgDeploy, input, (p) =>
          client.listDeploymentsAtResourceGroup(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            p.remediationName,
            { top: p.top, apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "remediations_list_for_resource",
      description: "Gets all remediations for a resource.",
      method: "GET",
      path: RES_BASE,
      operationId: "Remediations_ListForResource",
      inputSchema: resList,
      handler: (input) =>
        run(resList, input, (p) => client.listForResource({ resourceId: p.resourceId }, queryOptions(p))),
    },
    {
      name: "remediations_get_at_resource",
      description: "Gets an existing remediation at resource scope.",
      method: "GET",
      path: `${RES_BASE}/{remediationName}`,
      operationId: "Remediations_GetAtResource",
      inputSchema: resItem,
      handler: (input) =>
        run(resItem, input, (p) =>
          client.getAtResource({ resourceId: p.resourceId }, p.remediationName, requestOptions(p))
        ),
    },
    {
      name: "remediations_create_or_update_at_resource",
      description: "Creates or updates a remediation at resource scope.",
      method: "PUT",
      path: `${RES_BASE}/{remediationName}`,
      operationId: "Remediations_CreateOrUpdateAtResource",
      inputSchema: resPut,
      handler: (input) =>
        run(resPut, input, (p) =>
          client.createOrUpdateAtResource(
            { resourceId: p.resourceId },
            p.remediationName,
            p.body as RemediationRequest,
            requestOptions(p)
          )
        ),
    },
    {
      name: "remediations_delete_at_resource",
      description: "Deletes an existing remediation at individual resource scope.",
      method: "DELETE",
      path: `${RES_BASE}/{remediationName}`,
      operationId: "Remediations_DeleteAtResource",
      inputSchema: resItem,
      handler: (input) =>
        run(resItem, input, (p) =>
          client.deleteAtResource({ resourceId: p.resourceId }, p.remediationName, requestOptions(p))
        ),
    },
    {
      name: "remediations_cancel_at_resource",
      description: "Cancels a remediation at resource scope.",
      method: "POST",
      path: `${RES_BASE}/{remediationName}/cancel`,
      operationId: "Remediations_CancelAtResource",
      inputSchema: resItem,
      handler: (input) =>
        run(resItem, input, (p) =>
          client.cancelAtResource({ resourceId: p.resourceId }, p.remediationName, requestOptions(p))
        ),
    },
    {
      name: "remediations_list_deployments_at_resource",
      description: "Gets all deployments for a remediation at resource scope.",
      method: "POST",
      path: `${RES_BASE}/{remediationName}/listDeployments`,
      operationId: "Remediations_ListDeploymentsAtResource",
      inputSchema: resDeploy,
      handler: (input) =>
        run(resDeploy, input, (p) =>
          client.listDeploymentsAtResource({ resourceId: p.resourceId }, p.remediationName, {
            top: p.top,
            apiVersion: p.apiVersion,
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
