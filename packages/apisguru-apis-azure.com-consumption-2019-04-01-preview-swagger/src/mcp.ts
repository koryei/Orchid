import { z } from "zod";
import { ConsumptionClient, type ClientOptions } from "./client.js";

const MAX_INPUT_STRING = 1024;
const MAX_RECORD_KEYS = 100;
const MAX_ARRAY_ITEMS = 100;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Rejects control characters, CRLF and oversized strings in every MCP input. */
export const safeString = z
  .string()
  .min(1)
  .max(MAX_INPUT_STRING)
  .refine((value) => !CONTROL_CHARS.test(value), {
    message: "Control characters are not allowed",
  });

const boundedRecord = <T extends z.ZodTypeAny>(value: T): z.ZodType<Record<string, z.output<T>>> =>
  z
    .record(value)
    .refine((record) => Object.keys(record).length <= MAX_RECORD_KEYS, {
      message: `At most ${MAX_RECORD_KEYS} keys are allowed`,
    });

const scope = safeString.describe(
  "The scope associated with the operation, e.g. 'subscriptions/{subscriptionId}' or 'providers/Microsoft.Billing/billingAccounts/{billingAccountId}'."
);
const subscriptionId = safeString.describe("Azure Subscription ID.");
const billingAccountId = safeString.describe("BillingAccount ID.");
const billingPeriodName = safeString.describe("Billing Period Name.");
const reservationOrderId = safeString.describe("Order Id of the reservation.");
const reservationId = safeString.describe("Id of the reservation.");
const managementGroupId = safeString.describe("Azure Management Group ID.");
const budgetName = safeString.describe("Budget Name.");
const dateRangeFilter = safeString.describe(
  "Filter by properties/usageDate using 'ge' and 'le' operators."
);
const grain = z.enum(["daily", "monthly"]).describe("Can be daily or monthly.");
const metric = z
  .enum(["actualcost", "amortizedcost", "usage"])
  .optional()
  .describe("Allows to select different type of cost/usage records.");
const skipToken = safeString
  .optional()
  .describe("Skiptoken from a previous nextLink to continue a partial result.");
const top = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("May be used to limit the number of results to the top N results.");
const optionalFilter = safeString.optional().describe("OData filter expression.");
const optionalExpand = safeString.optional().describe("Expands the price sheet meter details.");

const budgetTimePeriodSchema = z
  .object({
    endDate: safeString.optional().describe("The end date for the budget."),
    startDate: safeString.describe("The start date for the budget."),
  })
  .strict()
  .describe("The start and end date for a budget.");

const currentSpendSchema = z
  .object({
    amount: z.number().optional().describe("The total amount of cost tracked by the budget."),
    unit: safeString.optional().describe("The unit of measure for the budget amount."),
  })
  .strict()
  .describe("The current amount of cost being tracked for a budget.");

const filtersSchema = z
  .object({
    meters: z.array(safeString).max(MAX_ARRAY_ITEMS).optional(),
    resourceGroups: z.array(safeString).max(MAX_ARRAY_ITEMS).optional(),
    resources: z.array(safeString).max(MAX_ARRAY_ITEMS).optional(),
    tags: boundedRecord(z.array(safeString).max(MAX_ARRAY_ITEMS)).optional(),
  })
  .strict()
  .describe("May be used to filter budgets by resource group, resource, or meter.");

const notificationSchema = z
  .object({
    contactEmails: z.array(safeString).max(MAX_ARRAY_ITEMS),
    contactGroups: z.array(safeString).max(MAX_ARRAY_ITEMS).optional(),
    contactRoles: z.array(safeString).max(MAX_ARRAY_ITEMS).optional(),
    enabled: z.boolean(),
    operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
    threshold: z.number(),
  })
  .strict()
  .describe("The notification associated with a budget.");

const budgetSchema = z
  .object({
    eTag: safeString.optional().describe("eTag of the resource for concurrency control."),
    properties: z
      .object({
        amount: z.number().describe("The total amount of cost to track with the budget."),
        category: z.enum(["Cost", "Usage"]).describe("Whether the budget tracks cost or usage."),
        currentSpend: currentSpendSchema.optional(),
        filters: filtersSchema.optional(),
        notifications: boundedRecord(notificationSchema).optional(),
        timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]),
        timePeriod: budgetTimePeriodSchema,
      })
      .strict()
      .describe("The properties of the budget."),
  })
  .strict()
  .describe("A budget resource.");

