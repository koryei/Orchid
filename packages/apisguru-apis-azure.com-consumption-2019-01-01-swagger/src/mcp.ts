import { z } from "zod";
import { ApiError, ConsumptionClient, SDK_ENDPOINTS, type Budget } from "./client";
import { MAX_BODY, guardDepth, isUnsafeKey } from "./guard";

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
const MAX_ID = 512;
const MAX_TEXT = 2048;
const MAX_ERROR = 500;

function id(label: string): z.ZodString {
  return z.string().min(1).max(MAX_ID).describe(label);
}

const subscriptionIdSchema = id("Azure Subscription ID.");
const billingAccountIdSchema = id("BillingAccount ID.");
const billingPeriodNameSchema = id("Billing Period Name.");
const managementGroupIdSchema = id("Azure Management Group ID.");
const reservationOrderIdSchema = id("Order Id of the reservation.");
const reservationIdSchema = id("Id of the reservation.");
const budgetNameSchema = id("Budget Name.");
const scopeSchema = z
  .string()
  .min(1)
  .max(MAX_ID * 2)
  .describe("The scope of the operation, e.g. '/subscriptions/{subscriptionId}/'.");
const filterSchema = z.string().max(MAX_TEXT).describe("OData filter expression.");
const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly.");
const expandSchema = z.string().max(MAX_TEXT).describe("Properties to expand.").optional();
const skipTokenSchema = z.string().max(MAX_TEXT).describe("Page-continuation token.").optional();
const topSchema = z.number().int().min(1).max(1000).describe("Most recent N entries.").optional();
const applySchema = z.string().max(MAX_TEXT).describe("OData apply expression.").optional();

