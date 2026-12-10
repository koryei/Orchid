import { z } from "zod";
import { PolicyStatesClient, type ClientOptions } from "./client.js";

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version to use with the client requests; defaults to 2018-04-04 at the client level.");

const queryable = {
  top: z.number().int().min(0).optional().describe("Maximum number of records to return."),
  orderBy: z
    .string()
    .min(1)
    .optional()
    .describe("Ordering expression using OData notation, e.g. \"PolicyAssignmentId, ResourceId asc\"."),
  select: z
    .string()
    .min(1)
    .optional()
    .describe("Select expression using OData notation limiting the columns on each record."),
  from: z.string().min(1).optional().describe("ISO 8601 timestamp specifying the start of the query interval."),
  to: z.string().min(1).optional().describe("ISO 8601 timestamp specifying the end of the query interval."),
  filter: z.string().min(1).optional().describe("OData filter expression."),
  apply: z.string().min(1).optional().describe("OData apply expression for aggregations."),
};

const summarizable = {
  top: queryable.top,
  from: queryable.from,
  to: queryable.to,
  filter: queryable.filter,
};

const policyStatesResource = z
  .enum(["default", "latest"])
  .optional()
  .describe(
    "The virtual resource under PolicyStates: 'latest' for the latest policy states, 'default' for all policy states."
  );

const policyStatesSummaryResource = z
  .enum(["latest"])
  .optional()
  .describe("The virtual resource under PolicyStates for the summarize action; only 'latest' is allowed.");

const managementGroupsNamespace = z
  .string()
  .min(1)
  .optional()
  .describe("The namespace for Microsoft Management RP; defaults to Microsoft.Management.");
const managementGroupName = z.string().min(1).describe("Management group name.");
const subscriptionId = z.string().min(1).describe("Microsoft Azure subscription ID.");
const authorizationNamespace = z
  .string()
  .min(1)
  .optional()
  .describe("The namespace for Microsoft Authorization RP; defaults to Microsoft.Authorization.");
const policyAssignmentName = z.string().min(1).describe("Policy assignment name.");
const policyDefinitionName = z.string().min(1).describe("Policy definition name.");
const policySetDefinitionName = z.string().min(1).describe("Policy set definition name.");
const resourceGroupName = z.string().min(1).describe("Resource group name.");
const resourceId = z.string().min(1).describe("Resource ID, without the leading slash.");
const scope = z
  .string()
  .min(1)
  .describe("A valid scope: management group, subscription, resource group, or resource ID.");

const managementGroupBase = { managementGroupsNamespace, managementGroupName };
const subscriptionBase = { subscriptionId };
const subscriptionPolicyAssignmentBase = { subscriptionId, authorizationNamespace, policyAssignmentName };
const subscriptionPolicyDefinitionBase = { subscriptionId, authorizationNamespace, policyDefinitionName };
const subscriptionPolicySetBase = { subscriptionId, authorizationNamespace, policySetDefinitionName };
const resourceGroupBase = { subscriptionId, resourceGroupName };
const resourceGroupPolicyAssignmentBase = {
  subscriptionId,
  resourceGroupName,
  authorizationNamespace,
  policyAssignmentName,
};
const resourceBase = { resourceId };

export const OperationsListInput = z.object({}).strict();

export const ManagementGroupQueryInput = z
  .object({ ...managementGroupBase, ...queryable, policyStatesResource })
  .strict();