export const BudgetsListInput = z.object({ scope }).strict();
export const BudgetsGetInput = z.object({ scope, budgetName }).strict();
export const BudgetsDeleteInput = z.object({ scope, budgetName }).strict();
export const BudgetsCreateOrUpdateInput = z.object({ scope, budgetName, body: budgetSchema }).strict();

export const BalancesGetForBillingPeriodInput = z
  .object({ billingAccountId, billingPeriodName })
  .strict();
export const BalancesGetByBillingAccountInput = z.object({ billingAccountId }).strict();

export const ReservationDetailsListInput = z
  .object({ reservationOrderId, filter: dateRangeFilter })
  .strict();
export const ReservationSummariesListInput = z
  .object({ reservationOrderId, grain, filter: safeString.optional() })
  .strict();
export const ReservationDetailsByReservationInput = z
  .object({ reservationOrderId, reservationId, filter: dateRangeFilter })
  .strict();
export const ReservationSummariesByReservationInput = z
  .object({ reservationOrderId, reservationId, grain, filter: safeString.optional() })
  .strict();

export const OperationsListInput = z.object({}).strict();

export const AggregatedCostByBillingPeriodInput = z
  .object({ managementGroupId, billingPeriodName })
  .strict();
export const AggregatedCostInput = z
  .object({ managementGroupId, filter: optionalFilter })
  .strict();

export const PriceSheetByBillingPeriodInput = z
  .object({
    subscriptionId,
    billingPeriodName,
    expand: optionalExpand,
    skipToken,
    top,
  })
  .strict();
export const PriceSheetInput = z
  .object({ subscriptionId, expand: optionalExpand, skipToken, top })
  .strict();

export const ForecastsListInput = z.object({ subscriptionId, filter: optionalFilter }).strict();
export const ReservationRecommendationsListInput = z
  .object({ subscriptionId, filter: optionalFilter })
  .strict();

export const ChargesListInput = z.object({ scope, filter: optionalFilter }).strict();
export const MarketplacesListInput = z
  .object({ scope, filter: optionalFilter, top, skipToken })
  .strict();
export const TagsGetInput = z.object({ scope }).strict();
export const UsageDetailsListInput = z
  .object({
    scope,
    expand: optionalExpand,
    filter: optionalFilter,
    skipToken,
    top,
    metric,
  })
  .strict();
