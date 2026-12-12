/**
 * Semantic MCP server for the Azure Consumption Management API.
 *
 * The tool catalogue is generated from the endpoint table: each row becomes one
 * strict Zod input schema (built from the row's path and query parameters) and
 * one handler wired to the matching SDK method.
 */
import { z } from "zod";
import { ConsumptionClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS, pathParamNames, toolNameOf, type EndpointRow } from "./endpoints";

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

/** Description and schema of every path parameter of the specification. */
const PATH_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  scope: safeString.describe(
    "The scope associated with the operation, e.g. 'subscriptions/{subscriptionId}' or 'providers/Microsoft.Billing/billingAccounts/{billingAccountId}'."
  ),
  subscriptionId: safeString.describe("Azure Subscription ID."),
  billingAccountId: safeString.describe("BillingAccount ID."),
  billingPeriodName: safeString.describe("Billing Period Name."),
  reservationOrderId: safeString.describe("Order Id of the reservation."),
  reservationId: safeString.describe("Id of the reservation."),
  managementGroupId: safeString.describe("Azure Management Group ID."),
  budgetName: safeString.describe("Budget Name."),
};

const grain = z.enum(["daily", "monthly"]).describe("Can be daily or monthly.");
const metric = z
  .enum(["actualcost", "amortizedcost", "usage"])
  .describe("Allows to select different type of cost/usage records.");
const top = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("May be used to limit the number of results to the top N results.");
const skipToken = safeString.describe("Skiptoken from a previous nextLink to continue a partial result.");
const expand = safeString.describe("Expands the price sheet meter details.");
const filter = safeString.describe("OData filter expression.");
const dateRangeFilter = safeString.describe(
  "Filter by properties/usageDate using 'ge' and 'le' operators."
);

/** Query parameter schemas: `required` applies when the row marks it with `!`. */
const QUERY_FIELDS: Readonly<
  Record<string, { required: z.ZodTypeAny; optional: z.ZodTypeAny }>
> = {
  filter: { required: dateRangeFilter, optional: filter.optional() },
  grain: { required: grain, optional: grain.optional() },
  expand: { required: expand, optional: expand.optional() },
  skipToken: { required: skipToken, optional: skipToken.optional() },
  top: { required: top, optional: top.optional() },
  metric: { required: metric, optional: metric.optional() },
};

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

/** Every input schema by SDK method name, generated from the endpoint table. */
const INPUTS: Readonly<Record<string, z.ZodType<Record<string, unknown>>>> = Object.fromEntries(
  ENDPOINT_ROWS.map((row: EndpointRow): [string, z.ZodType<Record<string, unknown>>] => {
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const name of pathParamNames(row[1])) {
      shape[name] = PATH_FIELDS[name] ?? safeString.describe(`Path parameter ${name}.`);
    }
    for (const entry of row[5]) {
      const required = entry.startsWith("!");
      const name = required ? entry.slice(1) : entry;
      const field = QUERY_FIELDS[name];
      if (field === undefined) {
        shape[name] = safeString.optional();
      } else {
        shape[name] = required ? field.required : field.optional;
      }
    }
    if (row[6]) {
      shape.body = budgetSchema;
    }
    return [row[3], z.object(shape).strict()];
  })
);

function inputOf(methodName: string): z.ZodType<Record<string, unknown>> {
  return INPUTS[methodName] ?? z.object({}).strict();
}

export const BudgetsListInput = inputOf("listBudgets");
export const BudgetsGetInput = inputOf("getBudget");
export const BudgetsDeleteInput = inputOf("deleteBudget");
export const BudgetsCreateOrUpdateInput = inputOf("createOrUpdateBudget");
export const BalancesGetForBillingPeriodInput = inputOf("getBalanceForBillingPeriodByBillingAccount");
export const BalancesGetByBillingAccountInput = inputOf("getBalanceByBillingAccount");
export const ReservationDetailsListInput = inputOf("listReservationDetailsByReservationOrder");
export const ReservationSummariesListInput = inputOf("listReservationSummariesByReservationOrder");
export const ReservationDetailsByReservationInput = inputOf(
  "listReservationDetailsByReservationOrderAndReservation"
);
export const ReservationSummariesByReservationInput = inputOf(
  "listReservationSummariesByReservationOrderAndReservation"
);
export const OperationsListInput = inputOf("listOperations");
export const AggregatedCostByBillingPeriodInput = inputOf(
  "getAggregatedCostForBillingPeriodByManagementGroup"
);
export const AggregatedCostInput = inputOf("getAggregatedCostByManagementGroup");
export const PriceSheetByBillingPeriodInput = inputOf("getPriceSheetByBillingPeriod");
export const PriceSheetInput = inputOf("getPriceSheet");
export const ForecastsListInput = inputOf("listForecasts");
export const ReservationRecommendationsListInput = inputOf("listReservationRecommendations");
export const ChargesListInput = inputOf("listCharges");
export const MarketplacesListInput = inputOf("listMarketplaces");
export const TagsGetInput = inputOf("getTags");
export const UsageDetailsListInput = inputOf("listUsageDetails");
export const UsageDetailsDownloadInput = inputOf("downloadUsageDetails");

/** One MCP tool: metadata, a strict input schema and an executable handler. */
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

/** Builds the tool catalogue for one client configuration. */
export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ConsumptionClient(options);
  const operations = client as unknown as Record<
    string,
    (input?: Record<string, unknown>) => Promise<unknown>
  >;
  return ENDPOINT_ROWS.map((row: EndpointRow): McpTool<unknown, unknown> => {
    const schema = inputOf(row[3]);
    const method = row[3];
    const isDelete = row[0] === "DELETE";
    return {
      name: toolNameOf(row[2]),
      description: row[4],
      method: row[0],
      path: row[1],
      operationId: row[2],
      inputSchema: schema,
      handler: async (input: unknown): Promise<unknown> =>
        runTool(schema, input, async (value) => {
          const result = await operations[method]?.(value);
          return isDelete ? { deleted: true } : result;
        }),
    };
  });
}

/** The tool catalogue of the default client. */
export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

/** Looks one tool up by name. */
export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