export const ManagementGroupSummarizeInput = z
  .object({ ...managementGroupBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const SubscriptionQueryInput = z.object({ ...subscriptionBase, ...queryable, policyStatesResource }).strict();
export const SubscriptionSummarizeInput = z
  .object({ ...subscriptionBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const SubscriptionPolicyAssignmentQueryInput = z
  .object({ ...subscriptionPolicyAssignmentBase, ...queryable, policyStatesResource })
  .strict();
export const SubscriptionPolicyAssignmentSummarizeInput = z
  .object({ ...subscriptionPolicyAssignmentBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const PolicyDefinitionQueryInput = z
  .object({ ...subscriptionPolicyDefinitionBase, ...queryable, policyStatesResource })
  .strict();
export const PolicyDefinitionSummarizeInput = z
  .object({ ...subscriptionPolicyDefinitionBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const PolicySetDefinitionQueryInput = z
  .object({ ...subscriptionPolicySetBase, ...queryable, policyStatesResource })
  .strict();
export const PolicySetDefinitionSummarizeInput = z
  .object({ ...subscriptionPolicySetBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const ResourceGroupQueryInput = z
  .object({ ...resourceGroupBase, ...queryable, policyStatesResource })
  .strict();
export const ResourceGroupSummarizeInput = z
  .object({ ...resourceGroupBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const ResourceGroupPolicyAssignmentQueryInput = z
  .object({ ...resourceGroupPolicyAssignmentBase, ...queryable, policyStatesResource })
  .strict();
export const ResourceGroupPolicyAssignmentSummarizeInput = z
  .object({ ...resourceGroupPolicyAssignmentBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const ResourceQueryInput = z.object({ ...resourceBase, ...queryable, policyStatesResource }).strict();
export const ResourceSummarizeInput = z
  .object({ ...resourceBase, ...summarizable, policyStatesSummaryResource })
  .strict();

export const MetadataInput = z.object({ scope, apiVersion }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const POLICY_STATES = "/providers/Microsoft.PolicyInsights/policyStates";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new PolicyStatesClient(options);
  return [
    {
      name: "policyinsights_operations_list",
      description: "Lists available Policy Insights operations.",
      method: "GET",
      path: "/providers/Microsoft.PolicyInsights/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "policy_states_management_group_query_results",
      description: "Queries policy states for the resources under the management group.",
      method: "POST",
      path: `/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForManagementGroup",
      inputSchema: ManagementGroupQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagementGroupQueryInput.parse(input);
        return client.listQueryResultsForManagementGroup(parsed);
      },
    },
    {
      name: "policy_states_management_group_summarize",
      description: "Summarizes policy states for the resources under the management group.",
      method: "POST",
      path: `/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForManagementGroup",
      inputSchema: ManagementGroupSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagementGroupSummarizeInput.parse(input);
        return client.summarizeForManagementGroup(parsed);
      },
    },
    {
      name: "policy_states_subscription_query_results",
      description: "Queries policy states for the resources under the subscription.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForSubscription",
      inputSchema: SubscriptionQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionQueryInput.parse(input);
        return client.listQueryResultsForSubscription(parsed);
      },
    },
    {
      name: "policy_states_subscription_summarize",
      description: "Summarizes policy states for the resources under the subscription.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForSubscription",
      inputSchema: SubscriptionSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionSummarizeInput.parse(input);
        return client.summarizeForSubscription(parsed);
      },
    },
    {
      name: "policy_states_subscription_policy_assignment_query_results",
      description: "Queries policy states for the subscription level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
      inputSchema: SubscriptionPolicyAssignmentQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionPolicyAssignmentQueryInput.parse(input);
        return client.listQueryResultsForSubscriptionLevelPolicyAssignment(parsed);
      },
    },
    {
      name: "policy_states_subscription_policy_assignment_summarize",
      description: "Summarizes policy states for the subscription level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
      inputSchema: SubscriptionPolicyAssignmentSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionPolicyAssignmentSummarizeInput.parse(input);
        return client.summarizeForSubscriptionLevelPolicyAssignment(parsed);
      },
    },
    {
      name: "policy_states_policy_definition_query_results",
      description: "Queries policy states for the subscription level policy definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
      inputSchema: PolicyDefinitionQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PolicyDefinitionQueryInput.parse(input);
        return client.listQueryResultsForPolicyDefinition(parsed);
      },
    },
    {
      name: "policy_states_policy_definition_summarize",
      description: "Summarizes policy states for the subscription level policy definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForPolicyDefinition",
      inputSchema: PolicyDefinitionSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PolicyDefinitionSummarizeInput.parse(input);
        return client.summarizeForPolicyDefinition(parsed);
      },
    },
    {
      name: "policy_states_policy_set_definition_query_results",
      description: "Queries policy states for the subscription level policy set definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
      inputSchema: PolicySetDefinitionQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PolicySetDefinitionQueryInput.parse(input);
        return client.listQueryResultsForPolicySetDefinition(parsed);
      },
    },
    {
      name: "policy_states_policy_set_definition_summarize",
      description: "Summarizes policy states for the subscription level policy set definition.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForPolicySetDefinition",
      inputSchema: PolicySetDefinitionSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PolicySetDefinitionSummarizeInput.parse(input);
        return client.summarizeForPolicySetDefinition(parsed);
      },
    },
    {
      name: "policy_states_resource_group_query_results",
      description: "Queries policy states for the resources under the resource group.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForResourceGroup",
      inputSchema: ResourceGroupQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupQueryInput.parse(input);
        return client.listQueryResultsForResourceGroup(parsed);
      },
    },
    {
      name: "policy_states_resource_group_summarize",
      description: "Summarizes policy states for the resources under the resource group.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForResourceGroup",
      inputSchema: ResourceGroupSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupSummarizeInput.parse(input);
        return client.summarizeForResourceGroup(parsed);
      },
    },
    {
      name: "policy_states_resource_group_policy_assignment_query_results",
      description: "Queries policy states for the resource group level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
      inputSchema: ResourceGroupPolicyAssignmentQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupPolicyAssignmentQueryInput.parse(input);
        return client.listQueryResultsForResourceGroupLevelPolicyAssignment(parsed);
      },
    },
    {
      name: "policy_states_resource_group_policy_assignment_summarize",
      description: "Summarizes policy states for the resource group level policy assignment.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
      inputSchema: ResourceGroupPolicyAssignmentSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupPolicyAssignmentSummarizeInput.parse(input);
        return client.summarizeForResourceGroupLevelPolicyAssignment(parsed);
      },
    },
    {
      name: "policy_states_resource_query_results",
      description: "Queries policy states for the resource.",
      method: "POST",
      path: `/{resourceId}${POLICY_STATES}/{policyStatesResource}/queryResults`,
      operationId: "PolicyStates_ListQueryResultsForResource",
      inputSchema: ResourceQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceQueryInput.parse(input);
        return client.listQueryResultsForResource(parsed);
      },
    },
    {
      name: "policy_states_resource_summarize",
      description: "Summarizes policy states for the resource.",
      method: "POST",
      path: `/{resourceId}${POLICY_STATES}/{policyStatesSummaryResource}/summarize`,
      operationId: "PolicyStates_SummarizeForResource",
      inputSchema: ResourceSummarizeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceSummarizeInput.parse(input);
        return client.summarizeForResource(parsed);
      },
    },
    {
      name: "policy_states_metadata_get",
      description: "Gets the OData metadata XML document for a scope.",
      method: "GET",
      path: `/{scope}${POLICY_STATES}/$metadata`,
      operationId: "PolicyStates_GetMetadata",
      inputSchema: MetadataInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MetadataInput.parse(input);
        const document = await client.getMetadata({ scope: parsed.scope });
        return { metadata: document };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
