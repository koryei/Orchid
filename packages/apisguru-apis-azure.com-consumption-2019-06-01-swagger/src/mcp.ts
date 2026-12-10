import { z } from "zod";
import {
  ApiError,
  ConsumptionClient,
  type CommonQuery,
  type ClientOptions,
  type JsonValue,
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

/** Semantic MCP server exposing every operation of the Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("API version override; defaults to 2019-06-01");
const filterField = z.string().min(1).optional().describe("OData $filter expression");
const expandField = z.string().min(1).optional().describe("OData $expand expression");
const skiptokenField = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token taken from a previous nextLink");
const topField = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return");
const billingAccountIdField = z.string().min(1).describe("Billing account id");
const billingPeriodNameField = z.string().min(1).describe("Billing period name, e.g. 201702");
const reservationOrderIdField = z.string().min(1).describe("Reservation order id");
const reservationIdField = z.string().min(1).describe("Reservation id");
const managementGroupIdField = z.string().min(1).describe("Management group id");
const subscriptionIdField = z.string().min(1).describe("Azure subscription id");
const grainField = z.enum(["daily", "monthly"]).describe("Aggregation grain of the reservation data");
const scopeField = z
  .string()
  .min(1)
  .describe(
    "Resource scope path, e.g. subscriptions/{subscriptionId} or providers/Microsoft.Billing/billingAccounts/{billingAccountId}"
  );
const budgetNameField = z.string().min(1).describe("Budget name");
const metricField = z
  .enum(["actualcost", "amortizedcost", "usage"])
  .optional()
  .describe("Selects the cost/usage record type");
const requiredFilterField = z.string().min(1).describe("OData $filter expression, required by this operation");

const queryFields = {
  apiVersion: apiVersionField,
  filter: filterField,
  expand: expandField,
  skiptoken: skiptokenField,
  top: topField,
};

const notificationSchema = z
  .object({
    enabled: z.boolean().describe("Whether the notification is enabled"),
    operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]).describe("Comparison operator"),
    threshold: z.number().describe("Threshold percentage that triggers the notification"),
    contactEmails: z.array(z.string()).min(1).max(50).describe("Email recipients"),
    contactGroups: z.array(z.string()).max(50).optional().describe("Action group resource ids"),
    contactRoles: z.array(z.string()).optional().describe("Contact roles"),
  })
  .strict();

const budgetFiltersSchema = z
  .object({
    resourceGroups: z.array(z.string()).max(10).optional(),
    resources: z.array(z.string()).max(10).optional(),
    meters: z.array(z.string()).max(10).optional(),
    tags: z.record(z.array(z.string())).optional(),
  })
  .strict();

const budgetSchema = z
  .object({
    eTag: z.string().optional().describe("eTag used for optimistic concurrency"),
    properties: z
      .object({
        category: z.enum(["Cost", "Usage"]).describe("Whether the budget tracks cost or usage"),
        amount: z.number().describe("Total amount of cost to track"),
        timeGrain: z
          .enum(["Monthly", "Quarterly", "Annually", "BillingMonth", "BillingQuarter", "BillingAnnual"])
          .describe("Time grain the budget resets on"),
        timePeriod: z
          .object({
            startDate: z.string().min(1).describe("Budget start date"),
            endDate: z.string().min(1).optional().describe("Budget end date"),
          })
          .strict(),
        filters: budgetFiltersSchema.optional().describe("Optional budget filters"),
        notifications: z
          .record(notificationSchema)
          .optional()
          .describe("Up to five notifications keyed by name"),
      })
      .strict(),
  })
  .strict();

interface QueryInput {
  apiVersion?: string | undefined;
  expand?: string | undefined;
  skiptoken?: string | undefined;
  top?: number | undefined;
}

/** Query parameters shared by every operation, minus `$filter`. */
function baseQuery(input: QueryInput): CommonQuery {
  const query: CommonQuery = {};
  if (input.apiVersion !== undefined) query.apiVersion = input.apiVersion;
  if (input.expand !== undefined) query.expand = input.expand;
  if (input.skiptoken !== undefined) query.skiptoken = input.skiptoken;
  if (input.top !== undefined) query.top = input.top;
  return query;
}

/** Query parameters including an optional `$filter`. */
function withQuery(input: QueryInput & { filter?: string | undefined }): CommonQuery {
  const query = baseQuery(input);
  if (input.filter !== undefined) query.filter = input.filter;
  return query;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, config.execute),
  };
}

