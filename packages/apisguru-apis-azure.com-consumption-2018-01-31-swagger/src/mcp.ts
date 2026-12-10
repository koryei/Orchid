import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Budget,
  type BudgetsListResult,
  type ClientOptions,
  type MarketplacesListResult,
  type OperationListResult,
  type PriceSheetResult,
  type ReservationDetailsListResult,
  type ReservationSummariesListResult,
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

/** Semantic MCP server exposing every operation of the Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-01-31-swagger";
const SERVER_VERSION = "0.0.1";

const RESERVATION_ORDER_PATH = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATION_PATH = `${RESERVATION_ORDER_PATH}/reservations/{reservationId}`;
const CONSUMPTION_PATH = "/providers/Microsoft.Consumption";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const BILLING_PERIOD_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}`;
const SUBSCRIPTION_BUDGETS_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Consumption/budgets`;
const RESOURCE_GROUP_BUDGETS_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2018-01-31");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure Subscription ID used as the ARM scope of the request");

const billingPeriodNameSchema = z
  .string()
  .min(1)
  .describe("Billing period name, for example 201801");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Azure resource group name used as the ARM scope of the request");

const budgetNameSchema = z.string().min(1).describe("Name of the budget resource");

const reservationOrderIdSchema = z.string().min(1).describe("Order Id of the reservation");

const reservationIdSchema = z.string().min(1).describe("Id of the reservation");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter expression, e.g. properties/usageDate ge '2017-10-01'");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated list of properties to expand in the response");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return");

const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token taken from a previous response nextLink");

const pageableShape = {
  apiVersion: apiVersionSchema,
  filter: filterSchema,
  expand: expandSchema,
  top: topSchema,
  skiptoken: skiptokenSchema,
};

const reservationDetailsFilterSchema = z
  .string()
  .min(1)
  .describe(
    "Required date range filter on properties/UsageDate supporting 'le' and 'ge', e.g. properties/usageDate ge '2017-10-01' AND properties/usageDate le '2017-12-05'"
  );

const reservationDetailsSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema.optional(),
    filter: reservationDetailsFilterSchema,
    apiVersion: apiVersionSchema,
    top: topSchema,
    skiptoken: skiptokenSchema,
  })
  .strict();

const reservationSummariesSchema = z
  .object({
    reservationOrderId: reservationOrderIdSchema,
    reservationId: reservationIdSchema.optional(),
    grain: z.enum(["daily", "monthly"]).describe("Granularity of the reservation summaries"),
    filter: filterSchema,
    apiVersion: apiVersionSchema,
    top: topSchema,
    skiptoken: skiptokenSchema,
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ...pageableShape,
  })
  .strict();

const billingPeriodListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    billingPeriodName: billingPeriodNameSchema,
    ...pageableShape,
  })
  .strict();

const budgetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    budgetName: budgetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupBudgetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    budgetName: budgetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const budgetBodySchema = z
  .object({
    eTag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        amount: z.number().optional(),
        category: z.enum(["Cost", "Usage"]).optional(),
        currentSpend: z
          .object({ amount: z.number().optional(), unit: z.string().optional() })
          .optional(),
        filters: z
          .object({
            meters: z.array(z.string()).optional(),
            resourceGroups: z.array(z.string()).optional(),
            resources: z.array(z.string()).optional(),
          })
          .optional(),
        notifications: z
          .record(
            z.object({
              contactEmails: z.array(z.string()).optional(),
              contactGroups: z.array(z.string()).optional(),
              contactRoles: z.array(z.string()).optional(),
              enabled: z.boolean().optional(),
              operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]).optional(),
              threshold: z.number().optional(),
            })
          )
          .optional(),
        timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]).optional(),
        timePeriod: z
          .object({ endDate: z.string().optional(), startDate: z.string().optional() })
          .optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Budget payload sent in the request body");

const subscriptionBudgetPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    budgetName: budgetNameSchema,
    body: budgetBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupBudgetPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    budgetName: budgetNameSchema,
    body: budgetBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "reservations_details_list_by_reservation_order",
      description:
        "Lists the reservation details for a reservation order and date range from GET " +
        `${RESERVATION_ORDER_PATH}${CONSUMPTION_PATH}/reservationDetails.`,
      method: "GET",
      path: `${RESERVATION_ORDER_PATH}${CONSUMPTION_PATH}/reservationDetails`,
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: reservationDetailsSchema,
      handler: (input) =>
        run(reservationDetailsSchema, input, async (parsed): Promise<ReservationDetailsListResult> =>
          client.reservationsDetailsListByReservationOrder({
            reservationOrderId: parsed.reservationOrderId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "reservations_summaries_list_by_reservation_order",
      description:
        "Lists the reservation summaries for a reservation order at daily or monthly grain from GET " +
        `${RESERVATION_ORDER_PATH}${CONSUMPTION_PATH}/reservationSummaries.`,
      method: "GET",
      path: `${RESERVATION_ORDER_PATH}${CONSUMPTION_PATH}/reservationSummaries`,
      operationId: "ReservationsSummaries_ListByReservationOrder",
      inputSchema: reservationSummariesSchema,
      handler: (input) =>
        run(reservationSummariesSchema, input, async (parsed): Promise<ReservationSummariesListResult> =>
          client.reservationsSummariesListByReservationOrder({
            reservationOrderId: parsed.reservationOrderId,
            grain: parsed.grain,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description:
        "Lists the reservation details of one reservation inside a reservation order from GET " +
        `${RESERVATION_PATH}${CONSUMPTION_PATH}/reservationDetails.`,
      method: "GET",
      path: `${RESERVATION_PATH}${CONSUMPTION_PATH}/reservationDetails`,
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: reservationDetailsSchema,
      handler: (input) =>
        run(reservationDetailsSchema, input, async (parsed): Promise<ReservationDetailsListResult> =>
          client.reservationsDetailsListByReservationOrderAndReservation({
            reservationOrderId: parsed.reservationOrderId,
            reservationId: parsed.reservationId,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "reservations_summaries_list_by_reservation_order_and_reservation",
      description:
        "Lists the reservation summaries of one reservation at daily or monthly grain from GET " +
        `${RESERVATION_PATH}${CONSUMPTION_PATH}/reservationSummaries.`,
      method: "GET",
      path: `${RESERVATION_PATH}${CONSUMPTION_PATH}/reservationSummaries`,
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: reservationSummariesSchema,
      handler: (input) =>
        run(reservationSummariesSchema, input, async (parsed): Promise<ReservationSummariesListResult> =>
          client.reservationsSummariesListByReservationOrderAndReservation({
            reservationOrderId: parsed.reservationOrderId,
            reservationId: parsed.reservationId,
            grain: parsed.grain,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "operations_list",
      description:
        `Lists all of the available consumption REST API operations from GET ${CONSUMPTION_PATH}/operations.`,
      method: "GET",
      path: `${CONSUMPTION_PATH}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "marketplaces_list_by_billing_period",
      description:
        "Lists the marketplaces for a billing period and subscription from GET " +
        `${BILLING_PERIOD_PATH}${CONSUMPTION_PATH}/marketplaces.`,
      method: "GET",
      path: `${BILLING_PERIOD_PATH}${CONSUMPTION_PATH}/marketplaces`,
      operationId: "Marketplaces_ListByBillingPeriod",
      inputSchema: billingPeriodListSchema,
      handler: (input) =>
        run(billingPeriodListSchema, input, async (parsed): Promise<MarketplacesListResult> =>
          client.marketplacesListByBillingPeriod({
            subscriptionId: parsed.subscriptionId,
            billingPeriodName: parsed.billingPeriodName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "price_sheet_get_by_billing_period",
      description:
        "Gets the price sheet for a billing period and subscription from GET " +
        `${BILLING_PERIOD_PATH}${CONSUMPTION_PATH}/pricesheets/default.`,
      method: "GET",
      path: `${BILLING_PERIOD_PATH}${CONSUMPTION_PATH}/pricesheets/default`,
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: billingPeriodListSchema,
      handler: (input) =>
        run(billingPeriodListSchema, input, async (parsed): Promise<PriceSheetResult> =>
          client.priceSheetGetByBillingPeriod({
            subscriptionId: parsed.subscriptionId,
            billingPeriodName: parsed.billingPeriodName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "usage_details_list_by_billing_period",
      description:
        "Lists the usage details for a billing period and subscription from GET " +
        `${BILLING_PERIOD_PATH}${CONSUMPTION_PATH}/usageDetails.`,
      method: "GET",
      path: `${BILLING_PERIOD_PATH}${CONSUMPTION_PATH}/usageDetails`,
      operationId: "UsageDetails_ListByBillingPeriod",
      inputSchema: billingPeriodListSchema,
      handler: (input) =>
        run(billingPeriodListSchema, input, async (parsed): Promise<UsageDetailsListResult> =>
          client.usageDetailsListByBillingPeriod({
            subscriptionId: parsed.subscriptionId,
            billingPeriodName: parsed.billingPeriodName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
            filter: parsed.filter,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "budgets_list",
      description: `Lists all budgets for a subscription from GET ${SUBSCRIPTION_BUDGETS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_BUDGETS_PATH,
      operationId: "Budgets_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<BudgetsListResult> =>
          client.budgetsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "budgets_delete",
      description: `Deletes a subscription budget from DELETE ${SUBSCRIPTION_BUDGETS_PATH}/{budgetName}.`,
      method: "DELETE",
      path: `${SUBSCRIPTION_BUDGETS_PATH}/{budgetName}`,
      operationId: "Budgets_Delete",
      inputSchema: budgetSchema,
      handler: (input) =>
        run(budgetSchema, input, async (parsed): Promise<void> =>
          client.budgetsDelete({
            subscriptionId: parsed.subscriptionId,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budgets_get",
      description: `Gets a subscription budget by name from GET ${SUBSCRIPTION_BUDGETS_PATH}/{budgetName}.`,
      method: "GET",
      path: `${SUBSCRIPTION_BUDGETS_PATH}/{budgetName}`,
      operationId: "Budgets_Get",
      inputSchema: budgetSchema,
      handler: (input) =>
        run(budgetSchema, input, async (parsed): Promise<Budget> =>
          client.budgetsGet({
            subscriptionId: parsed.subscriptionId,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budgets_create_or_update",
      description: `Creates or updates a subscription budget from PUT ${SUBSCRIPTION_BUDGETS_PATH}/{budgetName}.`,
      method: "PUT",
      path: `${SUBSCRIPTION_BUDGETS_PATH}/{budgetName}`,
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: subscriptionBudgetPutSchema,
      handler: (input) =>
        run(subscriptionBudgetPutSchema, input, async (parsed): Promise<Budget> =>
          client.budgetsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            budgetName: parsed.budgetName,
            body: parsed.body as Budget,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "marketplaces_list",
      description:
        "Lists the marketplaces for a subscription from GET " +
        `${SUBSCRIPTION_PATH}${CONSUMPTION_PATH}/marketplaces.`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}${CONSUMPTION_PATH}/marketplaces`,
      operationId: "Marketplaces_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<MarketplacesListResult> =>
          client.marketplacesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "price_sheet_get",
      description:
        `Gets the price sheet for a subscription from GET ${SUBSCRIPTION_PATH}${CONSUMPTION_PATH}/pricesheets/default.`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}${CONSUMPTION_PATH}/pricesheets/default`,
      operationId: "PriceSheet_Get",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<PriceSheetResult> =>
          client.priceSheetGet({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "usage_details_list",
      description:
        `Lists the usage details for a subscription from GET ${SUBSCRIPTION_PATH}${CONSUMPTION_PATH}/usageDetails.`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}${CONSUMPTION_PATH}/usageDetails`,
      operationId: "UsageDetails_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<UsageDetailsListResult> =>
          client.usageDetailsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
            filter: parsed.filter,
            top: parsed.top,
            skiptoken: parsed.skiptoken,
          })
        ),
    },
    {
      name: "budgets_list_by_resource_group_name",
      description:
        `Lists all budgets for a resource group from GET ${RESOURCE_GROUP_BUDGETS_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_BUDGETS_PATH,
      operationId: "Budgets_ListByResourceGroupName",
      inputSchema: resourceGroupBudgetSchema,
      handler: (input) =>
        run(resourceGroupBudgetSchema, input, async (parsed): Promise<BudgetsListResult> =>
          client.budgetsListByResourceGroupName({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budgets_delete_by_resource_group_name",
      description: `Deletes a resource group budget from DELETE ${RESOURCE_GROUP_BUDGETS_PATH}/{budgetName}.`,
      method: "DELETE",
      path: `${RESOURCE_GROUP_BUDGETS_PATH}/{budgetName}`,
      operationId: "Budgets_DeleteByResourceGroupName",
      inputSchema: resourceGroupBudgetSchema,
      handler: (input) =>
        run(resourceGroupBudgetSchema, input, async (parsed): Promise<void> =>
          client.budgetsDeleteByResourceGroupName({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budgets_get_by_resource_group_name",
      description: `Gets a resource group budget by name from GET ${RESOURCE_GROUP_BUDGETS_PATH}/{budgetName}.`,
      method: "GET",
      path: `${RESOURCE_GROUP_BUDGETS_PATH}/{budgetName}`,
      operationId: "Budgets_GetByResourceGroupName",
      inputSchema: resourceGroupBudgetSchema,
      handler: (input) =>
        run(resourceGroupBudgetSchema, input, async (parsed): Promise<Budget> =>
          client.budgetsGetByResourceGroupName({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budgets_create_or_update_by_resource_group_name",
      description: `Creates or updates a resource group budget from PUT ${RESOURCE_GROUP_BUDGETS_PATH}/{budgetName}.`,
      method: "PUT",
      path: `${RESOURCE_GROUP_BUDGETS_PATH}/{budgetName}`,
      operationId: "Budgets_CreateOrUpdateByResourceGroupName",
      inputSchema: resourceGroupBudgetPutSchema,
      handler: (input) =>
        run(resourceGroupBudgetPutSchema, input, async (parsed): Promise<Budget> =>
          client.budgetsCreateOrUpdateByResourceGroupName({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            budgetName: parsed.budgetName,
            body: parsed.body as Budget,
            apiVersion: parsed.apiVersion,
          })
        ),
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
