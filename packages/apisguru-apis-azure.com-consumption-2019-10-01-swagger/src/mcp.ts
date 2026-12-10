import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathId = z.union([z.string().min(1), z.number().int()]);
const scopeParam = z
  .string()
  .min(1)
  .describe(
    "Resource scope without leading slash, e.g. subscriptions/{subscriptionId} or providers/Microsoft.Billing/billingAccounts/{billingAccountId}"
  );
const filterParam = z.string().min(1).optional().describe("OData $filter expression");
const grainParam = z.enum(["daily", "monthly"]).describe("Aggregation grain: daily or monthly");
const topParam = z.number().int().min(1).max(1000).optional().describe("Maximum number of results");

const creditSchema = z
  .object({ billingAccountId: pathId, billingProfileId: pathId })
  .strict();

const eventsSchema = z
  .object({
    billingAccountId: pathId,
    billingProfileId: pathId,
    startDate: z.string().min(1).describe("Start date, e.g. 2019-09-01"),
    endDate: z.string().min(1).describe("End date, e.g. 2019-10-31"),
  })
  .strict();

const lotsSchema = z.object({ billingAccountId: pathId, billingProfileId: pathId }).strict();

const balancePeriodSchema = z
  .object({ billingAccountId: pathId, billingPeriodName: pathId })
  .strict();

const balanceSchema = z.object({ billingAccountId: pathId }).strict();

const reservationTransactionsSchema = z
  .object({ billingAccountId: pathId, filter: filterParam })
  .strict();

const reservationOrderDetailsSchema = z
  .object({ reservationOrderId: pathId, filter: z.string().min(1) })
  .strict();

const reservationOrderSummariesSchema = z
  .object({ reservationOrderId: pathId, grain: grainParam, filter: filterParam })
  .strict();

const reservationDetailsSchema = z
  .object({ reservationOrderId: pathId, reservationId: pathId, filter: z.string().min(1) })
  .strict();

const reservationSummariesSchema = z
  .object({
    reservationOrderId: pathId,
    reservationId: pathId,
    grain: grainParam,
    filter: filterParam,
  })
  .strict();

const operationsSchema = z.object({}).strict();

const aggregatedPeriodSchema = z
  .object({ managementGroupId: pathId, billingPeriodName: pathId })
  .strict();

const aggregatedSchema = z.object({ managementGroupId: pathId, filter: filterParam }).strict();

const priceSheetPeriodSchema = z
  .object({
    subscriptionId: pathId,
    billingPeriodName: pathId,
    expand: z.string().min(1).optional(),
    skiptoken: z.string().min(1).optional(),
    top: topParam,
  })
  .strict();

const forecastsSchema = z.object({ subscriptionId: pathId, filter: filterParam }).strict();

const priceSheetSchema = z
  .object({
    subscriptionId: pathId,
    expand: z.string().min(1).optional(),
    skiptoken: z.string().min(1).optional(),
    top: topParam,
  })
  .strict();

const budgetsListSchema = z.object({ scope: scopeParam }).strict();

const budgetSchema = z.object({ scope: scopeParam, budgetName: pathId }).strict();

const budgetBodySchema = z
  .object({
    scope: scopeParam,
    budgetName: pathId,
    body: z.record(z.string(), z.unknown()).describe("Budget resource payload (JSON object)"),
  })
  .strict();

const chargesSchema = z
  .object({
    scope: scopeParam,
    startDate: z.string().min(1).optional(),
    endDate: z.string().min(1).optional(),
    filter: filterParam,
    apply: z.string().min(1).optional().describe("OData $apply expression"),
  })
  .strict();

const marketplacesSchema = z
  .object({ scope: scopeParam, filter: filterParam, top: topParam, skiptoken: z.string().optional() })
  .strict();

const scopeDetailsSchema = z
  .object({
    scope: scopeParam,
    startDate: z.string().min(1).optional(),
    endDate: z.string().min(1).optional(),
    filter: filterParam,
  })
  .strict();

const recommendationsSchema = z.object({ scope: scopeParam, filter: filterParam }).strict();