/** OpenAPI paths, kept verbatim so MCP tools map 1:1 onto the specification. */
const P = {
  balancesPeriod:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
  balances:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
  reservationDetails:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationDetails",
  reservationSummaries:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationSummaries",
  reservationTransactions:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/reservationTransactions",
  reservationRecommendationsByAccount:
    "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/microsoft.consumption/ReservationRecommendations",
  orderDetails:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
  orderSummaries:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
  reservationDetailsById:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
  reservationSummariesById:
    "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
  operations: "/providers/Microsoft.Consumption/operations",
  aggregatedCostPeriod:
    "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
  aggregatedCost:
    "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
  priceSheetPeriod:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
  forecasts: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
  priceSheet: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
  reservationRecommendations:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
  budgets: "/{scope}/providers/Microsoft.Consumption/budgets",
  budget: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
  charges: "/{scope}/providers/Microsoft.Consumption/charges",
  marketplaces: "/{scope}/providers/Microsoft.Consumption/marketplaces",
  tags: "/{scope}/providers/Microsoft.Consumption/tags",
  usageDetails: "/{scope}/providers/Microsoft.Consumption/usageDetails",
} as const;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return [
    defineTool({
      name: "balances_get_for_billing_period_by_billing_account",
      description: `Gets the balances for a scope by billing period and billingAccountId (GET ${P.balancesPeriod}).`,
      method: "GET",
      path: P.balancesPeriod,
      operationId: "Balances_GetForBillingPeriodByBillingAccount",
      inputSchema: z
        .object({ ...queryFields, billingAccountId: billingAccountIdField, billingPeriodName: billingPeriodNameField })
        .strict(),
      execute: (i) =>
        client.balancesGetForBillingPeriodByBillingAccount({
          ...withQuery(i),
          billingAccountId: i.billingAccountId,
          billingPeriodName: i.billingPeriodName,
        }),
    }),
    defineTool({
      name: "balances_get_by_billing_account",
      description: `Gets the balances for a scope by billingAccountId (GET ${P.balances}).`,
      method: "GET",
      path: P.balances,
      operationId: "Balances_GetByBillingAccount",
      inputSchema: z.object({ ...queryFields, billingAccountId: billingAccountIdField }).strict(),
      execute: (i) => client.balancesGetByBillingAccount({ ...withQuery(i), billingAccountId: i.billingAccountId }),
    }),
    defineTool({
      name: "reservations_details_list_by_billing_account_id",
      description: `Lists the reservation details for a billing account and date range (GET ${P.reservationDetails}).`,
      method: "GET",
      path: P.reservationDetails,
      operationId: "ReservationsDetails_ListByBillingAccountId",
      inputSchema: z
        .object({ ...queryFields, billingAccountId: billingAccountIdField, filter: requiredFilterField })
        .strict(),
      execute: (i) =>
        client.reservationsDetailsListByBillingAccountId({
          ...baseQuery(i),
          billingAccountId: i.billingAccountId,
          filter: i.filter,
        }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_billing_account_id",
      description: `Lists reservation summaries at daily or monthly grain for a billing account (GET ${P.reservationSummaries}).`,
      method: "GET",
      path: P.reservationSummaries,
      operationId: "ReservationsSummaries_ListByBillingAccountId",
      inputSchema: z
        .object({ ...queryFields, billingAccountId: billingAccountIdField, grain: grainField })
        .strict(),
      execute: (i) =>
        client.reservationsSummariesListByBillingAccountId({
          ...withQuery(i),
          billingAccountId: i.billingAccountId,
          grain: i.grain,
        }),
    }),
    defineTool({
      name: "reservation_transactions_list_by_billing_account_id",
      description: `Lists transactions for reserved instances on billing account scope (GET ${P.reservationTransactions}).`,
      method: "GET",
      path: P.reservationTransactions,
      operationId: "ReservationTransactions_ListByBillingAccountId",
      inputSchema: z.object({ ...queryFields, billingAccountId: billingAccountIdField }).strict(),
      execute: (i) =>
        client.reservationTransactionsListByBillingAccountId({
          ...withQuery(i),
          billingAccountId: i.billingAccountId,
        }),
    }),
    defineTool({
      name: "reservation_recommendations_list_by_billing_account_id",
      description: `Lists reserved instance purchase recommendations on billing account scope (GET ${P.reservationRecommendationsByAccount}).`,
      method: "GET",
      path: P.reservationRecommendationsByAccount,
      operationId: "ReservationRecommendations_ListByBillingAccountId",
      inputSchema: z.object({ ...queryFields, billingAccountId: billingAccountIdField }).strict(),
      execute: (i) =>
        client.reservationRecommendationsListByBillingAccountId({
          ...withQuery(i),
          billingAccountId: i.billingAccountId,
        }),
    }),
    defineTool({
      name: "reservations_details_list_by_reservation_order",
      description: `Lists reservation details for a reservation order and date range (GET ${P.orderDetails}).`,
      method: "GET",
      path: P.orderDetails,
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: z
        .object({ ...queryFields, reservationOrderId: reservationOrderIdField, filter: requiredFilterField })
        .strict(),
      execute: (i) =>
        client.reservationsDetailsListByReservationOrder({
          ...baseQuery(i),
          reservationOrderId: i.reservationOrderId,
          filter: i.filter,
        }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_reservation_order",
      description: `Lists reservation summaries at daily or monthly grain for a reservation order (GET ${P.orderSummaries}).`,
      method: "GET",
      path: P.orderSummaries,
      operationId: "ReservationsSummaries_ListByReservationOrder",
      inputSchema: z
        .object({ ...queryFields, reservationOrderId: reservationOrderIdField, grain: grainField })
        .strict(),
      execute: (i) =>
        client.reservationsSummariesListByReservationOrder({
          ...withQuery(i),
          reservationOrderId: i.reservationOrderId,
          grain: i.grain,
        }),
    }),
    defineTool({
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description: `Lists reservation details for one reservation (GET ${P.reservationDetailsById}).`,
      method: "GET",
      path: P.reservationDetailsById,
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: z
        .object({
          ...queryFields,
          reservationOrderId: reservationOrderIdField,
          reservationId: reservationIdField,
          filter: requiredFilterField,
        })
        .strict(),
      execute: (i) =>
        client.reservationsDetailsListByReservationOrderAndReservation({
          ...baseQuery(i),
          reservationOrderId: i.reservationOrderId,
          reservationId: i.reservationId,
          filter: i.filter,
        }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_reservation_order_and_reservation",
      description: `Lists reservation summaries for one reservation (GET ${P.reservationSummariesById}).`,
      method: "GET",
      path: P.reservationSummariesById,
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: z
        .object({
          ...queryFields,
          reservationOrderId: reservationOrderIdField,
          reservationId: reservationIdField,
          grain: grainField,
        })
        .strict(),
      execute: (i) =>
        client.reservationsSummariesListByReservationOrderAndReservation({
          ...withQuery(i),
          reservationOrderId: i.reservationOrderId,
          reservationId: i.reservationId,
          grain: i.grain,
        }),
    }),
    defineTool({
      name: "operations_list",
      description: `Lists all available consumption REST API operations (GET ${P.operations}).`,
      method: "GET",
      path: P.operations,
      operationId: "Operations_List",
      inputSchema: z.object({ ...queryFields }).strict(),
      execute: (i) => client.operationsList(withQuery(i)),
    }),
    defineTool({
      name: "aggregated_cost_get_for_billing_period_by_management_group",
      description: `Aggregate cost of a management group and its children by billing period (GET ${P.aggregatedCostPeriod}).`,
      method: "GET",
      path: P.aggregatedCostPeriod,
      operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
      inputSchema: z
        .object({
          ...queryFields,
          managementGroupId: managementGroupIdField,
          billingPeriodName: billingPeriodNameField,
        })
        .strict(),
      execute: (i) =>
        client.aggregatedCostGetForBillingPeriodByManagementGroup({
          ...withQuery(i),
          managementGroupId: i.managementGroupId,
          billingPeriodName: i.billingPeriodName,
        }),
    }),
    defineTool({
      name: "aggregated_cost_get_by_management_group",
      description: `Aggregate cost of a management group and its children for the current period (GET ${P.aggregatedCost}).`,
      method: "GET",
      path: P.aggregatedCost,
      operationId: "AggregatedCost_GetByManagementGroup",
      inputSchema: z.object({ ...queryFields, managementGroupId: managementGroupIdField }).strict(),
      execute: (i) =>
        client.aggregatedCostGetByManagementGroup({
          ...withQuery(i),
          managementGroupId: i.managementGroupId,
        }),
    }),
    defineTool({
      name: "price_sheet_get_by_billing_period",
      description: `Gets the price sheet for a subscription and billing period (GET ${P.priceSheetPeriod}).`,
      method: "GET",
      path: P.priceSheetPeriod,
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: z
        .object({
          ...queryFields,
          subscriptionId: subscriptionIdField,
          billingPeriodName: billingPeriodNameField,
        })
        .strict(),
      execute: (i) =>
        client.priceSheetGetByBillingPeriod({
          ...withQuery(i),
          subscriptionId: i.subscriptionId,
          billingPeriodName: i.billingPeriodName,
        }),
    }),
    defineTool({
      name: "forecasts_list",
      description: `Lists the forecast charges by subscriptionId (GET ${P.forecasts}).`,
      method: "GET",
      path: P.forecasts,
      operationId: "Forecasts_List",
      inputSchema: z.object({ ...queryFields, subscriptionId: subscriptionIdField }).strict(),
      execute: (i) => client.forecastsList({ ...withQuery(i), subscriptionId: i.subscriptionId }),
    }),
    defineTool({
      name: "price_sheet_get",
      description: `Gets the price sheet for a subscription (GET ${P.priceSheet}).`,
      method: "GET",
      path: P.priceSheet,
      operationId: "PriceSheet_Get",
      inputSchema: z.object({ ...queryFields, subscriptionId: subscriptionIdField }).strict(),
      execute: (i) => client.priceSheetGet({ ...withQuery(i), subscriptionId: i.subscriptionId }),
    }),
    defineTool({
      name: "reservation_recommendations_list",
      description: `Lists reserved instance purchase recommendations for a subscription (GET ${P.reservationRecommendations}).`,
      method: "GET",
      path: P.reservationRecommendations,
      operationId: "ReservationRecommendations_List",
      inputSchema: z.object({ ...queryFields, subscriptionId: subscriptionIdField }).strict(),
      execute: (i) => client.reservationRecommendationsList({ ...withQuery(i), subscriptionId: i.subscriptionId }),
    }),
    defineTool({
      name: "budgets_list",
      description: `Lists all budgets for the defined scope (GET ${P.budgets}).`,
      method: "GET",
      path: P.budgets,
      operationId: "Budgets_List",
      inputSchema: z.object({ ...queryFields, scope: scopeField }).strict(),
      execute: (i) => client.budgetsList({ ...withQuery(i), scope: i.scope }),
    }),
    defineTool({
      name: "budgets_delete",
      description: `Deletes a budget (DELETE ${P.budget}).`,
      method: "DELETE",
      path: P.budget,
      operationId: "Budgets_Delete",
      inputSchema: z.object({ ...queryFields, scope: scopeField, budgetName: budgetNameField }).strict(),
      execute: (i) => client.budgetsDelete({ ...withQuery(i), scope: i.scope, budgetName: i.budgetName }),
    }),
    defineTool({
      name: "budgets_get",
      description: `Gets the budget for the scope by budget name (GET ${P.budget}).`,
      method: "GET",
      path: P.budget,
      operationId: "Budgets_Get",
      inputSchema: z.object({ ...queryFields, scope: scopeField, budgetName: budgetNameField }).strict(),
      execute: (i) => client.budgetsGet({ ...withQuery(i), scope: i.scope, budgetName: i.budgetName }),
    }),
    defineTool({
      name: "budgets_create_or_update",
      description: `Creates or updates a budget (PUT ${P.budget}).`,
      method: "PUT",
      path: P.budget,
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: z
        .object({
          ...queryFields,
          scope: scopeField,
          budgetName: budgetNameField,
          budget: budgetSchema,
        })
        .strict(),
      execute: (i) =>
        client.budgetsCreateOrUpdate({ ...withQuery(i), scope: i.scope, budgetName: i.budgetName }, i.budget),
    }),
    defineTool({
      name: "charges_list_by_scope",
      description: `Lists the charges for the defined scope (GET ${P.charges}).`,
      method: "GET",
      path: P.charges,
      operationId: "Charges_ListByScope",
      inputSchema: z.object({ ...queryFields, scope: scopeField }).strict(),
      execute: (i) => client.chargesListByScope({ ...withQuery(i), scope: i.scope }),
    }),
    defineTool({
      name: "marketplaces_list",
      description: `Lists the marketplaces for a scope (GET ${P.marketplaces}).`,
      method: "GET",
      path: P.marketplaces,
      operationId: "Marketplaces_List",
      inputSchema: z.object({ ...queryFields, scope: scopeField }).strict(),
      execute: (i) => client.marketplacesList({ ...withQuery(i), scope: i.scope }),
    }),
    defineTool({
      name: "tags_get",
      description: `Gets all available tag keys for the defined scope (GET ${P.tags}).`,
      method: "GET",
      path: P.tags,
      operationId: "Tags_Get",
      inputSchema: z.object({ ...queryFields, scope: scopeField }).strict(),
      execute: (i) => client.tagsGet({ ...withQuery(i), scope: i.scope }),
    }),
    defineTool({
      name: "usage_details_list",
      description: `Lists the usage details for the defined scope (GET ${P.usageDetails}).`,
      method: "GET",
      path: P.usageDetails,
      operationId: "UsageDetails_List",
      inputSchema: z.object({ ...queryFields, scope: scopeField, metric: metricField }).strict(),
      execute: (i) => client.usageDetailsList({ ...withQuery(i), scope: i.scope, metric: i.metric }),
    }),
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

/** Names of every MCP tool in the default catalogue. */
export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);

/** Look up a tool of the default catalogue by OpenAPI operationId. */
export function findToolByOperationId(operationId: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.operationId === operationId);
}

/** Look up a tool of the default catalogue by name. */
export function findToolByName(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Every `(METHOD, path)` pair exposed by the default MCP catalogue. */
export function listToolEndpoints(): readonly string[] {
  return MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
}

export type { ClientOptions, JsonValue };
