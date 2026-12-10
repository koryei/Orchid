import { z } from "zod";
import {
  ConsumptionClient,
  ApiError,
  type Balance,
  type Budget,
  type BudgetsListResult,
  type ChargeSummary,
  type ForecastsListResult,
  type ManagementGroupAggregatedCostResult,
  type MarketplacesListResult,
  type OperationListResult,
  type PriceSheetResult,
  type ReservationDetailsListResult,
  type ReservationRecommendationsListResult,
  type ReservationSummariesListResult,
  type TagsResult,
  type UsageDetailsListResult,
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

/** A listed MCP tool descriptor. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Azure Subscription ID.");
const billingAccountIdSchema = z.string().min(1).describe("BillingAccount ID.");
const billingPeriodNameSchema = z.string().min(1).describe("Billing Period Name.");
const managementGroupIdSchema = z.string().min(1).describe("Azure Management Group ID.");
const reservationOrderIdSchema = z.string().min(1).describe("Order Id of the reservation.");
const reservationIdSchema = z.string().min(1).describe("Id of the reservation.");
const budgetNameSchema = z.string().min(1).describe("Budget Name.");
const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the operation, e.g. '/subscriptions/{subscriptionId}/' or '/providers/Microsoft.Billing/billingAccounts/{billingAccountId}'."
  );
const filterSchema = z.string().describe("OData filter expression.");
const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly.");
const expandSchema = z
  .string()
  .describe("Comma separated list of properties to expand in the response.")
  .optional();
const skipTokenSchema = z
  .string()
  .describe("Page-continuation token returned by a previous partial result.")
  .optional();
const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Limits the number of results to the most recent N entries.")
  .optional();

const budgetSchema: z.ZodType<Budget> = z
  .object({
    eTag: z.string().optional().describe("eTag of the resource."),
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        amount: z.number().describe("The total amount of cost to track with the budget."),
        category: z.enum(["Cost", "Usage"]).describe("The category of the budget."),
        timeGrain: z
          .enum(["Monthly", "Quarterly", "Annually", "BillingMonth", "BillingQuarter", "BillingAnnual"])
          .describe("The time covered by a budget."),
        timePeriod: z
          .object({
            startDate: z.string().describe("The start date for the budget."),
            endDate: z.string().optional().describe("The end date for the budget."),
          })
          .strict(),
      })
      .passthrough()
      .optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();

const billingAccountSchema = z.object({ billingAccountId: billingAccountIdSchema }).strict();

const billingPeriodByAccountSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    billingPeriodName: billingPeriodNameSchema,
  })
  .strict();

const reservationDetailsSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    filter: filterSchema.describe(
      "Filter reservation details by date range on properties/UsageDate; supports 'le' and 'ge'."
    ),
  })
  .strict();

const reservationSummariesSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    grain: grainSchema,
    filter: filterSchema
      .describe("Required only for daily grain; date range on properties/UsageDate.")
      .optional(),
  })
  .strict();

const reservationDetailsByReservationSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema,
    filter: filterSchema.describe(
      "Filter reservation details by date range on properties/UsageDate; supports 'le' and 'ge'."
    ),
  })
  .strict();

const reservationSummariesByReservationSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema,
    grain: grainSchema,
    filter: filterSchema.describe("Required only for daily grain.").optional(),
  })
  .strict();

const managementGroupSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();

const managementGroupCostSchema = z
  .object({ managementGroupId: managementGroupIdSchema, filter: filterSchema.optional() })
  .strict();

const managementGroupBillingPeriodSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    billingPeriodName: billingPeriodNameSchema,
  })
  .strict();

const priceSheetByBillingPeriodSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    billingPeriodName: billingPeriodNameSchema,
    expand: expandSchema,
    skipToken: skipTokenSchema,
    top: topSchema,
  })
  .strict();

const priceSheetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    expand: expandSchema,
    skipToken: skipTokenSchema,
    top: topSchema,
  })
  .strict();

const forecastSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema
      .describe("Filter forecasts by properties/usageDate, properties/chargeType or properties/grain.")
      .optional(),
  })
  .strict();

const reservationRecommendationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema
      .describe("Filter reservationRecommendations by properties/scope and properties/lookBackPeriod.")
      .optional(),
  })
  .strict();

const budgetsListSchema = z.object({ scope: scopeSchema }).strict();

const budgetKeySchema = z.object({ scope: scopeSchema, budgetName: budgetNameSchema }).strict();

const budgetCreateSchema = z
  .object({
    scope: scopeSchema,
    budgetName: budgetNameSchema,
    body: budgetSchema.describe("Parameters supplied to the Create Budget operation."),
  })
  .strict();

const chargesSchema = z
  .object({
    scope: scopeSchema,
    filter: filterSchema
      .describe("Filter charges by properties/usageEnd and properties/usageStart; tags use key:value.")
      .optional(),
  })
  .strict();

const marketplacesSchema = z
  .object({ scope: scopeSchema, filter: filterSchema.optional(), top: topSchema, skipToken: skipTokenSchema })
  .strict();

const tagsSchema = z.object({ scope: scopeSchema }).strict();

const usageDetailsSchema = z
  .object({
    scope: scopeSchema,
    expand: expandSchema,
    filter: filterSchema.optional(),
    skipToken: skipTokenSchema,
    top: topSchema,
    apply: z
      .string()
      .describe("OData apply expression to aggregate usageDetails by tags or (tags and properties/usageStart).")
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return [
    {
      name: "balances_get_for_billing_period_by_billing_account",
      description:
        "Gets the balances for a scope by billing period and billingAccountId. Balances are available only for May 1, 2014 or later.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetForBillingPeriodByBillingAccount",
      inputSchema: billingPeriodByAccountSchema,
      handler: (input) =>
        run(
          billingPeriodByAccountSchema,
          input,
          async (parsed): Promise<Balance> =>
            client.getBalanceForBillingPeriodByBillingAccount(parsed.billingAccountId, parsed.billingPeriodName)
        ),
    },
    {
      name: "balances_get_by_billing_account",
      description:
        "Gets the balances for a scope by billingAccountId. Balances are available only for May 1, 2014 or later.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetByBillingAccount",
      inputSchema: billingAccountSchema,
      handler: (input) =>
        run(
          billingAccountSchema,
          input,
          async (parsed): Promise<Balance> => client.getBalanceByBillingAccount(parsed.billingAccountId)
        ),
    },
    {
      name: "reservations_details_list_by_reservation_order",
      description: "Lists the reservations details for the provided date range.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: reservationDetailsSchema,
      handler: (input) =>
        run(
          reservationDetailsSchema,
          input,
          async (parsed): Promise<ReservationDetailsListResult> =>
            client.listReservationDetailsByReservationOrder(parsed.reservationOrderId, parsed.filter)
        ),
    },
    {
      name: "reservations_summaries_list_by_reservation_order",
      description: "Lists the reservations summaries for daily or monthly grain.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrder",
      inputSchema: reservationSummariesSchema,
      handler: (input) =>
        run(
          reservationSummariesSchema,
          input,
          async (parsed): Promise<ReservationSummariesListResult> =>
            client.listReservationSummariesByReservationOrder(
              parsed.reservationOrderId,
              parsed.grain,
              parsed.filter
            )
        ),
    },
    {
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description: "Lists the reservations details for the provided date range and reservation.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: reservationDetailsByReservationSchema,
      handler: (input) =>
        run(
          reservationDetailsByReservationSchema,
          input,
          async (parsed): Promise<ReservationDetailsListResult> =>
            client.listReservationDetailsByReservationOrderAndReservation(
              parsed.reservationOrderId,
              parsed.reservationId,
              parsed.filter
            )
        ),
    },
    {
      name: "reservations_summaries_list_by_reservation_order_and_reservation",
      description: "Lists the reservations summaries for daily or monthly grain for a single reservation.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: reservationSummariesByReservationSchema,
      handler: (input) =>
        run(
          reservationSummariesByReservationSchema,
          input,
          async (parsed): Promise<ReservationSummariesListResult> =>
            client.listReservationSummariesByReservationOrderAndReservation(
              parsed.reservationOrderId,
              parsed.reservationId,
              parsed.grain,
              parsed.filter
            )
        ),
    },
    {
      name: "operations_list",
      description: "Lists all of the available consumption REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Consumption/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "aggregated_cost_get_for_billing_period_by_management_group",
      description: "Provides the aggregate cost of a management group and all child management groups by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
      inputSchema: managementGroupBillingPeriodSchema,
      handler: (input) =>
        run(
          managementGroupBillingPeriodSchema,
          input,
          async (parsed): Promise<ManagementGroupAggregatedCostResult> =>
            client.getAggregatedCostForBillingPeriodByManagementGroup(
              parsed.managementGroupId,
              parsed.billingPeriodName
            )
        ),
    },
    {
      name: "aggregated_cost_get_by_management_group",
      description: "Provides the aggregate cost of a management group and all child management groups by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetByManagementGroup",
      inputSchema: managementGroupCostSchema,
      handler: (input) =>
        run(
          managementGroupCostSchema,
          input,
          async (parsed): Promise<ManagementGroupAggregatedCostResult> =>
            client.getAggregatedCostByManagementGroup(parsed.managementGroupId, parsed.filter)
        ),
    },
    {
      name: "price_sheet_get_by_billing_period",
      description: "Get the price sheet for a scope by subscriptionId and billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: priceSheetByBillingPeriodSchema,
      handler: (input) =>
        run(
          priceSheetByBillingPeriodSchema,
          input,
          async (parsed): Promise<PriceSheetResult> =>
            client.getPriceSheetByBillingPeriod(parsed.subscriptionId, parsed.billingPeriodName, {
              expand: parsed.expand,
              skipToken: parsed.skipToken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "forecasts_list",
      description: "Lists the forecast charges by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
      operationId: "Forecasts_List",
      inputSchema: forecastSchema,
      handler: (input) =>
        run(
          forecastSchema,
          input,
          async (parsed): Promise<ForecastsListResult> =>
            client.listForecasts(parsed.subscriptionId, parsed.filter)
        ),
    },
    {
      name: "price_sheet_get",
      description: "Gets the price sheet for a scope by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_Get",
      inputSchema: priceSheetSchema,
      handler: (input) =>
        run(
          priceSheetSchema,
          input,
          async (parsed): Promise<PriceSheetResult> =>
            client.getPriceSheet(parsed.subscriptionId, {
              expand: parsed.expand,
              skipToken: parsed.skipToken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "reservation_recommendations_list",
      description: "List of recommendations for purchasing reserved instances.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
      operationId: "ReservationRecommendations_List",
      inputSchema: reservationRecommendationsSchema,
      handler: (input) =>
        run(
          reservationRecommendationsSchema,
          input,
          async (parsed): Promise<ReservationRecommendationsListResult> =>
            client.listReservationRecommendations(parsed.subscriptionId, parsed.filter)
        ),
    },
    {
      name: "budgets_list",
      description: "Lists all budgets for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/budgets",
      operationId: "Budgets_List",
      inputSchema: budgetsListSchema,
      handler: (input) =>
        run(budgetsListSchema, input, async (parsed): Promise<BudgetsListResult> => client.listBudgets(parsed.scope)),
    },
    {
      name: "budgets_delete",
      description: "The operation to delete a budget.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Delete",
      inputSchema: budgetKeySchema,
      handler: (input) =>
        run(budgetKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteBudget(parsed.scope, parsed.budgetName);
          return null;
        }),
    },
    {
      name: "budgets_get",
      description: "Gets the budget for the scope by budget name.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Get",
      inputSchema: budgetKeySchema,
      handler: (input) =>
        run(
          budgetKeySchema,
          input,
          async (parsed): Promise<Budget> => client.getBudget(parsed.scope, parsed.budgetName)
        ),
    },
    {
      name: "budgets_create_or_update",
      description:
        "The operation to create or update a budget. Update requires the latest eTag, obtainable via a get operation.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: budgetCreateSchema,
      handler: (input) =>
        run(
          budgetCreateSchema,
          input,
          async (parsed): Promise<Budget> =>
            client.createOrUpdateBudget(parsed.scope, parsed.budgetName, parsed.body)
        ),
    },
    {
      name: "charges_list_by_scope",
      description: "Lists the charges based for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/charges",
      operationId: "Charges_ListByScope",
      inputSchema: chargesSchema,
      handler: (input) =>
        run(
          chargesSchema,
          input,
          async (parsed): Promise<ChargeSummary> => client.listCharges(parsed.scope, parsed.filter)
        ),
    },
    {
      name: "marketplaces_list",
      description: "Lists the marketplaces for a scope at the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_List",
      inputSchema: marketplacesSchema,
      handler: (input) =>
        run(
          marketplacesSchema,
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplaces(parsed.scope, {
              filter: parsed.filter,
              top: parsed.top,
              skipToken: parsed.skipToken,
            })
        ),
    },
    {
      name: "tags_get",
      description: "Get all available tag keys for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/tags",
      operationId: "Tags_Get",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, async (parsed): Promise<TagsResult> => client.getTags(parsed.scope)),
    },
    {
      name: "usage_details_list",
      description: "Lists the usage details for the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_List",
      inputSchema: usageDetailsSchema,
      handler: (input) =>
        run(
          usageDetailsSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetails(parsed.scope, {
              expand: parsed.expand,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
              top: parsed.top,
              apply: parsed.apply,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ConsumptionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ConsumptionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ConsumptionClient());
