import { z } from "zod";
import { PolicyEventsClient, type ClientOptions, type QueryOptions } from "./client.js";

const policyEventsResource = z
  .literal("default")
  .describe('The name of the virtual resource under PolicyEvents resource type; only "default" is allowed.');

const queryOptions = {
  top: z.number().int().min(0).optional().describe("Maximum number of records to return."),
  orderBy: z
    .string()
    .min(1)
    .optional()
    .describe('Ordering expression using OData notation, e.g. "Timestamp desc, PolicyAssignmentId asc".'),
  select: z
    .string()
    .min(1)
    .optional()
    .describe('Select expression using OData notation, e.g. "PolicyAssignmentId, ResourceId".'),
  from: z
    .string()
    .min(1)
    .optional()
    .describe("ISO 8601 timestamp specifying the start time of the interval to query."),
  to: z
    .string()
    .min(1)
    .optional()
    .describe("ISO 8601 timestamp specifying the end time of the interval to query."),
  filter: z.string().min(1).optional().describe("OData filter expression."),
  apply: z.string().min(1).optional().describe("OData apply expression for aggregations."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("API version to use with the client requests; defaults to 2017-12-12-preview."),
};

const subscriptionId = z.string().min(1).describe("Microsoft Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("Resource group name.");
const policyAssignmentName = z.string().min(1).describe("Policy assignment name.");
const policyDefinitionName = z.string().min(1).describe("Policy definition name.");
const policySetDefinitionName = z.string().min(1).describe("Policy set definition name.");
const managementGroupName = z.string().min(1).describe("Management group name.");
const resourceId = z
  .string()
  .min(1)
  .describe("Resource ID, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/{ns}/{type}/{name}.");
const scope = z
  .string()
  .min(1)
  .describe("A valid scope: management group, subscription, resource group, or resource ID.");

export const ManagementGroupQueryInput = z
  .object({ managementGroupName, policyEventsResource, ...queryOptions })
  .strict();

export const SubscriptionQueryInput = z
  .object({ subscriptionId, policyEventsResource, ...queryOptions })
  .strict();

export const SubscriptionLevelPolicyAssignmentQueryInput = z
  .object({ subscriptionId, policyAssignmentName, policyEventsResource, ...queryOptions })
  .strict();

export const PolicyDefinitionQueryInput = z
  .object({ subscriptionId, policyDefinitionName, policyEventsResource, ...queryOptions })
  .strict();

export const PolicySetDefinitionQueryInput = z
  .object({ subscriptionId, policySetDefinitionName, policyEventsResource, ...queryOptions })
  .strict();

export const ResourceGroupQueryInput = z
  .object({ subscriptionId, resourceGroupName, policyEventsResource, ...queryOptions })
  .strict();

export const ResourceGroupLevelPolicyAssignmentQueryInput = z
  .object({ subscriptionId, resourceGroupName, policyAssignmentName, policyEventsResource, ...queryOptions })
  .strict();

export const ResourceQueryInput = z.object({ resourceId, policyEventsResource, ...queryOptions }).strict();

export const MetadataInput = z
  .object({
    scope,
    apiVersion: queryOptions.apiVersion,
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function queryOf(input: QueryOptions): QueryOptions {
  const out: QueryOptions = {};
  if (input.top !== undefined) out.top = input.top;
  if (input.orderBy !== undefined) out.orderBy = input.orderBy;
  if (input.select !== undefined) out.select = input.select;
  if (input.from !== undefined) out.from = input.from;
  if (input.to !== undefined) out.to = input.to;
  if (input.filter !== undefined) out.filter = input.filter;
  if (input.apply !== undefined) out.apply = input.apply;
  return out;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new PolicyEventsClient(options);
  return [
    {
      name: "policy_events_management_group_query",
      description: "Queries policy events for the resources under the management group.",
      method: "POST",
      path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForManagementGroup",
      inputSchema: ManagementGroupQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagementGroupQueryInput.parse(input);
        return client.listQueryResultsForManagementGroup({
          managementGroupName: parsed.managementGroupName,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_subscription_query",
      description: "Queries policy events for the resources under the subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForSubscription",
      inputSchema: SubscriptionQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionQueryInput.parse(input);
        return client.listQueryResultsForSubscription({
          subscriptionId: parsed.subscriptionId,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_subscription_level_policy_assignment_query",
      description: "Queries policy events for the subscription level policy assignment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForSubscriptionLevelPolicyAssignment",
      inputSchema: SubscriptionLevelPolicyAssignmentQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionLevelPolicyAssignmentQueryInput.parse(input);
        return client.listQueryResultsForSubscriptionLevelPolicyAssignment({
          subscriptionId: parsed.subscriptionId,
          policyAssignmentName: parsed.policyAssignmentName,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_policy_definition_query",
      description: "Queries policy events for the subscription level policy definition.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForPolicyDefinition",
      inputSchema: PolicyDefinitionQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PolicyDefinitionQueryInput.parse(input);
        return client.listQueryResultsForPolicyDefinition({
          subscriptionId: parsed.subscriptionId,
          policyDefinitionName: parsed.policyDefinitionName,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_policy_set_definition_query",
      description: "Queries policy events for the subscription level policy set definition.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForPolicySetDefinition",
      inputSchema: PolicySetDefinitionQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PolicySetDefinitionQueryInput.parse(input);
        return client.listQueryResultsForPolicySetDefinition({
          subscriptionId: parsed.subscriptionId,
          policySetDefinitionName: parsed.policySetDefinitionName,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_resource_group_query",
      description: "Queries policy events for the resources under the resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResourceGroup",
      inputSchema: ResourceGroupQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupQueryInput.parse(input);
        return client.listQueryResultsForResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_resource_group_level_policy_assignment_query",
      description: "Queries policy events for the resource group level policy assignment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResourceGroupLevelPolicyAssignment",
      inputSchema: ResourceGroupLevelPolicyAssignmentQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupLevelPolicyAssignmentQueryInput.parse(input);
        return client.listQueryResultsForResourceGroupLevelPolicyAssignment({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          policyAssignmentName: parsed.policyAssignmentName,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_resource_query",
      description: "Queries policy events for the resource.",
      method: "POST",
      path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
      operationId: "PolicyEvents_ListQueryResultsForResource",
      inputSchema: ResourceQueryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceQueryInput.parse(input);
        return client.listQueryResultsForResource({
          resourceId: parsed.resourceId,
          policyEventsResource: parsed.policyEventsResource,
          ...queryOf(parsed),
        });
      },
    },
    {
      name: "policy_events_metadata",
      description: "Gets the OData metadata XML document for policy events.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata",
      operationId: "PolicyEvents_GetMetadata",
      inputSchema: MetadataInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MetadataInput.parse(input);
        const document = await client.getMetadata({ scope: parsed.scope, apiVersion: parsed.apiVersion });
        return { metadata: document ?? "" };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