const budgetSchema = z
  .object({
    eTag: z.string().max(MAX_ID).optional().describe("eTag of the resource."),
    id: z.string().max(MAX_ID).optional().describe("Resource Id."),
    name: z.string().max(MAX_ID).optional().describe("Resource name."),
    type: z.string().max(MAX_ID).optional().describe("Resource type."),
    properties: z
      .object({
        amount: z.number().finite().nonnegative().describe("The total amount of cost to track."),
        category: z.enum(["Cost", "Usage"]).describe("The category of the budget."),
        timeGrain: z
          .enum(["Monthly", "Quarterly", "Annually", "BillingMonth", "BillingQuarter", "BillingAnnual"])
          .describe("The time covered by a budget."),
        timePeriod: z
          .object({
            startDate: z.string().max(64).describe("The start date for the budget."),
            endDate: z.string().max(64).optional().describe("The end date for the budget."),
          })
          .strict(),
      })
      .passthrough()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the Create Budget operation.");

interface Field {
  readonly key: string;
  readonly schema: z.ZodTypeAny;
}

function f(key: string, schema: z.ZodTypeAny): Field {
  return { key, schema };
}

interface Row {
  readonly name: string;
  readonly description: string;
  readonly op: number;
  readonly fields: readonly Field[];
  readonly call: (client: ConsumptionClient, input: Record<string, unknown>) => Promise<unknown>;
}

function text(input: Record<string, unknown>, key: string): string {
  return String(input[key]);
}

function optionalText(input: Record<string, unknown>, key: string): string | undefined {
  const value = input[key];
  return value === undefined || value === null ? undefined : String(value);
}

function optionalNumber(input: Record<string, unknown>, key: string): number | undefined {
  const value = input[key];
  return value === undefined || value === null ? undefined : Number(value);
}

function grainOf(input: Record<string, unknown>): "daily" | "monthly" {
  return input["grain"] === "daily" ? "daily" : "monthly";
}

const SCOPE = f("scope", scopeSchema);

const ROWS: readonly Row[] = [
  {
    name: "balances_get_for_billing_period_by_billing_account",
    description: "Gets the balances for a scope by billing period and billingAccountId.",
    op: 0,
    fields: [f("billingAccountId", billingAccountIdSchema), f("billingPeriodName", billingPeriodNameSchema)],
    call: (c, i) => c.getBalanceForBillingPeriodByBillingAccount(text(i, "billingAccountId"), text(i, "billingPeriodName")),
  },
  {
    name: "balances_get_by_billing_account",
    description: "Gets the balances for a scope by billingAccountId.",
    op: 1,
    fields: [f("billingAccountId", billingAccountIdSchema)],
    call: (c, i) => c.getBalanceByBillingAccount(text(i, "billingAccountId")),
  },
  {
    name: "reservations_details_list_by_reservation_order",
    description: "Lists the reservations details for the provided date range.",
    op: 2,
    fields: [f("reservationOrderId", reservationOrderIdSchema), f("filter", filterSchema)],
    call: (c, i) => c.listReservationDetailsByReservationOrder(text(i, "reservationOrderId"), text(i, "filter")),
  },
  {
    name: "reservations_summaries_list_by_reservation_order",
    description: "Lists the reservations summaries for daily or monthly grain.",
    op: 3,
    fields: [
      f("reservationOrderId", reservationOrderIdSchema),
      f("grain", grainSchema),
      f("filter", filterSchema.optional()),
    ],
    call: (c, i) =>
      c.listReservationSummariesByReservationOrder(text(i, "reservationOrderId"), grainOf(i), optionalText(i, "filter")),
  },
  {
    name: "reservations_details_list_by_reservation_order_and_reservation",
    description: "Lists the reservations details for the provided date range and reservation.",
    op: 4,
    fields: [
      f("reservationOrderId", reservationOrderIdSchema),
      f("reservationId", reservationIdSchema),
      f("filter", filterSchema),
    ],
    call: (c, i) =>
      c.listReservationDetailsByReservationOrderAndReservation(
        text(i, "reservationOrderId"),
        text(i, "reservationId"),
        text(i, "filter")
      ),
  },
  {
    name: "reservations_summaries_list_by_reservation_order_and_reservation",
    description: "Lists the reservations summaries for daily or monthly grain for a single reservation.",
    op: 5,
    fields: [
      f("reservationOrderId", reservationOrderIdSchema),
      f("reservationId", reservationIdSchema),
      f("grain", grainSchema),
      f("filter", filterSchema.optional()),
    ],
    call: (c, i) =>
      c.listReservationSummariesByReservationOrderAndReservation(
        text(i, "reservationOrderId"),
        text(i, "reservationId"),
        grainOf(i),
        optionalText(i, "filter")
      ),
  },
  {
    name: "operations_list",
    description: "Lists all of the available consumption REST API operations.",
    op: 6,
    fields: [],
    call: (c) => c.listOperations(),
  },
  {
    name: "aggregated_cost_get_for_billing_period_by_management_group",
    description: "Provides the aggregate cost of a management group by billing period.",
    op: 7,
    fields: [f("managementGroupId", managementGroupIdSchema), f("billingPeriodName", billingPeriodNameSchema)],
    call: (c, i) =>
      c.getAggregatedCostForBillingPeriodByManagementGroup(
        text(i, "managementGroupId"),
        text(i, "billingPeriodName")
      ),
  },
  {
    name: "aggregated_cost_get_by_management_group",
    description: "Provides the aggregate cost of a management group by current billing period.",
    op: 8,
    fields: [f("managementGroupId", managementGroupIdSchema), f("filter", filterSchema.optional())],
    call: (c, i) => c.getAggregatedCostByManagementGroup(text(i, "managementGroupId"), optionalText(i, "filter")),
  },
  {
    name: "price_sheet_get_by_billing_period",
    description: "Get the price sheet for a scope by subscriptionId and billing period.",
    op: 9,
    fields: [
      f("subscriptionId", subscriptionIdSchema),
      f("billingPeriodName", billingPeriodNameSchema),
      f("expand", expandSchema),
      f("skipToken", skipTokenSchema),
      f("top", topSchema),
    ],
    call: (c, i) =>
      c.getPriceSheetByBillingPeriod(text(i, "subscriptionId"), text(i, "billingPeriodName"), {
        expand: optionalText(i, "expand"),
        skipToken: optionalText(i, "skipToken"),
        top: optionalNumber(i, "top"),
      }),
  },
  {
    name: "forecasts_list",
    description: "Lists the forecast charges by subscriptionId.",
    op: 10,
    fields: [f("subscriptionId", subscriptionIdSchema), f("filter", filterSchema.optional())],
    call: (c, i) => c.listForecasts(text(i, "subscriptionId"), optionalText(i, "filter")),
  },
  {
    name: "price_sheet_get",
    description: "Gets the price sheet for a scope by subscriptionId.",
    op: 11,
    fields: [
      f("subscriptionId", subscriptionIdSchema),
      f("expand", expandSchema),
      f("skipToken", skipTokenSchema),
      f("top", topSchema),
    ],
    call: (c, i) =>
      c.getPriceSheet(text(i, "subscriptionId"), {
        expand: optionalText(i, "expand"),
        skipToken: optionalText(i, "skipToken"),
        top: optionalNumber(i, "top"),
      }),
  },
  {
    name: "reservation_recommendations_list",
    description: "List of recommendations for purchasing reserved instances.",
    op: 12,
    fields: [f("subscriptionId", subscriptionIdSchema), f("filter", filterSchema.optional())],
    call: (c, i) => c.listReservationRecommendations(text(i, "subscriptionId"), optionalText(i, "filter")),
  },
  {
    name: "budgets_list",
    description: "Lists all budgets for the defined scope.",
    op: 13,
    fields: [SCOPE],
    call: (c, i) => c.listBudgets(text(i, "scope")),
  },
  {
    name: "budgets_delete",
    description: "The operation to delete a budget.",
    op: 14,
    fields: [SCOPE, f("budgetName", budgetNameSchema)],
    call: async (c, i) => {
      await c.deleteBudget(text(i, "scope"), text(i, "budgetName"));
      return null;
    },
  },
  {
    name: "budgets_get",
    description: "Gets the budget for the scope by budget name.",
    op: 15,
    fields: [SCOPE, f("budgetName", budgetNameSchema)],
    call: (c, i) => c.getBudget(text(i, "scope"), text(i, "budgetName")),
  },
  {
    name: "budgets_create_or_update",
    description: "The operation to create or update a budget.",
    op: 16,
    fields: [SCOPE, f("budgetName", budgetNameSchema), f("body", budgetSchema)],
    call: (c, i) =>
      c.createOrUpdateBudget(text(i, "scope"), text(i, "budgetName"), i["body"] as unknown as Budget),
  },
  {
    name: "charges_list_by_scope",
    description: "Lists the charges based for the defined scope.",
    op: 17,
    fields: [SCOPE, f("filter", filterSchema.optional())],
    call: (c, i) => c.listCharges(text(i, "scope"), optionalText(i, "filter")),
  },
  {
    name: "marketplaces_list",
    description: "Lists the marketplaces for a scope at the defined scope.",
    op: 18,
    fields: [SCOPE, f("filter", filterSchema.optional()), f("top", topSchema), f("skipToken", skipTokenSchema)],
    call: (c, i) =>
      c.listMarketplaces(text(i, "scope"), {
        filter: optionalText(i, "filter"),
        top: optionalNumber(i, "top"),
        skipToken: optionalText(i, "skipToken"),
      }),
  },
  {
    name: "tags_get",
    description: "Get all available tag keys for the defined scope.",
    op: 19,
    fields: [SCOPE],
    call: (c, i) => c.getTags(text(i, "scope")),
  },
  {
    name: "usage_details_list",
    description: "Lists the usage details for the defined scope.",
    op: 20,
    fields: [
      SCOPE,
      f("expand", expandSchema),
      f("filter", filterSchema.optional()),
      f("skipToken", skipTokenSchema),
      f("top", topSchema),
      f("apply", applySchema),
    ],
    call: (c, i) =>
      c.listUsageDetails(text(i, "scope"), {
        expand: optionalText(i, "expand"),
        filter: optionalText(i, "filter"),
        skipToken: optionalText(i, "skipToken"),
        top: optionalNumber(i, "top"),
        apply: optionalText(i, "apply"),
      }),
  },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Sanitise an error before it is echoed back to a client (no control chars, bounded). */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .slice(0, MAX_ERROR)
    .trim();
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject oversized or deeply nested payloads before Zod ever walks them. */
function inspect(input: unknown): string {
  try {
    guardDepth(input);
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid payload";
  }
  let size = 0;
  try {
    size = (JSON.stringify(input) ?? "").length;
  } catch {
    return "Payload is not serialisable";
  }
  return size > MAX_BODY ? "Request payload too large" : "";
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const problem = inspect(input);
  if (problem !== "") {
    return errorResult(new Error(problem));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return ROWS.map((row) => {
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const field of row.fields) {
      shape[field.key] = field.schema;
    }
    const schema = z.object(shape).strict();
    const endpoint = SDK_ENDPOINTS[row.op];
    if (!endpoint) {
      throw new Error(`Unknown endpoint index: ${row.op}`);
    }
    return {
      name: row.name,
      description: row.description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown) => run(schema, input, (parsed) => row.call(client, parsed)),
    };
  });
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
      if (isUnsafeKey(name)) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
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
