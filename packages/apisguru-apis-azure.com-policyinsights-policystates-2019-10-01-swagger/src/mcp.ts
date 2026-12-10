import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every policy states operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-policyinsights-policystates-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.PolicyInsights/operations";
const MG_QUERY_PATH =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const MG_SUMMARY_PATH =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_TRIGGER_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation";
const SUB_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_ASSIGNMENT_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_ASSIGNMENT_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_DEFINITION_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_DEFINITION_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_SET_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_SET_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const RG_TRIGGER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation";
const RG_QUERY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const RG_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const RG_ASSIGNMENT_QUERY_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const RG_ASSIGNMENT_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const RESOURCE_QUERY_PATH =
  "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const RESOURCE_SUMMARY_PATH =
  "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, e.g. 2019-10-01");

const topSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Maximum number of records to return ($top)");
const orderBySchema = z
  .string()
  .optional()
  .describe("Ordering expression using OData notation ($orderby)");
const selectSchema = z
  .string()
  .optional()
  .describe("Select expression using OData notation, limiting the returned columns ($select)");
const fromSchema = z
  .string()
  .optional()
  .describe("ISO 8601 timestamp for the start of the queried interval ($from)");
const toSchema = z
  .string()
  .optional()
  .describe("ISO 8601 timestamp for the end of the queried interval ($to)");
const filterSchema = z.string().optional().describe("OData filter expression ($filter)");
const applySchema = z.string().optional().describe("OData apply expression for aggregations ($apply)");
const expandSchema = z
  .string()
  .optional()
  .describe("The $expand query parameter, e.g. policyEvaluationDetails");

const queryShape = {
  top: topSchema,
  orderBy: orderBySchema,
  select: selectSchema,
  from: fromSchema,
  to: toSchema,
  filter: filterSchema,
  apply: applySchema,
};

const summaryShape = {
  top: topSchema,
  from: fromSchema,
  to: toSchema,
  filter: filterSchema,
};

const commonShape = {
  apiVersion: apiVersionSchema,
};

const policyStatesResourceSchema = z
  .enum(["default", "latest"])
  .describe(
    "The virtual resource under PolicyStates: 'latest' for the latest policy state(s), 'default' for all policy state(s)"
  );

const policyStatesSummaryResourceSchema = z
  .enum(["latest"])
  .describe("The virtual resource for summarize; 'latest' is the only allowed value");

const managementGroupsNamespaceSchema = z
  .literal("Microsoft.Management")
  .describe("The namespace for Microsoft Management RP; only 'Microsoft.Management' is allowed");

const managementGroupNameSchema = z.string().min(1).describe("Management group name");

const subscriptionIdSchema = z.string().min(1).describe("Microsoft Azure subscription ID");

const resourceGroupNameSchema = z.string().min(1).describe("Resource group name");

const authorizationNamespaceSchema = z
  .literal("Microsoft.Authorization")
  .describe("The namespace for Microsoft Authorization RP; only 'Microsoft.Authorization' is allowed");

const policyAssignmentNameSchema = z.string().min(1).describe("Policy assignment name");

const policyDefinitionNameSchema = z.string().min(1).describe("Policy definition name");

const policySetDefinitionNameSchema = z.string().min(1).describe("Policy set definition name");

const resourceIdSchema = z
  .string()
  .min(1)
  .describe("Resource ID, e.g. subscriptions/{sub}/resourceGroups/{rg}/providers/{ns}/{type}/{name}");

const operationsSchema = z.object({ ...commonShape }).strict();

const managementGroupQuerySchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
    managementGroupName: managementGroupNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    ...commonShape,
  })
  .strict();

const managementGroupSummarySchema = z
  .object({
    managementGroupsNamespace: managementGroupsNamespaceSchema,
    managementGroupName: managementGroupNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

const subscriptionTriggerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ...commonShape,
  })
  .strict();

const subscriptionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    ...commonShape,
  })
  .strict();

const subscriptionSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

const subscriptionAssignmentQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    ...commonShape,
  })
  .strict();

const subscriptionAssignmentSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

const policyDefinitionQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    ...commonShape,
  })
  .strict();

const policyDefinitionSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

const policySetQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    ...commonShape,
  })
  .strict();

const policySetSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

const resourceGroupTriggerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...commonShape,
  })
  .strict();

const resourceGroupQuerySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    ...commonShape,
  })
  .strict();

const resourceGroupSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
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
    ...commonShape,
  })
  .strict();

const resourceGroupAssignmentSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    authorizationNamespace: authorizationNamespaceSchema,
    policyAssignmentName: policyAssignmentNameSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

const resourceQuerySchema = z
  .object({
    resourceId: resourceIdSchema,
    policyStatesResource: policyStatesResourceSchema,
    ...queryShape,
    expand: expandSchema,
    ...commonShape,
  })
  .strict();

