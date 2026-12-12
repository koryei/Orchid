import {
  createTools,
  type McpTool,
  type McpToolClient,
  type McpToolResult,
  type McpTextContent,
  type ToolDocs,
  type ToolRow,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-10-01-swagger/mcp-tools";
import { OrchidClient, SDK_ENDPOINTS } from "./client";

export type { McpTextContent, McpTool, McpToolResult };

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: McpTool["inputSchema"] }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-10-01-swagger";
const SERVER_VERSION = "2018-10-01";

const DOCS: ToolDocs = {
  params: {
    billingAccountId: "Billing account ID.",
    billingProfileId: "Billing profile ID.",
    departmentId: "Department ID.",
    enrollmentAccountId: "Enrollment account ID.",
    billingPeriodName: "Billing period name, e.g. 201804.",
    managementGroupId: "Azure management group ID.",
    subscriptionId: "Azure subscription ID.",
    resourceGroupName: "Azure resource group name.",
    budgetName: "Budget name.",
    reservationOrderId: "Reservation order ID.",
    reservationId: "Reservation ID.",
  },
  queries: {
    $filter: "OData filter expression supported by the operation.",
    $top: "Limits results to the most recent N records (1-1000).",
    $skiptoken: "Continuation token taken from a previous nextLink.",
    $expand: "Expands properties/additionalProperties or properties/meterDetails.",
    $apply: "OData apply expression aggregating usageDetails by tags or tag and usage start.",
    grain: "Grain of the reservation data: daily or monthly.",
  },
};

const FILTER = ["$filter"] as const;
const MARKET_QUERY = ["$filter", "$top", "$skiptoken"] as const;
const USAGE_QUERY = ["$expand", "$filter", "$apply", "$skiptoken", "$top"] as const;

