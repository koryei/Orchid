import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type Balance,
  type Budget,
  type ChargeSummary,
  type ClientOptions,
  type Forecast,
  type ListResult,
  type ManagementGroupAggregatedCostResult,
  type Marketplace,
  type Operation,
  type PriceSheetResult,
  type ReservationDetail,
  type ReservationRecommendation,
  type ReservationSummary,
  type TagsResult,
  type UsageDetail,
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

/** Semantic MCP server exposing every operation of the Consumption RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2019-05-01-swagger";
const SERVER_VERSION = "0.0.1";

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  const spec = endpoint(config.operationId);
  return {
    name: config.name,
    description: config.description,
    method: spec.method,
    path: spec.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input: unknown) => run(config.inputSchema, input, config.execute),
  };
}

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2019-05-01");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData style $filter expression supported by the operation");

const requiredFilterSchema = z
  .string()
  .min(1)
  .describe("OData style $filter expression, e.g. properties/usageDate ge '2017-10-01'");

const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly");

const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token taken from a previous nextLink response");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData $expand expression, e.g. meterDetails");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope associated with the operation, e.g. subscriptions/{subscriptionId} or " +
      "providers/Microsoft.Billing/billingAccounts/{billingAccountId}"
  );

const billingAccountIdSchema = z.string().min(1).describe("Billing account ID");
const billingPeriodNameSchema = z.string().min(1).describe("Billing period name, e.g. 201702");
const subscriptionIdSchema = z.string().min(1).describe("Azure subscription ID");
const managementGroupIdSchema = z.string().min(1).describe("Azure management group ID");
const reservationOrderIdSchema = z.string().min(1).describe("Order id of the reservation");
const reservationIdSchema = z.string().min(1).describe("Id of the reservation");
const budgetNameSchema = z.string().min(1).describe("Budget name");

const budgetBodySchema: z.ZodType<Budget> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    eTag: z.string().optional(),
    properties: z
      .object({
        amount: z.number(),
        category: z.enum(["Cost", "Usage"]),
        timeGrain: z.enum([
          "Monthly",
          "Quarterly",
          "Annually",
          "BillingMonth",
          "BillingQuarter",
          "BillingAnnual",
        ]),
        timePeriod: z
          .object({
            startDate: z.string().min(1),
            endDate: z.string().min(1).optional(),
          })
          .strict(),
        currentSpend: z
          .object({ amount: z.number().optional(), unit: z.string().optional() })
          .strict()
          .optional(),
        filters: z
          .object({
            meters: z.array(z.string()).max(10).optional(),
            resourceGroups: z.array(z.string()).max(10).optional(),
            resources: z.array(z.string()).max(10).optional(),
            tags: z.record(z.array(z.string())).optional(),
          })
          .strict()
          .optional(),
        notifications: z
          .record(
            z
              .object({
                enabled: z.boolean(),
                operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
                threshold: z.number(),
                contactEmails: z.array(z.string().min(1)).min(1).max(50),
                contactGroups: z.array(z.string().min(1)).max(50).optional(),
                contactRoles: z.array(z.string().min(1)).optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "balances_get_for_billing_period_by_billing_account",
      description:
        "Gets the balances for a scope by billing period and billingAccountId (available for May 1, 2014 or later).",
      operationId: "Balances_GetForBillingPeriodByBillingAccount",
      inputSchema: z
        .object({
          billingAccountId: billingAccountIdSchema,
          billingPeriodName: billingPeriodNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<Balance> =>
        client.balancesGetForBillingPeriodByBillingAccount({
          billingAccountId: input.billingAccountId,
          billingPeriodName: input.billingPeriodName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "balances_get_by_billing_account",
      description: "Gets the balances for a scope by billingAccountId (available for May 1, 2014 or later).",
      operationId: "Balances_GetByBillingAccount",
      inputSchema: z
        .object({ billingAccountId: billingAccountIdSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (input): Promise<Balance> =>
        client.balancesGetByBillingAccount({
          billingAccountId: input.billingAccountId,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservations_details_list_by_billing_account_id",
      description: "Lists the reservation details for a provided date range at billing account scope.",
      operationId: "ReservationsDetails_ListByBillingAccountId",
      inputSchema: z
        .object({
          billingAccountId: billingAccountIdSchema,
          filter: requiredFilterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationDetail>> =>
        client.reservationsDetailsListByBillingAccountId({
          billingAccountId: input.billingAccountId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_billing_account_id",
      description: "Lists the reservation summaries for daily or monthly grain at billing account scope.",
      operationId: "ReservationsSummaries_ListByBillingAccountId",
      inputSchema: z
        .object({
          billingAccountId: billingAccountIdSchema,
          grain: grainSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationSummary>> =>
        client.reservationsSummariesListByBillingAccountId({
          billingAccountId: input.billingAccountId,
          grain: input.grain,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservation_recommendations_list_by_billing_account_id",
      description: "Lists recommendations for purchasing reserved instances at billing account scope.",
      operationId: "ReservationRecommendations_ListByBillingAccountId",
      inputSchema: z
        .object({
          billingAccountId: billingAccountIdSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationRecommendation>> =>
        client.reservationRecommendationsListByBillingAccountId({
          billingAccountId: input.billingAccountId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservations_details_list_by_reservation_order",
      description: "Lists the reservation details for a provided date range by reservation order.",
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: z
        .object({
          reservationOrderId: reservationOrderIdSchema,
          filter: requiredFilterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationDetail>> =>
        client.reservationsDetailsListByReservationOrder({
          reservationOrderId: input.reservationOrderId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_reservation_order",
      description: "Lists the reservation summaries for daily or monthly grain by reservation order.",
      operationId: "ReservationsSummaries_ListByReservationOrder",
      inputSchema: z
        .object({
          reservationOrderId: reservationOrderIdSchema,
          grain: grainSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationSummary>> =>
        client.reservationsSummariesListByReservationOrder({
          reservationOrderId: input.reservationOrderId,
          grain: input.grain,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description: "Lists the reservation details for a provided date range by order and reservation.",
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: z
        .object({
          reservationOrderId: reservationOrderIdSchema,
          reservationId: reservationIdSchema,
          filter: requiredFilterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationDetail>> =>
        client.reservationsDetailsListByReservationOrderAndReservation({
          reservationOrderId: input.reservationOrderId,
          reservationId: input.reservationId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_reservation_order_and_reservation",
      description:
        "Lists the reservation summaries for daily or monthly grain by reservation order and reservation.",
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: z
        .object({
          reservationOrderId: reservationOrderIdSchema,
          reservationId: reservationIdSchema,
          grain: grainSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationSummary>> =>
        client.reservationsSummariesListByReservationOrderAndReservation({
          reservationOrderId: input.reservationOrderId,
          reservationId: input.reservationId,
          grain: input.grain,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "operations_list",
      description: "Lists all of the available Consumption REST API operations.",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      execute: (input): Promise<ListResult<Operation>> =>
        client.operationsList({ apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "aggregated_cost_get_for_billing_period_by_management_group",
      description:
        "Provides the aggregate cost of a management group and all child management groups by billing period.",
      operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
      inputSchema: z
        .object({
          managementGroupId: managementGroupIdSchema,
          billingPeriodName: billingPeriodNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ManagementGroupAggregatedCostResult> =>
        client.aggregatedCostGetForBillingPeriodByManagementGroup({
          managementGroupId: input.managementGroupId,
          billingPeriodName: input.billingPeriodName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "aggregated_cost_get_by_management_group",
      description:
        "Provides the aggregate cost of a management group and all child management groups by current billing period.",
      operationId: "AggregatedCost_GetByManagementGroup",
      inputSchema: z
        .object({
          managementGroupId: managementGroupIdSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ManagementGroupAggregatedCostResult> =>
        client.aggregatedCostGetByManagementGroup({
          managementGroupId: input.managementGroupId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "price_sheet_get_by_billing_period",
      description: "Gets the price sheet for a scope by subscriptionId and billing period.",
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          billingPeriodName: billingPeriodNameSchema,
          expand: expandSchema,
          skiptoken: skiptokenSchema,
          top: topSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<PriceSheetResult> =>
        client.priceSheetGetByBillingPeriod({
          subscriptionId: input.subscriptionId,
          billingPeriodName: input.billingPeriodName,
          expand: input.expand,
          skiptoken: input.skiptoken,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "forecasts_list",
      description: "Lists the forecast charges by subscriptionId.",
      operationId: "Forecasts_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<Forecast>> =>
        client.forecastsList({
          subscriptionId: input.subscriptionId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "price_sheet_get",
      description: "Gets the price sheet for a scope by subscriptionId.",
      operationId: "PriceSheet_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          expand: expandSchema,
          skiptoken: skiptokenSchema,
          top: topSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<PriceSheetResult> =>
        client.priceSheetGet({
          subscriptionId: input.subscriptionId,
          expand: input.expand,
          skiptoken: input.skiptoken,
          top: input.top,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "reservation_recommendations_list",
      description: "Lists recommendations for purchasing reserved instances by subscription.",
      operationId: "ReservationRecommendations_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          filter: filterSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<ReservationRecommendation>> =>
        client.reservationRecommendationsList({
          subscriptionId: input.subscriptionId,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "budgets_list",
      description: "Lists all budgets for the defined scope.",
      operationId: "Budgets_List",
      inputSchema: z.object({ scope: scopeSchema, apiVersion: apiVersionSchema }).strict(),
      execute: (input): Promise<ListResult<Budget>> =>
        client.budgetsList({ scope: input.scope, apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "budgets_delete",
      description: "Deletes a budget at the defined scope.",
      operationId: "Budgets_Delete",
      inputSchema: z
        .object({
          scope: scopeSchema,
          budgetName: budgetNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<undefined> =>
        client.budgetsDelete({
          scope: input.scope,
          budgetName: input.budgetName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "budgets_get",
      description: "Gets the budget for the scope by budget name.",
      operationId: "Budgets_Get",
      inputSchema: z
        .object({
          scope: scopeSchema,
          budgetName: budgetNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<Budget> =>
        client.budgetsGet({
          scope: input.scope,
          budgetName: input.budgetName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "budgets_create_or_update",
      description: "Creates or updates a budget. Updates require the latest eTag from a get operation.",
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: z
        .object({
          scope: scopeSchema,
          budgetName: budgetNameSchema,
          body: budgetBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<Budget> =>
        client.budgetsCreateOrUpdate({
          scope: input.scope,
          budgetName: input.budgetName,
          body: input.body,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "charges_list_by_scope",
      description: "Lists the charges for the defined scope.",
      operationId: "Charges_ListByScope",
      inputSchema: z
        .object({ scope: scopeSchema, filter: filterSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: (input): Promise<ChargeSummary> =>
        client.chargesListByScope({
          scope: input.scope,
          filter: input.filter,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "marketplaces_list",
      description: "Lists the marketplaces for a scope (available for May 1, 2014 or later).",
      operationId: "Marketplaces_List",
      inputSchema: z
        .object({
          scope: scopeSchema,
          filter: filterSchema,
          top: topSchema,
          skiptoken: skiptokenSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<Marketplace>> =>
        client.marketplacesList({
          scope: input.scope,
          filter: input.filter,
          top: input.top,
          skiptoken: input.skiptoken,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "tags_get",
      description: "Gets all available tag keys for the defined scope.",
      operationId: "Tags_Get",
      inputSchema: z.object({ scope: scopeSchema, apiVersion: apiVersionSchema }).strict(),
      execute: (input): Promise<TagsResult> =>
        client.tagsGet({ scope: input.scope, apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "usage_details_list",
      description: "Lists the usage details for the defined scope (available for May 1, 2014 or later).",
      operationId: "UsageDetails_List",
      inputSchema: z
        .object({
          scope: scopeSchema,
          expand: expandSchema,
          filter: filterSchema,
          skiptoken: skiptokenSchema,
          top: topSchema,
          metric: z
            .enum(["actualcost", "amortizedcost", "usage"])
            .optional()
            .describe("Selects the type of cost/usage records returned"),
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: (input): Promise<ListResult<UsageDetail>> =>
        client.usageDetailsList({
          scope: input.scope,
          expand: input.expand,
          filter: input.filter,
          skiptoken: input.skiptoken,
          top: input.top,
          metric: input.metric,
          apiVersion: input.apiVersion,
        }),
    }),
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
