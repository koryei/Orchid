import { z } from "zod";

/** One MCP tool described as a table row (schema fragments + wiring). */
export interface ToolRow {
  readonly operationId: string;
  readonly description: string;
  readonly path: Readonly<Record<string, z.ZodTypeAny>>;
  readonly query?: Readonly<Record<string, z.ZodTypeAny>>;
  readonly bodyField?: string;
  readonly body?: z.ZodTypeAny;
  readonly toBody?: (input: Record<string, unknown>) => unknown;
}

/** Client Api Version override accepted by every tool. */
export const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Client Api Version override (defaults to 2019-05-01-preview)");

const subscriptionId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription ID");
const billingAccountId = z.string().min(1).max(256).describe("BillingAccount ID");
const billingPeriodName = z.string().min(1).max(64).describe("Billing Period Name");
const managementGroupId = z.string().min(1).max(256).describe("Azure Management Group ID");
const reservationOrderId = z.string().min(1).max(256).describe("Order Id of the reservation");
const reservationId = z.string().min(1).max(256).describe("Id of the reservation");
const scope = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^\/?[A-Za-z0-9._~/-]+$/)
  .describe("The ARM scope, e.g. 'subscriptions/{subscriptionId}'");
const budgetName = z.string().min(1).max(64).describe("Budget Name");
const filter = z.string().min(1).max(2048).describe("OData $filter expression");
const filterOptional = filter.optional();
const grain = z.enum(["daily", "monthly"]).describe("Can be daily or monthly");
const metric = z
  .enum(["actualcost", "amortizedcost", "usage"])
  .optional()
  .describe("Allows to select different type of cost/usage records");
const top = z.number().int().min(1).max(1000).optional().describe("May be used to limit the number of results");
const skiptoken = z.string().min(1).max(2048).optional().describe("Skiptoken from a previous response nextLink");
const expand = z.string().min(1).max(512).optional().describe("OData $expand expression");
const budgetBody = z
  .object({
    eTag: z.string().max(128).optional().describe("eTag of the resource"),
    properties: z.record(z.unknown()).optional().describe("Budget properties payload"),
  })
  .strict();

/** Every MCP tool, one row per OpenAPI operation. */
export const TOOL_ROWS: readonly ToolRow[] = [
  {
    operationId: "Balances_GetForBillingPeriodByBillingAccount",
    description: "Gets the balances for a scope by billing period and billingAccountId.",
    path: { billingAccountId, billingPeriodName },
  },
  {
    operationId: "Balances_GetByBillingAccount",
    description: "Gets the balances for a scope by billingAccountId.",
    path: { billingAccountId },
  },
  {
    operationId: "ReservationsDetails_ListByReservationOrder",
    description: "Lists the reservations details for the provided date range.",
    path: { reservationOrderId },
    query: { filter },
  },
  {
    operationId: "ReservationsSummaries_ListByReservationOrder",
    description: "Lists the reservations summaries for daily or monthly grain.",
    path: { reservationOrderId },
    query: { grain, filter: filterOptional },
  },
  {
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
    description: "Lists the reservations details for one reservation inside an order.",
    path: { reservationOrderId, reservationId },
    query: { filter },
  },
  {
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
    description: "Lists the reservations summaries for one reservation inside an order.",
    path: { reservationOrderId, reservationId },
    query: { grain, filter: filterOptional },
  },
  {
    operationId: "Operations_List",
    description: "Lists all of the available consumption REST API operations.",
    path: {},
  },
  {
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
    description: "Provides the aggregate cost of a management group and all child management groups by billing period.",
    path: { managementGroupId, billingPeriodName },
  },
  {
    operationId: "AggregatedCost_GetByManagementGroup",
    description: "Provides the aggregate cost of a management group and all child management groups.",
    path: { managementGroupId },
    query: { filter: filterOptional },
  },
  {
    operationId: "PriceSheet_GetByBillingPeriod",
    description: "Get the price sheet for a scope by subscriptionId and billing period.",
    path: { subscriptionId, billingPeriodName },
    query: { expand, top, skiptoken },
  },
  {
    operationId: "Forecasts_List",
    description: "Lists the forecast charges by subscriptionId.",
    path: { subscriptionId },
    query: { filter: filterOptional },
  },
  {
    operationId: "PriceSheet_Get",
    description: "Gets the price sheet for a scope by subscriptionId.",
    path: { subscriptionId },
    query: { expand, top, skiptoken },
  },
  {
    operationId: "ReservationRecommendations_List",
    description: "List of recommendations for purchasing reserved instances.",
    path: { subscriptionId },
    query: { filter: filterOptional },
  },
  {
    operationId: "Budgets_List",
    description: "Lists all budgets for the defined scope.",
    path: { scope },
  },
  {
    operationId: "Budgets_Delete",
    description: "The operation to delete a budget.",
    path: { scope, budgetName },
  },
  {
    operationId: "Budgets_Get",
    description: "Gets the budget for the scope by budget name.",
    path: { scope, budgetName },
  },
  {
    operationId: "Budgets_CreateOrUpdate",
    description: "The operation to create or update a budget.",
    path: { scope, budgetName },
    bodyField: "budget",
    body: budgetBody,
    toBody: (input) => {
      const raw = input["budget"];
      const record = raw !== null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return { eTag: record["eTag"], properties: record["properties"] };
    },
  },
  {
    operationId: "Charges_ListByScope",
    description: "Lists the charges based for the defined scope.",
    path: { scope },
    query: { filter: filterOptional },
  },
  {
    operationId: "Marketplaces_List",
    description: "Lists the marketplaces for a scope at the defined scope.",
    path: { scope },
    query: { filter: filterOptional, top, skiptoken },
  },
  {
    operationId: "Tags_Get",
    description: "Get all available tag keys for the defined scope.",
    path: { scope },
  },
  {
    operationId: "UsageDetails_List",
    description: "Lists the usage details for the defined scope.",
    path: { scope },
    query: { expand, filter: filterOptional, skiptoken, top, metric },
  },
  {
    operationId: "UsageDetails_Download",
    description: "Download usage details data (long running operation).",
    path: { scope },
    query: { metric, filter: filterOptional },
  },
];