const TOOL_ROWS: readonly ToolRow[] = [
  { operationId: "Tenants_Get", description: "Gets tenant properties for a billing profile of a billing account." },
  { operationId: "Charges_ListForBillingPeriodByDepartment", description: "Lists the charges of a department for one billing period as a charge summary.", query: FILTER },
  { operationId: "Charges_ListByDepartment", description: "Lists the charges of a department for the current billing period.", query: FILTER },
  { operationId: "Charges_ListForBillingPeriodByEnrollmentAccount", description: "Lists the charges of an enrollment account for one billing period.", query: FILTER },
  { operationId: "Charges_ListByEnrollmentAccount", description: "Lists the charges of an enrollment account for the current billing period.", query: FILTER },
  { operationId: "Balances_GetForBillingPeriodByBillingAccount", description: "Gets the balance of a billing account for a given billing period." },
  { operationId: "Marketplaces_ListForBillingPeriodByBillingAccount", description: "Lists marketplace records of a billing account for a billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListForBillingPeriodByBillingAccount", description: "Lists usage details of a billing account for a billing period.", query: USAGE_QUERY },
  { operationId: "Balances_GetByBillingAccount", description: "Gets the balance of a billing account for the current billing period." },
  { operationId: "Marketplaces_ListByBillingAccount", description: "Lists marketplace records of a billing account for the current billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListByBillingAccount", description: "Lists usage details of a billing account for the current billing period.", query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"] },
  { operationId: "Marketplaces_ListForBillingPeriodByDepartment", description: "Lists marketplace records of a department for a billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListForBillingPeriodByDepartment", description: "Lists usage details of a department for a billing period.", query: USAGE_QUERY },
  { operationId: "Marketplaces_ListByDepartment", description: "Lists marketplace records of a department for the current billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListByDepartment", description: "Lists usage details of a department for the current billing period.", query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"] },
  { operationId: "Marketplaces_ListForBillingPeriodByEnrollmentAccount", description: "Lists marketplace records of an enrollment account for a billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount", description: "Lists usage details of an enrollment account for a billing period.", query: USAGE_QUERY },
  { operationId: "Marketplaces_ListByEnrollmentAccount", description: "Lists marketplace records of an enrollment account for the current billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListByEnrollmentAccount", description: "Lists usage details of an enrollment account for the current billing period.", query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"] },
  { operationId: "ReservationsDetails_ListByReservationOrder", description: "Lists reservation details of a reservation order filtered by usage date range.", query: FILTER, requiredQuery: FILTER },
  { operationId: "ReservationsSummaries_ListByReservationOrder", description: "Lists reservation summaries of a reservation order at daily or monthly grain.", query: ["grain", "$filter"], requiredQuery: ["grain"] },
  { operationId: "ReservationsDetails_ListByReservationOrderAndReservation", description: "Lists reservation details of one reservation filtered by usage date range.", query: FILTER, requiredQuery: FILTER },
  { operationId: "ReservationsSummaries_ListByReservationOrderAndReservation", description: "Lists reservation summaries of one reservation at daily or monthly grain.", query: ["grain", "$filter"], requiredQuery: ["grain"] },
  { operationId: "Operations_List", description: "Lists all available Microsoft Consumption REST API operations." },
  { operationId: "Tags_Get", description: "Gets all available tag keys for a billing account." },
  { operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup", description: "Provides the aggregate cost of a management group and its children for a billing period." },
  { operationId: "Marketplaces_ListForBillingPeriodByManagementGroup", description: "Lists marketplace records of a management group for a billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListForBillingPeriodByManagementGroup", description: "Lists usage details of a management group for a billing period.", query: USAGE_QUERY },
  { operationId: "AggregatedCost_GetByManagementGroup", description: "Provides the aggregate cost of a management group and its children for the current billing period.", query: FILTER },
  { operationId: "Marketplaces_ListByManagementGroup", description: "Lists marketplace records of a management group for the current billing period.", query: MARKET_QUERY },
  { operationId: "UsageDetails_ListByManagementGroup", description: "Lists usage details of a management group for the current billing period.", query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"] },
  { operationId: "Marketplaces_ListByBillingPeriod", description: "Lists marketplace records of a subscription for a billing period.", query: MARKET_QUERY },
  { operationId: "PriceSheet_GetByBillingPeriod", description: "Gets the price sheet of a subscription for a billing period.", query: ["$expand", "$skiptoken", "$top"] },
  { operationId: "UsageDetails_ListByBillingPeriod", description: "Lists usage details of a subscription for a billing period.", query: USAGE_QUERY },
  { operationId: "Budgets_List", description: "Lists all budgets of a subscription." },
  { operationId: "Budgets_Delete", description: "Deletes a subscription budget by name." },
  { operationId: "Budgets_Get", description: "Gets a subscription budget by name." },
  { operationId: "Budgets_CreateOrUpdate", description: "Creates or updates a subscription budget. Updates require the latest eTag.", body: true },
  { operationId: "Forecasts_List", description: "Lists forecast charges of a subscription, optionally filtered by date, charge type or grain.", query: FILTER },
  { operationId: "Marketplaces_List", description: "Lists marketplace records of a subscription for the current billing period.", query: MARKET_QUERY },
  { operationId: "PriceSheet_Get", description: "Gets the price sheet of a subscription.", query: ["$expand", "$skiptoken", "$top"] },
  { operationId: "ReservationRecommendations_List", description: "Lists reserved instance purchase recommendations for a subscription.", query: FILTER },
  { operationId: "UsageDetails_List", description: "Lists usage details of a subscription for the current billing period.", query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"] },
  { operationId: "Budgets_ListByResourceGroupName", description: "Lists all budgets of a resource group under a subscription." },
  { operationId: "Budgets_DeleteByResourceGroupName", description: "Deletes a resource group budget by name." },
  { operationId: "Budgets_GetByResourceGroupName", description: "Gets a resource group budget by name." },
  { operationId: "Budgets_CreateOrUpdateByResourceGroupName", description: "Creates or updates a resource group budget. Updates require the latest eTag.", body: true },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: McpToolClient): readonly McpTool[] {
  return createTools(TOOL_ROWS, SDK_ENDPOINTS, client, DOCS);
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