export const UsageDetailsDownloadInput = z.object({ scope, metric }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/** Runs a tool handler against untrusted input: schema-validated, then executed. */
async function runTool<TInput, TOutput>(
  schema: z.ZodType<TInput>,
  input: unknown,
  execute: (value: TInput) => Promise<TOutput>
): Promise<TOutput> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new Error("Invalid tool input");
  }
  return execute(parsed.data);
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ConsumptionClient(options);
  return [
    {
      name: "consumption_balances_get_for_billing_period",
      description: "Gets the balances for a scope by billing period and billingAccountId.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetForBillingPeriodByBillingAccount",
      inputSchema: BalancesGetForBillingPeriodInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(BalancesGetForBillingPeriodInput, input, (value) =>
          client.getBalanceForBillingPeriodByBillingAccount(value)
        ),
    },
    {
      name: "consumption_balances_get_by_billing_account",
      description: "Gets the balances for a scope by billingAccountId.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetByBillingAccount",
      inputSchema: BalancesGetByBillingAccountInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(BalancesGetByBillingAccountInput, input, (value) => client.getBalanceByBillingAccount(value)),
    },
    {
      name: "consumption_reservation_details_list",
      description: "Lists the reservations details for provided date range.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: ReservationDetailsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ReservationDetailsListInput, input, (value) =>
          client.listReservationDetailsByReservationOrder(value)
        ),
    },
    {
      name: "consumption_reservation_summaries_list",
      description: "Lists the reservations summaries for daily or monthly grain.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrder",
      inputSchema: ReservationSummariesListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ReservationSummariesListInput, input, (value) =>
          client.listReservationSummariesByReservationOrder(value)
        ),
    },
    {
      name: "consumption_reservation_details_list_by_reservation",
      description: "Lists the reservations details for a reservation inside a reservation order.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: ReservationDetailsByReservationInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ReservationDetailsByReservationInput, input, (value) =>
          client.listReservationDetailsByReservationOrderAndReservation(value)
        ),
    },
    {
      name: "consumption_reservation_summaries_list_by_reservation",
      description: "Lists the reservations summaries for a reservation inside a reservation order.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: ReservationSummariesByReservationInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ReservationSummariesByReservationInput, input, (value) =>
          client.listReservationSummariesByReservationOrderAndReservation(value)
        ),
    },
    {
      name: "consumption_operations_list",
      description: "Lists all of the available consumption REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Consumption/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(OperationsListInput, input, () => client.listOperations()),
    },
    {
      name: "consumption_aggregated_cost_get_for_billing_period",
      description: "Provides the aggregate cost of a management group by specified billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
      inputSchema: AggregatedCostByBillingPeriodInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(AggregatedCostByBillingPeriodInput, input, (value) =>
          client.getAggregatedCostForBillingPeriodByManagementGroup(value)
        ),
    },
    {
      name: "consumption_aggregated_cost_get",
      description: "Provides the aggregate cost of a management group for the current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetByManagementGroup",
      inputSchema: AggregatedCostInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(AggregatedCostInput, input, (value) => client.getAggregatedCostByManagementGroup(value)),
    },
    {
      name: "consumption_price_sheet_get_by_billing_period",
      description: "Gets the price sheet for a scope by subscriptionId and billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: PriceSheetByBillingPeriodInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(PriceSheetByBillingPeriodInput, input, (value) => client.getPriceSheetByBillingPeriod(value)),
    },
    {
      name: "consumption_forecasts_list",
      description: "Lists the forecast charges by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
      operationId: "Forecasts_List",
      inputSchema: ForecastsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ForecastsListInput, input, (value) => client.listForecasts(value)),
    },
    {
      name: "consumption_price_sheet_get",
      description: "Gets the price sheet for a scope by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_Get",
      inputSchema: PriceSheetInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(PriceSheetInput, input, (value) => client.getPriceSheet(value)),
    },
    {
      name: "consumption_reservation_recommendations_list",
      description: "List of recommendations for purchasing reserved instances.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
      operationId: "ReservationRecommendations_List",
      inputSchema: ReservationRecommendationsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ReservationRecommendationsListInput, input, (value) =>
          client.listReservationRecommendations(value)
        ),
    },
    {
      name: "consumption_budgets_list",
      description: "Lists all budgets for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/budgets",
      operationId: "Budgets_List",
      inputSchema: BudgetsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(BudgetsListInput, input, (value) => client.listBudgets(value)),
    },
    {
      name: "consumption_budgets_delete",
      description: "The operation to delete a budget.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Delete",
      inputSchema: BudgetsDeleteInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(BudgetsDeleteInput, input, async (value) => {
          await client.deleteBudget(value);
          return { deleted: true };
        }),
    },
    {
      name: "consumption_budgets_get",
      description: "Gets the budget for the scope by budget name.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Get",
      inputSchema: BudgetsGetInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(BudgetsGetInput, input, (value) => client.getBudget(value)),
    },
    {
      name: "consumption_budgets_create_or_update",
      description: "The operation to create or update a budget.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: BudgetsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(BudgetsCreateOrUpdateInput, input, (value) => client.createOrUpdateBudget(value)),
    },
    {
      name: "consumption_charges_list",
      description: "Lists the charges for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/charges",
      operationId: "Charges_ListByScope",
      inputSchema: ChargesListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(ChargesListInput, input, (value) => client.listCharges(value)),
    },
    {
      name: "consumption_marketplaces_list",
      description: "Lists the marketplaces for a scope at the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_List",
      inputSchema: MarketplacesListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(MarketplacesListInput, input, (value) => client.listMarketplaces(value)),
    },
    {
      name: "consumption_tags_get",
      description: "Get all available tag keys for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/tags",
      operationId: "Tags_Get",
      inputSchema: TagsGetInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(TagsGetInput, input, (value) => client.getTags(value)),
    },
    {
      name: "consumption_usage_details_list",
      description: "Lists the usage details for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_List",
      inputSchema: UsageDetailsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(UsageDetailsListInput, input, (value) => client.listUsageDetails(value)),
    },
    {
      name: "consumption_usage_details_download",
      description: "Download usage details data.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.Consumption/usageDetails/download",
      operationId: "UsageDetails_Download",
      inputSchema: UsageDetailsDownloadInput,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(UsageDetailsDownloadInput, input, (value) => client.downloadUsageDetails(value)),
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
