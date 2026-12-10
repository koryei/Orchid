import { z } from "zod";
import { SecurityAlertsClient, type ClientOptions } from "./client.js";

const subscriptionId = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "subscriptionId must be a GUID such as 20ff7fc3-e762-44dd-bd96-b71116dcdc23"
  )
  .describe("Azure subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");
const ascLocation = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription. Can be retrieved from Get locations.");
const alertName = z.string().min(1).describe("Name of the alert object.");
const filter = z.string().min(1).optional().describe("OData filter. Optional.");
const select = z.string().min(1).optional().describe("OData select. Optional.");
const expand = z.string().min(1).optional().describe("OData expand. Optional.");

const odata = { filter, select, expand };

export const AlertsListInput = z.object({ subscriptionId, ...odata }).strict();
export const AlertsListSubscriptionLevelAlertsByRegionInput = z
  .object({ subscriptionId, ascLocation, ...odata })
  .strict();
export const AlertsGetSubscriptionLevelAlertInput = z
  .object({ subscriptionId, ascLocation, alertName, ...odata })
  .strict();
export const AlertsUpdateSubscriptionLevelAlertStateToDismissInput = z
  .object({ subscriptionId, ascLocation, alertName })
  .strict();
export const AlertsUpdateSubscriptionLevelAlertStateToReactivateInput = z
  .object({ subscriptionId, ascLocation, alertName })
  .strict();
export const AlertsListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName, ...odata })
  .strict();
export const AlertsListResourceGroupLevelAlertsByRegionInput = z
  .object({ subscriptionId, resourceGroupName, ascLocation, ...odata })
  .strict();
export const AlertsGetResourceGroupLevelAlertsInput = z
  .object({ subscriptionId, resourceGroupName, ascLocation, alertName, ...odata })
  .strict();
export const AlertsUpdateResourceGroupLevelAlertStateToDismissInput = z
  .object({ subscriptionId, resourceGroupName, ascLocation, alertName })
  .strict();
export const AlertsUpdateResourceGroupLevelAlertStateToReactivateInput = z
  .object({ subscriptionId, resourceGroupName, ascLocation, alertName })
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

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new SecurityAlertsClient(options);
  return [
    {
      name: "security_alerts_list",
      description: "List all the alerts that are associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts",
      operationId: "Alerts_List",
      inputSchema: AlertsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsListInput.parse(input);
        return client.listAlerts(parsed);
      },
    },
    {
      name: "security_alerts_list_subscription_level_by_region",
      description:
        "List all the alerts that are associated with the subscription that are stored in a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      operationId: "Alerts_ListSubscriptionLevelAlertsByRegion",
      inputSchema: AlertsListSubscriptionLevelAlertsByRegionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsListSubscriptionLevelAlertsByRegionInput.parse(input);
        return client.listSubscriptionAlertsByRegion(parsed);
      },
    },
    {
      name: "security_alerts_get_subscription_level_alert",
      description: "Get an alert that is associated with a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      operationId: "Alerts_GetSubscriptionLevelAlert",
      inputSchema: AlertsGetSubscriptionLevelAlertInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsGetSubscriptionLevelAlertInput.parse(input);
        return client.getSubscriptionAlert(parsed);
      },
    },
    {
      name: "security_alerts_dismiss_subscription_level_alert",
      description: "Update the subscription level alert's state to dismissed.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
      operationId: "Alerts_UpdateSubscriptionLevelAlertStateToDismiss",
      inputSchema: AlertsUpdateSubscriptionLevelAlertStateToDismissInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsUpdateSubscriptionLevelAlertStateToDismissInput.parse(input);
        await client.dismissSubscriptionAlert(parsed);
        return { dismissed: true };
      },
    },
    {
      name: "security_alerts_reactivate_subscription_level_alert",
      description: "Update the subscription level alert's state to reactivated.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
      operationId: "Alerts_UpdateSubscriptionLevelAlertStateToReactivate",
      inputSchema: AlertsUpdateSubscriptionLevelAlertStateToReactivateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsUpdateSubscriptionLevelAlertStateToReactivateInput.parse(input);
        await client.reactivateSubscriptionAlert(parsed);
        return { reactivated: true };
      },
    },
    {
      name: "security_alerts_list_by_resource_group",
      description: "List all the alerts that are associated with the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
      operationId: "Alerts_ListByResourceGroup",
      inputSchema: AlertsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsListByResourceGroupInput.parse(input);
        return client.listAlertsByResourceGroup(parsed);
      },
    },
    {
      name: "security_alerts_list_resource_group_level_by_region",
      description:
        "List all the alerts that are associated with the resource group that are stored in a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      operationId: "Alerts_ListResourceGroupLevelAlertsByRegion",
      inputSchema: AlertsListResourceGroupLevelAlertsByRegionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsListResourceGroupLevelAlertsByRegionInput.parse(input);
        return client.listResourceGroupAlertsByRegion(parsed);
      },
    },
    {
      name: "security_alerts_get_resource_group_level_alert",
      description: "Get an alert that is associated with a resource group or a resource in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      operationId: "Alerts_GetResourceGroupLevelAlerts",
      inputSchema: AlertsGetResourceGroupLevelAlertsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsGetResourceGroupLevelAlertsInput.parse(input);
        return client.getResourceGroupAlert(parsed);
      },
    },
    {
      name: "security_alerts_dismiss_resource_group_level_alert",
      description: "Update the resource group level alert's state to dismissed.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
      operationId: "Alerts_UpdateResourceGroupLevelAlertStateToDismiss",
      inputSchema: AlertsUpdateResourceGroupLevelAlertStateToDismissInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsUpdateResourceGroupLevelAlertStateToDismissInput.parse(input);
        await client.dismissResourceGroupAlert(parsed);
        return { dismissed: true };
      },
    },
    {
      name: "security_alerts_reactivate_resource_group_level_alert",
      description: "Update the resource group level alert's state to reactivated.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
      operationId: "Alerts_UpdateResourceGroupLevelAlertStateToReactivate",
      inputSchema: AlertsUpdateResourceGroupLevelAlertStateToReactivateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AlertsUpdateResourceGroupLevelAlertStateToReactivateInput.parse(input);
        await client.reactivateResourceGroupAlert(parsed);
        return { reactivated: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