const scopeSummariesSchema = z
  .object({
    scope: scopeParam,
    grain: grainParam,
    startDate: z.string().min(1).optional(),
    endDate: z.string().min(1).optional(),
    filter: filterParam,
  })
  .strict();

const tagsSchema = z.object({ scope: scopeParam }).strict();

const usageDetailsSchema = z
  .object({
    scope: scopeParam,
    expand: z.string().min(1).optional(),
    filter: filterParam,
    skiptoken: z.string().min(1).optional(),
    top: topParam,
    metric: z.enum(["actualcost", "amortizedcost", "usage"]).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "credits_get",
      description: "Get the credit balance summary by billing account and billing profile.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary",
      operationId: "Credits_Get",
      inputSchema: creditSchema,
      handler: (input) => run(creditSchema, input, (p) => client.creditsGet(p)),
    },
    {
      name: "events_list",
      description: "List consumption events for a billing profile between two dates.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events",
      operationId: "Events_List",
      inputSchema: eventsSchema,
      handler: (input) => run(eventsSchema, input, (p) => client.eventsList(p)),
    },
    {
      name: "lots_list",
      description: "List credit lots for a billing profile.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots",
      operationId: "Lots_List",
      inputSchema: lotsSchema,
      handler: (input) => run(lotsSchema, input, (p) => client.lotsList(p)),
    },
    {
      name: "balances_get_for_billing_period_by_billing_account",
      description: "Get balances for a billing period on billing account scope.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetForBillingPeriodByBillingAccount",
      inputSchema: balancePeriodSchema,
      handler: (input) =>
        run(balancePeriodSchema, input, (p) => client.balancesGetForBillingPeriodByBillingAccount(p)),
    },
    {
      name: "balances_get_by_billing_account",
      description: "Get balances on billing account scope.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetByBillingAccount",
      inputSchema: balanceSchema,
      handler: (input) => run(balanceSchema, input, (p) => client.balancesGetByBillingAccount(p)),
    },
    {
      name: "reservation_transactions_list",
      description: "List reserved-instance transactions on billing account scope.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationTransactions",
      operationId: "ReservationTransactions_List",
      inputSchema: reservationTransactionsSchema,
      handler: (input) =>
        run(reservationTransactionsSchema, input, (p) => client.reservationTransactionsList(p)),
    },
    {
      name: "reservations_details_list_by_reservation_order",
      description: "List reservation details for a reservation order and date range.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: reservationOrderDetailsSchema,
      handler: (input) =>
        run(reservationOrderDetailsSchema, input, (p) =>
          client.reservationsDetailsListByReservationOrder(p)
        ),
    },
    {
      name: "reservations_summaries_list_by_reservation_order",
      description: "List reservation summaries for a reservation order at daily or monthly grain.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrder",
      inputSchema: reservationOrderSummariesSchema,
      handler: (input) =>
        run(reservationOrderSummariesSchema, input, (p) =>
          client.reservationsSummariesListByReservationOrder(p)
        ),
    },
    {
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description: "List reservation details for a single reservation inside a reservation order.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: reservationDetailsSchema,
      handler: (input) =>
        run(reservationDetailsSchema, input, (p) =>
          client.reservationsDetailsListByReservationOrderAndReservation(p)
        ),
    },
    {
      name: "reservations_summaries_list_by_reservation_order_and_reservation",
      description: "List reservation summaries for a single reservation at daily or monthly grain.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: reservationSummariesSchema,
      handler: (input) =>
        run(reservationSummariesSchema, input, (p) =>
          client.reservationsSummariesListByReservationOrderAndReservation(p)
        ),
    },
    {
      name: "operations_list",
      description: "List all available Microsoft.Consumption REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Consumption/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) => run(operationsSchema, input, () => client.operationsList()),
    },
    {
      name: "aggregated_cost_get_for_billing_period_by_management_group",
      description: "Aggregate cost of a management group and children for a billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
      inputSchema: aggregatedPeriodSchema,
      handler: (input) =>
        run(aggregatedPeriodSchema, input, (p) =>
          client.aggregatedCostGetForBillingPeriodByManagementGroup(p)
        ),
    },
    {
      name: "aggregated_cost_get_by_management_group",
      description: "Aggregate cost of a management group and children for the current period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetByManagementGroup",
      inputSchema: aggregatedSchema,
      handler: (input) =>
        run(aggregatedSchema, input, (p) => client.aggregatedCostGetByManagementGroup(p)),
    },
    {
      name: "price_sheet_get_by_billing_period",
      description: "Get the price sheet for a subscription and billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: priceSheetPeriodSchema,
      handler: (input) => run(priceSheetPeriodSchema, input, (p) => client.priceSheetGetByBillingPeriod(p)),
    },
    {
      name: "forecasts_list",
      description: "List forecast charges for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
      operationId: "Forecasts_List",
      inputSchema: forecastsSchema,
      handler: (input) => run(forecastsSchema, input, (p) => client.forecastsList(p)),
    },
    {
      name: "price_sheet_get",
      description: "Get the price sheet for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_Get",
      inputSchema: priceSheetSchema,
      handler: (input) => run(priceSheetSchema, input, (p) => client.priceSheetGet(p)),
    },
    {
      name: "budgets_list",
      description: "List all budgets defined for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/budgets",
      operationId: "Budgets_List",
      inputSchema: budgetsListSchema,
      handler: (input) => run(budgetsListSchema, input, (p) => client.budgetsList(p)),
    },
    {
      name: "budgets_delete",
      description: "Delete a budget by name on a scope.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Delete",
      inputSchema: budgetSchema,
      handler: (input) => run(budgetSchema, input, (p) => client.budgetsDelete(p)),
    },
    {
      name: "budgets_get",
      description: "Get a budget by name on a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Get",
      inputSchema: budgetSchema,
      handler: (input) => run(budgetSchema, input, (p) => client.budgetsGet(p)),
    },
    {
      name: "budgets_create_or_update",
      description: "Create or update a budget on a scope.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: budgetBodySchema,
      handler: (input) => run(budgetBodySchema, input, (p) => client.budgetsCreateOrUpdate(p)),
    },
    {
      name: "charges_list",
      description: "List charges for a scope with optional date range, filter and grouping.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/charges",
      operationId: "Charges_List",
      inputSchema: chargesSchema,
      handler: (input) => run(chargesSchema, input, (p) => client.chargesList(p)),
    },
    {
      name: "marketplaces_list",
      description: "List marketplace charges for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_List",
      inputSchema: marketplacesSchema,
      handler: (input) => run(marketplacesSchema, input, (p) => client.marketplacesList(p)),
    },
    {
      name: "reservations_details_list",
      description: "List reservation details for a scope and date range.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_List",
      inputSchema: scopeDetailsSchema,
      handler: (input) => run(scopeDetailsSchema, input, (p) => client.reservationsDetailsList(p)),
    },
    {
      name: "reservation_recommendations_list",
      description: "List reserved-instance purchase recommendations for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/reservationRecommendations",
      operationId: "ReservationRecommendations_List",
      inputSchema: recommendationsSchema,
      handler: (input) =>
        run(recommendationsSchema, input, (p) => client.reservationRecommendationsList(p)),
    },
    {
      name: "reservations_summaries_list",
      description: "List reservation summaries for a scope at daily or monthly grain.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_List",
      inputSchema: scopeSummariesSchema,
      handler: (input) => run(scopeSummariesSchema, input, (p) => client.reservationsSummariesList(p)),
    },
    {
      name: "tags_get",
      description: "Get all available tag keys for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/tags",
      operationId: "Tags_Get",
      inputSchema: tagsSchema,
      handler: (input) => run(tagsSchema, input, (p) => client.tagsGet(p)),
    },
    {
      name: "usage_details_list",
      description: "List usage details for a scope with expand, filter, paging and metric.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_List",
      inputSchema: usageDetailsSchema,
      handler: (input) => run(usageDetailsSchema, input, (p) => client.usageDetailsList(p)),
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