const resourceSummarySchema = z
  .object({
    resourceId: resourceIdSchema,
    policyStatesSummaryResource: policyStatesSummaryResourceSchema,
    ...summaryShape,
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "operations_list",
      description: `Lists available operations with GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(
          operationsSchema,
          input,
          async (parsed: z.infer<typeof operationsSchema>): Promise<OperationsListResults> =>
            client.listOperations(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_management_group",
      description: `Queries policy states for the resources under the management group with POST ${MG_QUERY_PATH}.`,
      method: "POST",
      path: MG_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForManagementGroup",
      inputSchema: managementGroupQuerySchema,
      handler: (input) =>
        run(
          managementGroupQuerySchema,
          input,
          async (parsed: z.infer<typeof managementGroupQuerySchema>): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForManagementGroup(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_management_group",
      description: `Summarizes policy states for the resources under the management group with POST ${MG_SUMMARY_PATH}.`,
      method: "POST",
      path: MG_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForManagementGroup",
      inputSchema: managementGroupSummarySchema,
      handler: (input) =>
        run(
          managementGroupSummarySchema,
          input,
          async (parsed: z.infer<typeof managementGroupSummarySchema>): Promise<SummarizeResults> =>
            client.summarizeForManagementGroup(parsed)
        ),
    },
    {
      name: "policy_states_trigger_subscription_evaluation",
      description: `Triggers a policy evaluation scan for all resources under the subscription with POST ${SUB_TRIGGER_PATH}.`,
      method: "POST",
      path: SUB_TRIGGER_PATH,
      operationId: "PolicyStates_TriggerSubscriptionEvaluation",
      inputSchema: subscriptionTriggerSchema,
      handler: (input) =>
        run(
          subscriptionTriggerSchema,
          input,
          async (parsed: z.infer<typeof subscriptionTriggerSchema>): Promise<void> =>
            client.triggerSubscriptionEvaluation(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription",
      description: `Queries policy states for the resources under the subscription with POST ${SUB_QUERY_PATH}.`,
      method: "POST",
      path: SUB_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForSubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(
          subscriptionQuerySchema,
          input,
          async (parsed: z.infer<typeof subscriptionQuerySchema>): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForSubscription(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_subscription",
      description: `Summarizes policy states for the resources under the subscription with POST ${SUB_SUMMARY_PATH}.`,
      method: "POST",
      path: SUB_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForSubscription",
      inputSchema: subscriptionSummarySchema,
      handler: (input) =>
        run(
          subscriptionSummarySchema,
          input,
          async (parsed: z.infer<typeof subscriptionSummarySchema>): Promise<SummarizeResults> =>
            client.summarizeForSubscription(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_subscription_level_policy_assignment",
      description: `Queries policy states for the subscription level policy assignment with POST ${SUB_ASSIGNMENT_QUERY_PATH}.`,
      method: "POST",
      path: SUB_ASSIGNMENT_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionAssignmentQuerySchema,
      handler: (input) =>
        run(
          subscriptionAssignmentQuerySchema,
          input,
          async (
            parsed: z.infer<typeof subscriptionAssignmentQuerySchema>
          ): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForSubscriptionLevelPolicyAssignment(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_subscription_level_policy_assignment",
      description: `Summarizes policy states for the subscription level policy assignment with POST ${SUB_ASSIGNMENT_SUMMARY_PATH}.`,
      method: "POST",
      path: SUB_ASSIGNMENT_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
      inputSchema: subscriptionAssignmentSummarySchema,
      handler: (input) =>
        run(
          subscriptionAssignmentSummarySchema,
          input,
          async (
            parsed: z.infer<typeof subscriptionAssignmentSummarySchema>
          ): Promise<SummarizeResults> =>
            client.summarizeForSubscriptionLevelPolicyAssignment(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_policy_definition",
      description: `Queries policy states for the subscription level policy definition with POST ${SUB_DEFINITION_QUERY_PATH}.`,
      method: "POST",
      path: SUB_DEFINITION_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
      inputSchema: policyDefinitionQuerySchema,
      handler: (input) =>
        run(
          policyDefinitionQuerySchema,
          input,
          async (parsed: z.infer<typeof policyDefinitionQuerySchema>): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForPolicyDefinition(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_policy_definition",
      description: `Summarizes policy states for the subscription level policy definition with POST ${SUB_DEFINITION_SUMMARY_PATH}.`,
      method: "POST",
      path: SUB_DEFINITION_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForPolicyDefinition",
      inputSchema: policyDefinitionSummarySchema,
      handler: (input) =>
        run(
          policyDefinitionSummarySchema,
          input,
          async (parsed: z.infer<typeof policyDefinitionSummarySchema>): Promise<SummarizeResults> =>
            client.summarizeForPolicyDefinition(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_policy_set_definition",
      description: `Queries policy states for the subscription level policy set definition with POST ${SUB_SET_QUERY_PATH}.`,
      method: "POST",
      path: SUB_SET_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
      inputSchema: policySetQuerySchema,
      handler: (input) =>
        run(
          policySetQuerySchema,
          input,
          async (parsed: z.infer<typeof policySetQuerySchema>): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForPolicySetDefinition(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_policy_set_definition",
      description: `Summarizes policy states for the subscription level policy set definition with POST ${SUB_SET_SUMMARY_PATH}.`,
      method: "POST",
      path: SUB_SET_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForPolicySetDefinition",
      inputSchema: policySetSummarySchema,
      handler: (input) =>
        run(
          policySetSummarySchema,
          input,
          async (parsed: z.infer<typeof policySetSummarySchema>): Promise<SummarizeResults> =>
            client.summarizeForPolicySetDefinition(parsed)
        ),
    },
    {
      name: "policy_states_trigger_resource_group_evaluation",
      description: `Triggers a policy evaluation scan for all resources under the resource group with POST ${RG_TRIGGER_PATH}.`,
      method: "POST",
      path: RG_TRIGGER_PATH,
      operationId: "PolicyStates_TriggerResourceGroupEvaluation",
      inputSchema: resourceGroupTriggerSchema,
      handler: (input) =>
        run(
          resourceGroupTriggerSchema,
          input,
          async (parsed: z.infer<typeof resourceGroupTriggerSchema>): Promise<void> =>
            client.triggerResourceGroupEvaluation(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group",
      description: `Queries policy states for the resources under the resource group with POST ${RG_QUERY_PATH}.`,
      method: "POST",
      path: RG_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(
          resourceGroupQuerySchema,
          input,
          async (parsed: z.infer<typeof resourceGroupQuerySchema>): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResourceGroup(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_resource_group",
      description: `Summarizes policy states for the resources under the resource group with POST ${RG_SUMMARY_PATH}.`,
      method: "POST",
      path: RG_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForResourceGroup",
      inputSchema: resourceGroupSummarySchema,
      handler: (input) =>
        run(
          resourceGroupSummarySchema,
          input,
          async (parsed: z.infer<typeof resourceGroupSummarySchema>): Promise<SummarizeResults> =>
            client.summarizeForResourceGroup(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource_group_level_policy_assignment",
      description: `Queries policy states for the resource group level policy assignment with POST ${RG_ASSIGNMENT_QUERY_PATH}.`,
      method: "POST",
      path: RG_ASSIGNMENT_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupAssignmentQuerySchema,
      handler: (input) =>
        run(
          resourceGroupAssignmentQuerySchema,
          input,
          async (
            parsed: z.infer<typeof resourceGroupAssignmentQuerySchema>
          ): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResourceGroupLevelPolicyAssignment(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_resource_group_level_policy_assignment",
      description: `Summarizes policy states for the resource group level policy assignment with POST ${RG_ASSIGNMENT_SUMMARY_PATH}.`,
      method: "POST",
      path: RG_ASSIGNMENT_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
      inputSchema: resourceGroupAssignmentSummarySchema,
      handler: (input) =>
        run(
          resourceGroupAssignmentSummarySchema,
          input,
          async (
            parsed: z.infer<typeof resourceGroupAssignmentSummarySchema>
          ): Promise<SummarizeResults> =>
            client.summarizeForResourceGroupLevelPolicyAssignment(parsed)
        ),
    },
    {
      name: "policy_states_list_query_results_for_resource",
      description: `Queries policy states for the resource with POST ${RESOURCE_QUERY_PATH}.`,
      method: "POST",
      path: RESOURCE_QUERY_PATH,
      operationId: "PolicyStates_ListQueryResultsForResource",
      inputSchema: resourceQuerySchema,
      handler: (input) =>
        run(
          resourceQuerySchema,
          input,
          async (parsed: z.infer<typeof resourceQuerySchema>): Promise<PolicyStatesQueryResults> =>
            client.listQueryResultsForResource(parsed)
        ),
    },
    {
      name: "policy_states_summarize_for_resource",
      description: `Summarizes policy states for the resource with POST ${RESOURCE_SUMMARY_PATH}.`,
      method: "POST",
      path: RESOURCE_SUMMARY_PATH,
      operationId: "PolicyStates_SummarizeForResource",
      inputSchema: resourceSummarySchema,
      handler: (input) =>
        run(
          resourceSummarySchema,
          input,
          async (parsed: z.infer<typeof resourceSummarySchema>): Promise<SummarizeResults> =>
            client.summarizeForResource(parsed)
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

export type { ClientOptions };
