import { z } from "zod";
import {
  PolicyStatesClient,
  ApiError,
  type OperationsListResults,
  type PolicyStatesQueryResults,
  type SummarizeResults,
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

/** Semantic MCP server exposing every operation of the Policy States API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policystates-2017-12-12-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID.");
const managementGroupsNamespaceSchema = z
  .string()
  .min(1)
  .describe("The namespace for Microsoft Management RP; only \"Microsoft.Management\" is allowed.");
const managementGroupNameSchema = z.string().min(1).describe("Management group name.");
const authorizationNamespaceSchema = z
  .string()
  .min(1)
  .describe("The namespace for Microsoft Authorization resource provider; only \"Microsoft.Authorization\" is allowed.");
const policyAssignmentNameSchema = z.string().min(1).describe("Policy assignment name.");
const policyDefinitionNameSchema = z.string().min(1).describe("Policy definition name.");
const policySetDefinitionNameSchema = z.string().min(1).describe("Policy set definition name.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const resourceIdSchema = z
  .string()
  .min(1)
  .describe("Resource ID, e.g. subscriptions/{sub}/resourceGroups/{rg}/providers/{ns}/{type}/{name}.");
const scopeSchema = z
  .string()
  .min(1)
  .describe("A valid scope: management group, subscription, resource group, or resource ID.");
const policyStatesResourceSchema = z
  .string()
  .describe("The virtual resource under PolicyStates: 'latest' or 'default'.");
const policyStatesSummaryResourceSchema = z
  .string()
  .describe("The virtual resource for the summarize action; only 'latest' is allowed.");

const topSchema = z.number().int().min(0).optional().describe("Maximum number of records to return.");
const orderBySchema = z.string().optional().describe("Ordering expression using OData notation.");
const selectSchema = z.string().optional().describe("Select expression using OData notation.");
const fromSchema = z.string().optional().describe("ISO 8601 start timestamp of the interval to query.");
const toSchema = z.string().optional().describe("ISO 8601 end timestamp of the interval to query.");
const filterSchema = z.string().optional().describe("OData filter expression.");
const applySchema = z.string().optional().describe("OData apply expression for aggregations.");

const queryShape = {
  top: topSchema,
  orderBy: orderBySchema,
  select: selectSchema,
  from: fromSchema,
  to: toSchema,
  filter: filterSchema,
  apply: applySchema,
};

const summarizeShape = {
  top: topSchema,
  from: fromSchema,
  to: toSchema,
  filter: filterSchema,
};

const managementGroupQuerySchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
    managementGroupName: managementGroupNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const managementGroupSummarizeSchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
    managementGroupName: managementGroupNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const subscriptionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const subscriptionSummarizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const subscriptionAssignmentQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const subscriptionAssignmentSummarizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const subscriptionDefinitionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const subscriptionDefinitionSummarizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const subscriptionSetDefinitionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const subscriptionSetDefinitionSummarizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const resourceGroupQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const resourceGroupSummarizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const resourceGroupAssignmentQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const resourceGroupAssignmentSummarizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const resourceQuerySchema = z
  .object({
    resourceId: resourceIdSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
  })
  .strict();

const resourceSummarizeSchema = z
  .object({
    resourceId: resourceIdSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summarizeShape,
  })
  .strict();

const metadataSchema = z.object({ scope: scopeSchema }).strict();

const operationsListSchema = z.object({}).strict();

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

function queryFrom(parsed: {
  readonly top?: number;
  readonly orderBy?: string;
  readonly select?: string;
  readonly from?: string;
  readonly to?: string;
  readonly filter?: string;
  readonly apply?: string;
}): {
  top?: number;
  orderBy?: string;
  select?: string;
  from?: string;
  to?: string;
  filter?: string;
  apply?: string;
} {
  return {
    top: parsed.top,
    orderBy: parsed.orderBy,
    select: parsed.select,
    from: parsed.from,
    to: parsed.to,
    filter: parsed.filter,
    apply: parsed.apply,
  };
}

function summarizeFrom(parsed: {
  readonly top?: number;
  readonly from?: string;
  readonly to?: string;
  readonly filter?: string;
}): { top?: number; from?: string; to?: string; filter?: string } {
  return { top: parsed.top, from: parsed.from, to: parsed.to, filter: parsed.filter };
}

const QUERY_RESULTS_PATH_SUFFIX = "/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUMMARIZE_PATH_SUFFIX = "/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicyStatesClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists the available Policy Insights operations.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationsListResults> => client.listOperations()),
    },
    {
      name: "policy_states_list_query_results_for_management_group",
      description:
        "Queries policy states for the resources under the management group, with OData paging, sorting, projection and aggregation.",
      method: "POST",
      path: `/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupQuerySchema,
      handler: (input) =>
        run(managementGroupQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForManagementGroup(
            {
              managementGroupsNamespace: parsed.managementGroupsNamespace,
              managementGroupName: parsed.managementGroupName,
              policyStatesResource: parsed.policyStatesResource,
              ...queryFrom(parsed),
            }
          )
        ),
    },
    {
      name: "policy_states_summarize_for_management_group",
      description: "Summarizes policy states for the resources under the management group.",
      method: "POST",
      path: `/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForManagementGroup",
      inputSchema: managementGroupSummarizeSchema,
      handler: (input) =>
        run(managementGroupSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForManagementGroup({
            managementGroupsNamespace: parsed.managementGroupsNamespace,
            managementGroupName: parsed.managementGroupName,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription",
      description: "Queries policy states for the resources under the subscription.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(subscriptionQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForSubscription({
            subscriptionId: parsed.subscriptionId,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_subscription",
      description: "Summarizes policy states for the resources under the subscription.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForSubscription",
      inputSchema: subscriptionSummarizeSchema,
      handler: (input) =>
        run(subscriptionSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForSubscription({
            subscriptionId: parsed.subscriptionId,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription_level_policy_assignment",
      description: "Queries policy states for the subscription level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionAssignmentQuerySchema,
      handler: (input) =>
        run(subscriptionAssignmentQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForSubscriptionLevelPolicyAssignment({
            subscriptionId: parsed.subscriptionId,
            authorizationNamespace: parsed.authorizationNamespace,
            policyAssignmentName: parsed.policyAssignmentName,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_subscription_level_policy_assignment",
      description: "Summarizes policy states for the subscription level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionAssignmentSummarizeSchema,
      handler: (input) =>
        run(subscriptionAssignmentSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForSubscriptionLevelPolicyAssignment({
            subscriptionId: parsed.subscriptionId,
            authorizationNamespace: parsed.authorizationNamespace,
            policyAssignmentName: parsed.policyAssignmentName,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_policy_definition",
      description: "Queries policy states for the subscription level policy definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
      inputSchema: subscriptionDefinitionQuerySchema,
      handler: (input) =>
        run(subscriptionDefinitionQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForPolicyDefinition({
            subscriptionId: parsed.subscriptionId,
            authorizationNamespace: parsed.authorizationNamespace,
            policyDefinitionName: parsed.policyDefinitionName,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_policy_definition",
      description: "Summarizes policy states for the subscription level policy definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForPolicyDefinition",
      inputSchema: subscriptionDefinitionSummarizeSchema,
      handler: (input) =>
        run(subscriptionDefinitionSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForPolicyDefinition({
            subscriptionId: parsed.subscriptionId,
            authorizationNamespace: parsed.authorizationNamespace,
            policyDefinitionName: parsed.policyDefinitionName,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_policy_set_definition",
      description: "Queries policy states for the subscription level policy set definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
      inputSchema: subscriptionSetDefinitionQuerySchema,
      handler: (input) =>
        run(subscriptionSetDefinitionQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForPolicySetDefinition({
            subscriptionId: parsed.subscriptionId,
            authorizationNamespace: parsed.authorizationNamespace,
            policySetDefinitionName: parsed.policySetDefinitionName,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_policy_set_definition",
      description: "Summarizes policy states for the subscription level policy set definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForPolicySetDefinition",
      inputSchema: subscriptionSetDefinitionSummarizeSchema,
      handler: (input) =>
        run(subscriptionSetDefinitionSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForPolicySetDefinition({
            subscriptionId: parsed.subscriptionId,
            authorizationNamespace: parsed.authorizationNamespace,
            policySetDefinitionName: parsed.policySetDefinitionName,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group",
      description: "Queries policy states for the resources under the resource group.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(resourceGroupQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_resource_group",
      description: "Summarizes policy states for the resources under the resource group.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForResourceGroup",
      inputSchema: resourceGroupSummarizeSchema,
      handler: (input) =>
        run(resourceGroupSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group_level_policy_assignment",
      description: "Queries policy states for the resource group level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupAssignmentQuerySchema,
      handler: (input) =>
        run(resourceGroupAssignmentQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForResourceGroupLevelPolicyAssignment({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            authorizationNamespace: parsed.authorizationNamespace,
            policyAssignmentName: parsed.policyAssignmentName,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_resource_group_level_policy_assignment",
      description: "Summarizes policy states for the resource group level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupAssignmentSummarizeSchema,
      handler: (input) =>
        run(resourceGroupAssignmentSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForResourceGroupLevelPolicyAssignment({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            authorizationNamespace: parsed.authorizationNamespace,
            policyAssignmentName: parsed.policyAssignmentName,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource",
      description: "Queries policy states for the resource identified by its full resource ID.",
      method: "POST",
      path: `/{resourceId}${QUERY_RESULTS_PATH_SUFFIX}`,
      operationId: "PolicyStates_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(resourceQuerySchema, input, async (parsed): Promise<PolicyStatesQueryResults> =>
          client.listQueryResultsForResource({
            resourceId: parsed.resourceId,
            policyStatesResource: parsed.policyStatesResource,
            ...queryFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_summarize_for_resource",
      description: "Summarizes policy states for the resource identified by its full resource ID.",
      method: "POST",
      path: `/{resourceId}${SUMMARIZE_PATH_SUFFIX}`,
      operationId: "PolicyStates_SummarizeForResource",
      inputSchema: resourceSummarizeSchema,
      handler: (input) =>
        run(resourceSummarizeSchema, input, async (parsed): Promise<SummarizeResults> =>
          client.summarizeForResource({
            resourceId: parsed.resourceId,
            policyStatesSummaryResource: parsed.policyStatesSummaryResource,
            ...summarizeFrom(parsed),
          })
        ),
    },
    {
      name: "policy_states_get_metadata",
      description: "Gets the OData metadata XML document for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata",
      operationId: "PolicyStates_GetMetadata",
      inputSchema: metadataSchema,
      handler: (input) =>
        run(metadataSchema, input, async (parsed): Promise<string> => client.getMetadata({ scope: parsed.scope })),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyStatesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyStatesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyStatesClient());
