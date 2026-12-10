import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Balance,
  type Budget,
  type BudgetsListResult,
  type ChargeSummary,
  type ClientOptions,
  type ForecastsListResult,
  type ManagementGroupAggregatedCostResult,
  type MarketplacesListResult,
  type OperationListResult,
  type PriceSheetResult,
  type ReservationDetailsListResult,
  type ReservationRecommendationsListResult,
  type ReservationSummariesListResult,
  type TagsResult,
  type UsageDetailsDownloadResponse,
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

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CONSUMPTION = "/providers/Microsoft.Consumption";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const BILLING_ACCOUNTS = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const MANAGEMENT_GROUPS = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const RESERVATION_ORDERS = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATION_SCOPES = `${RESERVATION_ORDERS}/reservations/{reservationId}`;
const SCOPE = "/{scope}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription ID");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version override (defaults to 2019-05-01-preview)");
const billingAccountIdSchema = z.string().min(1).max(256).describe("BillingAccount ID");
const billingPeriodNameSchema = z.string().min(1).max(64).describe("Billing Period Name");
const managementGroupIdSchema = z.string().min(1).max(256).describe("Azure Management Group ID");
const reservationOrderIdSchema = z.string().min(1).max(256).describe("Order Id of the reservation");
const reservationIdSchema = z.string().min(1).max(256).describe("Id of the reservation");
const scopeSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^\/?[A-Za-z0-9._~/-]+$/)
  .describe(
    "The ARM scope, e.g. 'subscriptions/{subscriptionId}' or 'providers/Microsoft.Billing/billingAccounts/{billingAccountId}'"
  );
const budgetNameSchema = z.string().min(1).max(64).describe("Budget Name");
const filterSchema = z.string().min(1).optional().describe("OData $filter expression");
const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly");
const metricSchema = z
  .enum(["actualcost", "amortizedcost", "usage"])
  .optional()
  .describe("Allows to select different type of cost/usage records");
const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("May be used to limit the number of results");
const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Skiptoken from a previous response nextLink");
const expandSchema = z.string().min(1).optional().describe("OData $expand expression");
const apiVersionField = { apiVersion: apiVersionSchema };

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

type ToolFactory = (client: OrchidClient) => McpTool;

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): ToolFactory {
  return (client) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.invoke(client, parsed)),
  });
}

const billingAccountSchema = z.object({ billingAccountId: billingAccountIdSchema, ...apiVersionField }).strict();
const billingAccountPeriodSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    billingPeriodName: billingPeriodNameSchema,
    ...apiVersionField,
  })
  .strict();
const reservationOrderSchema = z
  .object({ reservationOrderId: reservationOrderIdSchema, ...apiVersionField })
  .strict();
const reservationSchema = z
  .object({ reservationOrderId: reservationOrderIdSchema, reservationId: reservationIdSchema, ...apiVersionField })
  .strict();
const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, ...apiVersionField }).strict();
const scopeSchemaObj = z.object({ scope: scopeSchema, ...apiVersionField }).strict();
const budgetSchema = z.object({ scope: scopeSchema, budgetName: budgetNameSchema, ...apiVersionField }).strict();

