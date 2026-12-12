/**
 * Semantic MCP server for the Azure Consumption Management API.
 *
 * The tool catalogue is generated from the endpoint table in `@factory/core`:
 * one strict Zod schema and one handler per OpenAPI operation.
 */
export {
  MCP_TOOLS,
  AggregatedCostByBillingPeriodInput,
  AggregatedCostInput,
  BalancesGetByBillingAccountInput,
  BalancesGetForBillingPeriodInput,
  BudgetsCreateOrUpdateInput,
  BudgetsDeleteInput,
  BudgetsGetInput,
  BudgetsListInput,
  ChargesListInput,
  ForecastsListInput,
  MarketplacesListInput,
  OperationsListInput,
  PriceSheetByBillingPeriodInput,
  PriceSheetInput,
  ReservationDetailsByReservationInput,
  ReservationDetailsListInput,
  ReservationRecommendationsListInput,
  ReservationSummariesByReservationInput,
  ReservationSummariesListInput,
  TagsGetInput,
  UsageDetailsDownloadInput,
  UsageDetailsListInput,
  createTools,
  findTool,
  safeString,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/mcp";

export type { McpTool } from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/mcp";
