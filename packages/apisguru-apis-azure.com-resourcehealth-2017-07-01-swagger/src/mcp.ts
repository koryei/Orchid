import { z } from "zod";
import { ResourceHealthClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const resourceUri = z
  .string()
  .min(1)
  .describe(
    "The fully qualified Azure Resource Manager identifier of the resource, including its resource name and resource type."
  );
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("The $filter OData query option to apply on the operation.");
const expand = z
  .string()
  .min(1)
  .optional()
  .describe("Setting $expand=recommendedactions in the url query expands the recommendedactions in the response.");

export const EmergingIssuesListInput = z.object({}).strict();

export const EmergingIssuesGetInput = z
  .object({
    issueName: z
      .string()
      .min(1)
      .describe("The name of the emerging issue. The documented value is \"default\"."),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();

export const AvailabilityStatusesListBySubscriptionIdInput = z
  .object({ subscriptionId, filter, expand })
  .strict();

export const AvailabilityStatusesListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName, filter, expand })
  .strict();

export const AvailabilityStatusesListInput = z.object({ resourceUri, filter, expand }).strict();

export const AvailabilityStatusesGetByResourceInput = z.object({ resourceUri, filter, expand }).strict();

export const ChildAvailabilityStatusesListInput = z.object({ resourceUri, filter, expand }).strict();

export const ChildAvailabilityStatusesGetByResourceInput = z.object({ resourceUri, filter, expand }).strict();

export const ChildResourcesListInput = z.object({ resourceUri, filter, expand }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ResourceHealthClient(options);
  return [
    {
      name: "resourcehealth_emerging_issues_list",
      description: "Lists Azure services' emerging issues.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/emergingIssues",
      operationId: "EmergingIssues_List",
      inputSchema: EmergingIssuesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        EmergingIssuesListInput.parse(input);
        return client.listEmergingIssues();
      },
    },
    {
      name: "resourcehealth_emerging_issues_get",
      description: "Gets Azure services' emerging issues for a single issue name.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/emergingIssues/{issueName}",
      operationId: "EmergingIssues_Get",
      inputSchema: EmergingIssuesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EmergingIssuesGetInput.parse(input);
        return client.getEmergingIssue(parsed);
      },
    },
    {
      name: "resourcehealth_operations_list",
      description: "Lists available operations for the resourcehealth resource provider.",
      method: "GET",
      path: "/providers/Microsoft.ResourceHealth/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "resourcehealth_availability_statuses_list_by_subscription",
      description: "Lists the current availability status for all the resources in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_ListBySubscriptionId",
      inputSchema: AvailabilityStatusesListBySubscriptionIdInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AvailabilityStatusesListBySubscriptionIdInput.parse(input);
        return client.listBySubscriptionId(parsed);
      },
    },
    {
      name: "resourcehealth_availability_statuses_list_by_resource_group",
      description: "Lists the current availability status for all the resources in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_ListByResourceGroup",
      inputSchema: AvailabilityStatusesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AvailabilityStatusesListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "resourcehealth_availability_statuses_list",
      description: "Lists all historical availability transitions and impacting events for a single resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      operationId: "AvailabilityStatuses_List",
      inputSchema: AvailabilityStatusesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AvailabilityStatusesListInput.parse(input);
        return client.listAvailabilityStatuses(parsed);
      },
    },
    {
      name: "resourcehealth_availability_statuses_get_by_resource",
      description: "Gets the current availability status for a single resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
      operationId: "AvailabilityStatuses_GetByResource",
      inputSchema: AvailabilityStatusesGetByResourceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AvailabilityStatusesGetByResourceInput.parse(input);
        return client.getByResource(parsed);
      },
    },
    {
      name: "resourcehealth_child_availability_statuses_list",
      description: "Lists the historical availability statuses for a single child resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses",
      operationId: "ChildAvailabilityStatuses_List",
      inputSchema: ChildAvailabilityStatusesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ChildAvailabilityStatusesListInput.parse(input);
        return client.listChildAvailabilityStatuses(parsed);
      },
    },
    {
      name: "resourcehealth_child_availability_statuses_get_by_resource",
      description: "Gets the current availability status for a single child resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current",
      operationId: "ChildAvailabilityStatuses_GetByResource",
      inputSchema: ChildAvailabilityStatusesGetByResourceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ChildAvailabilityStatusesGetByResourceInput.parse(input);
        return client.getChildByResource(parsed);
      },
    },
    {
      name: "resourcehealth_child_resources_list",
      description: "Lists all the children and their current health status for a parent resource.",
      method: "GET",
      path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childResources",
      operationId: "ChildResources_List",
      inputSchema: ChildResourcesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ChildResourcesListInput.parse(input);
        return client.listChildResources(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