const TOOL_DEFS: readonly ToolFactory[] = [
  defineTool({
    name: "balances_get_for_billing_period_by_billing_account",
    description: "Gets the balances for a scope by billing period and billingAccountId.",
    method: "GET",
    path: `${BILLING_ACCOUNTS}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances`,
    operationId: "Balances_GetForBillingPeriodByBillingAccount",
    inputSchema: billingAccountPeriodSchema,
    invoke: (client, parsed): Promise<Balance> =>
      client.balancesGetForBillingPeriodByBillingAccount(
        { billingAccountId: parsed.billingAccountId, billingPeriodName: parsed.billingPeriodName },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "balances_get_by_billing_account",
    description: "Gets the balances for a scope by billingAccountId.",
    method: "GET",
    path: `${BILLING_ACCOUNTS}/providers/Microsoft.Consumption/balances`,
    operationId: "Balances_GetByBillingAccount",
    inputSchema: billingAccountSchema,
    invoke: (client, parsed): Promise<Balance> =>
      client.balancesGetByBillingAccount({ billingAccountId: parsed.billingAccountId }, { apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "reservations_details_list_by_reservation_order",
    description: "Lists the reservations details for the provided date range.",
    method: "GET",
    path: `${RESERVATION_ORDERS}/providers/Microsoft.Consumption/reservationDetails`,
    operationId: "ReservationsDetails_ListByReservationOrder",
    inputSchema: reservationOrderSchema.extend({ filter: z.string().min(1).describe("Reservation date filter") }).strict(),
    invoke: (client, parsed): Promise<ReservationDetailsListResult> =>
      client.reservationsDetailsListByReservationOrder(
        { reservationOrderId: parsed.reservationOrderId, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "reservations_summaries_list_by_reservation_order",
    description: "Lists the reservations summaries for daily or monthly grain.",
    method: "GET",
    path: `${RESERVATION_ORDERS}/providers/Microsoft.Consumption/reservationSummaries`,
    operationId: "ReservationsSummaries_ListByReservationOrder",
    inputSchema: reservationOrderSchema
      .extend({ grain: grainSchema, filter: z.string().min(1).optional().describe("Reservation date filter") })
      .strict(),
    invoke: (client, parsed): Promise<ReservationSummariesListResult> =>
      client.reservationsSummariesListByReservationOrder(
        { reservationOrderId: parsed.reservationOrderId, grain: parsed.grain, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "reservations_details_list_by_reservation_order_and_reservation",
    description: "Lists the reservations details for one reservation inside an order.",
    method: "GET",
    path: `${RESERVATION_SCOPES}/providers/Microsoft.Consumption/reservationDetails`,
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
    inputSchema: reservationSchema.extend({ filter: z.string().min(1).describe("Reservation date filter") }).strict(),
    invoke: (client, parsed): Promise<ReservationDetailsListResult> =>
      client.reservationsDetailsListByReservationOrderAndReservation(
        {
          reservationOrderId: parsed.reservationOrderId,
          reservationId: parsed.reservationId,
          filter: parsed.filter,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "reservations_summaries_list_by_reservation_order_and_reservation",
    description: "Lists the reservations summaries for one reservation inside an order.",
    method: "GET",
    path: `${RESERVATION_SCOPES}/providers/Microsoft.Consumption/reservationSummaries`,
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
    inputSchema: reservationSchema
      .extend({ grain: grainSchema, filter: z.string().min(1).optional().describe("Reservation date filter") })
      .strict(),
    invoke: (client, parsed): Promise<ReservationSummariesListResult> =>
      client.reservationsSummariesListByReservationOrderAndReservation(
        {
          reservationOrderId: parsed.reservationOrderId,
          reservationId: parsed.reservationId,
          grain: parsed.grain,
          filter: parsed.filter,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "operations_list",
    description: "Lists all of the available consumption REST API operations.",
    method: "GET",
    path: `${CONSUMPTION}/operations`,
    operationId: "Operations_List",
    inputSchema: z.object({ ...apiVersionField }).strict(),
    invoke: (client, parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "aggregated_cost_get_for_billing_period_by_management_group",
    description: "Provides the aggregate cost of a management group and all child management groups by billing period.",
    method: "GET",
    path: `${MANAGEMENT_GROUPS}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost`,
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
    inputSchema: z
      .object({
        managementGroupId: managementGroupIdSchema,
        billingPeriodName: billingPeriodNameSchema,
        ...apiVersionField,
      })
      .strict(),
    invoke: (client, parsed): Promise<ManagementGroupAggregatedCostResult> =>
      client.aggregatedCostGetForBillingPeriodByManagementGroup(
        { managementGroupId: parsed.managementGroupId, billingPeriodName: parsed.billingPeriodName },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "aggregated_cost_get_by_management_group",
    description: "Provides the aggregate cost of a management group and all child management groups.",
    method: "GET",
    path: `${MANAGEMENT_GROUPS}/providers/Microsoft.Consumption/aggregatedcost`,
    operationId: "AggregatedCost_GetByManagementGroup",
    inputSchema: z
      .object({ managementGroupId: managementGroupIdSchema, filter: filterSchema, ...apiVersionField })
      .strict(),
    invoke: (client, parsed): Promise<ManagementGroupAggregatedCostResult> =>
      client.aggregatedCostGetByManagementGroup(
        { managementGroupId: parsed.managementGroupId, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "price_sheet_get_by_billing_period",
    description: "Get the price sheet for a scope by subscriptionId and billing period.",
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`,
    operationId: "PriceSheet_GetByBillingPeriod",
    inputSchema: z
      .object({
        subscriptionId: subscriptionIdSchema,
        billingPeriodName: billingPeriodNameSchema,
        expand: expandSchema,
        top: topSchema,
        skiptoken: skiptokenSchema,
        ...apiVersionField,
      })
      .strict(),
    invoke: (client, parsed): Promise<PriceSheetResult> =>
      client.priceSheetGetByBillingPeriod(
        {
          subscriptionId: parsed.subscriptionId,
          billingPeriodName: parsed.billingPeriodName,
          expand: parsed.expand,
          top: parsed.top,
          skiptoken: parsed.skiptoken,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "forecasts_list",
    description: "Lists the forecast charges by subscriptionId.",
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.Consumption/forecasts`,
    operationId: "Forecasts_List",
    inputSchema: subscriptionSchema.extend({ filter: filterSchema }).strict(),
    invoke: (client, parsed): Promise<ForecastsListResult> =>
      client.forecastsList(
        { subscriptionId: parsed.subscriptionId, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "price_sheet_get",
    description: "Gets the price sheet for a scope by subscriptionId.",
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.Consumption/pricesheets/default`,
    operationId: "PriceSheet_Get",
    inputSchema: subscriptionSchema
      .extend({ expand: expandSchema, top: topSchema, skiptoken: skiptokenSchema })
      .strict(),
    invoke: (client, parsed): Promise<PriceSheetResult> =>
      client.priceSheetGet(
        {
          subscriptionId: parsed.subscriptionId,
          expand: parsed.expand,
          top: parsed.top,
          skiptoken: parsed.skiptoken,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "reservation_recommendations_list",
    description: "List of recommendations for purchasing reserved instances.",
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.Consumption/reservationRecommendations`,
    operationId: "ReservationRecommendations_List",
    inputSchema: subscriptionSchema.extend({ filter: filterSchema }).strict(),
    invoke: (client, parsed): Promise<ReservationRecommendationsListResult> =>
      client.reservationRecommendationsList(
        { subscriptionId: parsed.subscriptionId, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "budgets_list",
    description: "Lists all budgets for the defined scope.",
    method: "GET",
    path: `${SCOPE}/providers/Microsoft.Consumption/budgets`,
    operationId: "Budgets_List",
    inputSchema: scopeSchemaObj,
    invoke: (client, parsed): Promise<BudgetsListResult> =>
      client.budgetsList({ scope: parsed.scope }, { apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "budgets_delete",
    description: "The operation to delete a budget.",
    method: "DELETE",
    path: `${SCOPE}/providers/Microsoft.Consumption/budgets/{budgetName}`,
    operationId: "Budgets_Delete",
    inputSchema: budgetSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.budgetsDelete(
        { scope: parsed.scope, budgetName: parsed.budgetName },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "budgets_get",
    description: "Gets the budget for the scope by budget name.",
    method: "GET",
    path: `${SCOPE}/providers/Microsoft.Consumption/budgets/{budgetName}`,
    operationId: "Budgets_Get",
    inputSchema: budgetSchema,
    invoke: (client, parsed): Promise<Budget> =>
      client.budgetsGet({ scope: parsed.scope, budgetName: parsed.budgetName }, { apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "budgets_create_or_update",
    description: "The operation to create or update a budget.",
    method: "PUT",
    path: `${SCOPE}/providers/Microsoft.Consumption/budgets/{budgetName}`,
    operationId: "Budgets_CreateOrUpdate",
    inputSchema: budgetSchema
      .extend({
        budget: z
          .object({
            eTag: z.string().optional().describe("eTag of the resource"),
            properties: z.record(z.unknown()).optional().describe("Budget properties payload"),
          })
          .strict(),
      })
      .strict(),
    invoke: (client, parsed): Promise<Budget> =>
      client.budgetsCreateOrUpdate(
        { scope: parsed.scope, budgetName: parsed.budgetName },
        { eTag: parsed.budget.eTag, properties: parsed.budget.properties as Budget["properties"] },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "charges_list_by_scope",
    description: "Lists the charges based for the defined scope.",
    method: "GET",
    path: `${SCOPE}/providers/Microsoft.Consumption/charges`,
    operationId: "Charges_ListByScope",
    inputSchema: z.object({ scope: scopeSchema, filter: filterSchema, ...apiVersionField }).strict(),
    invoke: (client, parsed): Promise<ChargeSummary> =>
      client.chargesListByScope(
        { scope: parsed.scope, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "marketplaces_list",
    description: "Lists the marketplaces for a scope at the defined scope.",
    method: "GET",
    path: `${SCOPE}/providers/Microsoft.Consumption/marketplaces`,
    operationId: "Marketplaces_List",
    inputSchema: z
      .object({
        scope: scopeSchema,
        filter: filterSchema,
        top: topSchema,
        skiptoken: skiptokenSchema,
        ...apiVersionField,
      })
      .strict(),
    invoke: (client, parsed): Promise<MarketplacesListResult> =>
      client.marketplacesList(
        { scope: parsed.scope, filter: parsed.filter, top: parsed.top, skiptoken: parsed.skiptoken },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "tags_get",
    description: "Get all available tag keys for the defined scope.",
    method: "GET",
    path: `${SCOPE}/providers/Microsoft.Consumption/tags`,
    operationId: "Tags_Get",
    inputSchema: scopeSchemaObj,
    invoke: (client, parsed): Promise<TagsResult> =>
      client.tagsGet({ scope: parsed.scope }, { apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "usage_details_list",
    description: "Lists the usage details for the defined scope.",
    method: "GET",
    path: `${SCOPE}/providers/Microsoft.Consumption/usageDetails`,
    operationId: "UsageDetails_List",
    inputSchema: z
      .object({
        scope: scopeSchema,
        expand: expandSchema,
        filter: filterSchema,
        skiptoken: skiptokenSchema,
        top: topSchema,
        metric: metricSchema,
        ...apiVersionField,
      })
      .strict(),
    invoke: (client, parsed): Promise<UsageDetailsListResult> =>
      client.usageDetailsList(
        {
          scope: parsed.scope,
          expand: parsed.expand,
          filter: parsed.filter,
          skiptoken: parsed.skiptoken,
          top: parsed.top,
          metric: parsed.metric,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "usage_details_download",
    description: "Download usage details data (long running operation).",
    method: "POST",
    path: `${SCOPE}/providers/Microsoft.Consumption/usageDetails/download`,
    operationId: "UsageDetails_Download",
    inputSchema: z
      .object({ scope: scopeSchema, metric: metricSchema, filter: filterSchema, ...apiVersionField })
      .strict(),
    invoke: (client, parsed): Promise<UsageDetailsDownloadResponse> =>
      client.usageDetailsDownload(
        { scope: parsed.scope, metric: parsed.metric, filter: parsed.filter },
        { apiVersion: parsed.apiVersion }
      ),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((factory) => factory(client));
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

export type { ClientOptions };
