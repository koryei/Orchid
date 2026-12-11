import { z } from "zod";
import {
  ApiError,
  ConsumptionClient,
  isUnsafeKey,
  redactSecrets,
  type Balance,
  type Budget,
  type BudgetsListResult,
  type CostTags,
  type MarketplacesListResult,
  type OperationListResult,
  type PriceSheetResult,
  type ReservationDetailsListResult,
  type ReservationRecommendationsListResult,
  type ReservationSummariesListResult,
  type Tags,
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

/** Semantic MCP server exposing every operation of Azure Consumption. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-03-31-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted identifier (subscription, budget, reservation, ...). */
const ID_MAX = 256;
/** Longest accepted free-form OData expression. */
const TEXT_MAX = 2_048;
/** Deepest accepted input nesting. */
const INPUT_DEPTH_MAX = 16;
/** Most accepted values inside a single MCP input document. */
const INPUT_NODES_MAX = 5_000;
/** Longest accepted single string inside an MCP input document. */
const INPUT_STRING_MAX = 16_384;

const BILLING_ACCOUNTS = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const BILLING_PERIODS = "/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}";
const CONSUMPTION = "/providers/Microsoft.Consumption";
const DEPARTMENTS = "/providers/Microsoft.Billing/departments/{departmentId}";
const ENROLLMENT_ACCOUNTS = "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}";
const RESERVATION_ORDERS = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATIONS = "/reservations/{reservationId}";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = "/resourceGroups/{resourceGroupName}";

interface WalkState {
  nodes: number;
}

/**
 * Refuse hostile MCP input documents before Zod ever walks them: bounded depth,
 * bounded node count, bounded strings, and no prototype-pollution keys.
 */
export function inspectInput(value: unknown, depth = 0, state: WalkState = { nodes: 0 }): string | undefined {
  if (depth > INPUT_DEPTH_MAX) {
    return "input nested too deeply";
  }
  state.nodes += 1;
  if (state.nodes > INPUT_NODES_MAX) {
    return "input too large";
  }
  if (typeof value === "string") {
    return value.length > INPUT_STRING_MAX ? "string value too long" : undefined;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const reason = inspectInput(entry, depth + 1, state);
      if (reason !== undefined) {
        return reason;
      }
    }
    return undefined;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isUnsafeKey(key)) {
        return `unsafe key: ${key}`;
      }
      const reason = inspectInput(record[key], depth + 1, state);
      if (reason !== undefined) {
        return reason;
      }
    }
  }
  return undefined;
}

const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;

const identifierSchema = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(ID_MAX)
    .regex(NO_CONTROL, "must not contain control characters")
    .describe(label);

const mapKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(NO_CONTROL, "must not contain control characters")
  .refine((key) => !isUnsafeKey(key), "unsafe key");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/, "must be a YYYY-MM-DD API version")
  .optional()
  .describe("Version of the API to be used with the client request. The current version is 2018-03-31.");

const billingAccountIdSchema = identifierSchema("BillingAccount ID");
const billingPeriodNameSchema = identifierSchema("Billing Period Name");
const departmentIdSchema = identifierSchema("Department ID");
const enrollmentAccountIdSchema = identifierSchema("EnrollmentAccount ID");
const reservationOrderIdSchema = identifierSchema("Order Id of the reservation");
const reservationIdSchema = identifierSchema("Id of the reservation");
const subscriptionIdSchema = identifierSchema("Azure Subscription ID");
const resourceGroupNameSchema = identifierSchema("Azure Resource Group Name");
const budgetNameSchema = identifierSchema("Budget Name");

const filterSchema = z
  .string()
  .max(TEXT_MAX)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe(
    "May be used to filter results by properties such as usageEnd, usageStart, resourceGroup or instanceName. Supports 'eq', 'lt', 'gt', 'le', 'ge' and 'and'."
  );

const topSchema = z
  .number()
  .finite()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("May be used to limit the number of results to the most recent N records.");

const skiptokenSchema = z
  .string()
  .max(TEXT_MAX)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe("Continuation token taken from the nextLink of a previous partial result.");

const expandSchema = z
  .string()
  .max(TEXT_MAX)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe("May be used to expand the properties/additionalProperties or properties/meterDetails fields.");

const applySchema = z
  .string()
  .max(TEXT_MAX)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe("OData apply expression to aggregate usageDetails by tags or (tags and properties/usageStart).");

const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly");

const reservationFilterSchema = z
  .string()
  .max(TEXT_MAX)
  .regex(NO_CONTROL, "must not contain control characters")
  .describe("Filter reservation records by usage date range using 'ge' and 'le' on properties/usageDate.");

const dateFilterSchema = z
  .string()
  .max(TEXT_MAX)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe("Required only for daily grain. Filter on properties/usageDate using 'ge' and 'le'.");

const listShape = {
  filter: filterSchema,
  top: topSchema,
  skiptoken: skiptokenSchema,
  apiVersion: apiVersionSchema,
};

const usageShape = {
  expand: expandSchema,
  filter: filterSchema,
  apply: applySchema,
  skiptoken: skiptokenSchema,
  top: topSchema,
  apiVersion: apiVersionSchema,
};

const priceSheetShape = {
  expand: expandSchema,
  skiptoken: skiptokenSchema,
  top: topSchema,
  apiVersion: apiVersionSchema,
};

const costTagItemSchema = z
  .object({ key: z.string().max(ID_MAX).optional().describe("Cost tag key.") })
  .strict();

const costTagsBodySchema = z
  .object({
    eTag: z.string().max(ID_MAX).optional(),
    id: z.string().max(TEXT_MAX).optional(),
    name: z.string().max(ID_MAX).optional(),
    type: z.string().max(ID_MAX).optional(),
    properties: z
      .object({
        costTags: z.array(costTagItemSchema).max(100).optional().describe("Cost tags."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the Create cost tags operation.");

const notificationSchema = z
  .object({
    contactEmails: z.array(z.string().max(ID_MAX)).min(1).max(50),
    contactGroups: z.array(z.string().max(TEXT_MAX)).max(50).optional(),
    contactRoles: z.array(z.string().max(ID_MAX)).max(50).optional(),
    enabled: z.boolean(),
    operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
    threshold: z.number().finite().min(0).max(1000),
  })
  .strict();

const notificationsSchema = z
  .record(mapKeySchema, notificationSchema)
  .refine((record) => Object.keys(record).length <= 50, "at most 50 notifications");

const tagFilterSchema = z
  .record(mapKeySchema, z.array(z.string().max(ID_MAX)).max(100))
  .refine((record) => Object.keys(record).length <= 20, "at most 20 tag filters");

const budgetBodySchema = z
  .object({
    eTag: z.string().max(ID_MAX).optional(),
    id: z.string().max(TEXT_MAX).optional(),
    name: z.string().max(ID_MAX).optional(),
    type: z.string().max(ID_MAX).optional(),
    properties: z
      .object({
        amount: z.number().finite().describe("The total amount of cost to track with the budget."),
        category: z.enum(["Cost", "Usage"]),
        currentSpend: z
          .object({ amount: z.number().finite().optional(), unit: z.string().max(ID_MAX).optional() })
          .strict()
          .optional(),
        filters: z
          .object({
            meters: z.array(z.string().max(ID_MAX)).max(10).optional(),
            resourceGroups: z.array(z.string().max(ID_MAX)).max(10).optional(),
            resources: z.array(z.string().max(TEXT_MAX)).max(10).optional(),
            tags: tagFilterSchema.optional(),
          })
          .strict()
          .optional(),
        notifications: notificationsSchema.optional(),
        timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]),
        timePeriod: z
          .object({ startDate: z.string().max(64), endDate: z.string().max(64).optional() })
          .strict(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters supplied to the Create Budget operation.");

function objectSchema<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape, "strict"> {
  return z.object(shape).strict();
}

const balancesByBillingPeriodSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  apiVersion: apiVersionSchema,
});

const marketplacesByBillingPeriodSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...listShape,
});

const usageByBillingPeriodSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...usageShape,
});

const billingAccountSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  apiVersion: apiVersionSchema,
});

const costTagsCreateSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  body: costTagsBodySchema.optional(),
  apiVersion: apiVersionSchema,
});

const marketplacesByAccountSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  ...listShape,
});

const usageByAccountSchema = objectSchema({
  billingAccountId: billingAccountIdSchema,
  ...usageShape,
});

const departmentBillingPeriodSchema = objectSchema({
  departmentId: departmentIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...listShape,
});

const departmentUsageBillingPeriodSchema = objectSchema({
  departmentId: departmentIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...usageShape,
});

const departmentSchema = objectSchema({
  departmentId: departmentIdSchema,
  ...listShape,
});

const departmentUsageSchema = objectSchema({
  departmentId: departmentIdSchema,
  ...usageShape,
});

const enrollmentBillingPeriodSchema = objectSchema({
  enrollmentAccountId: enrollmentAccountIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...listShape,
});

const enrollmentUsageBillingPeriodSchema = objectSchema({
  enrollmentAccountId: enrollmentAccountIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...usageShape,
});

const enrollmentSchema = objectSchema({
  enrollmentAccountId: enrollmentAccountIdSchema,
  ...listShape,
});

const enrollmentUsageSchema = objectSchema({
  enrollmentAccountId: enrollmentAccountIdSchema,
  ...usageShape,
});

const reservationDetailsSchema = objectSchema({
  reservationOrderId: reservationOrderIdSchema,
  filter: reservationFilterSchema,
  apiVersion: apiVersionSchema,
});

const reservationSummariesSchema = objectSchema({
  reservationOrderId: reservationOrderIdSchema,
  grain: grainSchema,
  filter: dateFilterSchema,
  apiVersion: apiVersionSchema,
});

const reservationDetailsItemSchema = objectSchema({
  reservationOrderId: reservationOrderIdSchema,
  reservationId: reservationIdSchema,
  filter: reservationFilterSchema,
  apiVersion: apiVersionSchema,
});

const reservationSummariesItemSchema = objectSchema({
  reservationOrderId: reservationOrderIdSchema,
  reservationId: reservationIdSchema,
  grain: grainSchema,
  filter: dateFilterSchema,
  apiVersion: apiVersionSchema,
});

const operationsSchema = objectSchema({ apiVersion: apiVersionSchema });

const subscriptionBillingPeriodSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...listShape,
});

const subscriptionUsageBillingPeriodSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...usageShape,
});

const subscriptionPriceSheetBillingPeriodSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  billingPeriodName: billingPeriodNameSchema,
  ...priceSheetShape,
});

const subscriptionSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
});

const subscriptionMarketplacesSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  ...listShape,
});

const subscriptionPriceSheetSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  ...priceSheetShape,
});

const subscriptionRecommendationsSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  filter: z
    .string()
    .max(TEXT_MAX)
    .regex(NO_CONTROL, "must not contain control characters")
    .optional()
    .describe("May be used to filter reservationRecommendations by properties/scope and properties/lookBackPeriod."),
  apiVersion: apiVersionSchema,
});

const subscriptionUsageSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  ...usageShape,
});

const budgetSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  budgetName: budgetNameSchema,
  body: budgetBodySchema.optional(),
  apiVersion: apiVersionSchema,
});

const resourceGroupBudgetsSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
});

const resourceGroupBudgetSchema = objectSchema({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  budgetName: budgetNameSchema,
  body: budgetBodySchema.optional(),
  apiVersion: apiVersionSchema,
});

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
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
  const unsafe = inspectInput(input);
  if (unsafe !== undefined) {
    return { content: [{ type: "text", text: `Invalid input: input: ${unsafe}` }], isError: true };
  }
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => run(config.schema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return [
    defineTool({
      name: "get_balances_by_billing_account_by_billing_period",
      description: "Gets the balances for a scope by billing period and billingAccountId.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${BILLING_PERIODS}${CONSUMPTION}/balances`,
      operationId: "GetBalancesByBillingAccount_ByBillingPeriod",
      schema: balancesByBillingPeriodSchema,
      execute: async (parsed): Promise<Balance> => client.getBalancesByBillingAccountByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_by_billing_account_list_by_billing_period",
      description: "Lists the marketplaces for a scope by billing period and billingAccountId.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${BILLING_PERIODS}${CONSUMPTION}/marketplaces`,
      operationId: "MarketplacesByBillingAccount_ListByBillingPeriod",
      schema: marketplacesByBillingPeriodSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesByBillingAccountListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_by_billing_account_list_by_billing_period",
      description: "Lists the usage details based on billingAccountId for a scope by billing period.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${BILLING_PERIODS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetailsByBillingAccount_ListByBillingPeriod",
      schema: usageByBillingPeriodSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsByBillingAccountListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "get_balances_by_billing_account",
      description: "Gets the balances for a scope by billingAccountId.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${CONSUMPTION}/balances`,
      operationId: "GetBalancesByBillingAccount",
      schema: billingAccountSchema,
      execute: async (parsed): Promise<Balance> => client.getBalancesByBillingAccount({ ...parsed }),
    }),
    defineTool({
      name: "cost_tags_get",
      description: "Get cost tags for a billing account.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${CONSUMPTION}/costTags`,
      operationId: "CostTags_Get",
      schema: billingAccountSchema,
      execute: async (parsed): Promise<CostTags> => client.costTagsGet({ ...parsed }),
    }),
    defineTool({
      name: "cost_tags_create_or_update",
      description: "Creates or updates the cost tags associated with a billing account.",
      method: "PUT",
      path: `${BILLING_ACCOUNTS}${CONSUMPTION}/costTags`,
      operationId: "CostTags_CreateOrUpdate",
      schema: costTagsCreateSchema,
      execute: async (parsed): Promise<CostTags> => client.costTagsCreateOrUpdate({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_by_billing_account_list",
      description: "Lists the marketplaces for a scope by billingAccountId and current billing period.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${CONSUMPTION}/marketplaces`,
      operationId: "MarketplacesByBillingAccount_List",
      schema: marketplacesByAccountSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesByBillingAccountList({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_by_billing_account_list",
      description: "Lists the usage details by billingAccountId for a scope by current billing period.",
      method: "GET",
      path: `${BILLING_ACCOUNTS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetailsByBillingAccount_List",
      schema: usageByAccountSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsByBillingAccountList({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_by_department_list_by_billing_period",
      description: "Lists the marketplaces for a scope by billing period and departmentId.",
      method: "GET",
      path: `${DEPARTMENTS}${BILLING_PERIODS}${CONSUMPTION}/marketplaces`,
      operationId: "MarketplacesByDepartment_ListByBillingPeriod",
      schema: departmentBillingPeriodSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesByDepartmentListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_by_department_list_by_billing_period",
      description: "Lists the usage details based on departmentId for a scope by billing period.",
      method: "GET",
      path: `${DEPARTMENTS}${BILLING_PERIODS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetailsByDepartment_ListByBillingPeriod",
      schema: departmentUsageBillingPeriodSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsByDepartmentListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_by_department_list",
      description: "Lists the marketplaces for a scope by departmentId and current billing period.",
      method: "GET",
      path: `${DEPARTMENTS}${CONSUMPTION}/marketplaces`,
      operationId: "MarketplacesByDepartment_List",
      schema: departmentSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesByDepartmentList({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_by_department_list",
      description: "Lists the usage details by departmentId for a scope by current billing period.",
      method: "GET",
      path: `${DEPARTMENTS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetailsByDepartment_List",
      schema: departmentUsageSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsByDepartmentList({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_by_enrollment_accounts_list_by_billing_period",
      description: "Lists the marketplaces for a scope by billing period and enrollmentAccountId.",
      method: "GET",
      path: `${ENROLLMENT_ACCOUNTS}${BILLING_PERIODS}${CONSUMPTION}/marketplaces`,
      operationId: "MarketplacesByEnrollmentAccounts_ListByBillingPeriod",
      schema: enrollmentBillingPeriodSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesByEnrollmentAccountsListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_by_enrollment_account_list_by_billing_period",
      description: "Lists the usage details based on enrollmentAccountId for a scope by billing period.",
      method: "GET",
      path: `${ENROLLMENT_ACCOUNTS}${BILLING_PERIODS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetailsByEnrollmentAccount_ListByBillingPeriod",
      schema: enrollmentUsageBillingPeriodSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsByEnrollmentAccountListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_by_enrollment_accounts_list",
      description: "Lists the marketplaces for a scope by enrollmentAccountId and current billing period.",
      method: "GET",
      path: `${ENROLLMENT_ACCOUNTS}${CONSUMPTION}/marketplaces`,
      operationId: "MarketplacesByEnrollmentAccounts_List",
      schema: enrollmentSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesByEnrollmentAccountsList({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_by_enrollment_account_list",
      description: "Lists the usage details by enrollmentAccountId for a scope by current billing period.",
      method: "GET",
      path: `${ENROLLMENT_ACCOUNTS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetailsByEnrollmentAccount_List",
      schema: enrollmentUsageSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsByEnrollmentAccountList({ ...parsed }),
    }),
    defineTool({
      name: "reservations_details_list_by_reservation_order",
      description: "Lists the reservations details for the provided date range.",
      method: "GET",
      path: `${RESERVATION_ORDERS}${CONSUMPTION}/reservationDetails`,
      operationId: "ReservationsDetails_ListByReservationOrder",
      schema: reservationDetailsSchema,
      execute: async (parsed): Promise<ReservationDetailsListResult> =>
        client.reservationsDetailsListByReservationOrder({ ...parsed }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_reservation_order",
      description: "Lists the reservations summaries for daily or monthly grain.",
      method: "GET",
      path: `${RESERVATION_ORDERS}${CONSUMPTION}/reservationSummaries`,
      operationId: "ReservationsSummaries_ListByReservationOrder",
      schema: reservationSummariesSchema,
      execute: async (parsed): Promise<ReservationSummariesListResult> =>
        client.reservationsSummariesListByReservationOrder({ ...parsed }),
    }),
    defineTool({
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description: "Lists the reservations details for provided date range by reservation order and reservation.",
      method: "GET",
      path: `${RESERVATION_ORDERS}${RESERVATIONS}${CONSUMPTION}/reservationDetails`,
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      schema: reservationDetailsItemSchema,
      execute: async (parsed): Promise<ReservationDetailsListResult> =>
        client.reservationsDetailsListByReservationOrderAndReservation({ ...parsed }),
    }),
    defineTool({
      name: "reservations_summaries_list_by_reservation_order_and_reservation",
      description: "Lists the reservations summaries for daily or monthly grain by reservation order and reservation.",
      method: "GET",
      path: `${RESERVATION_ORDERS}${RESERVATIONS}${CONSUMPTION}/reservationSummaries`,
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      schema: reservationSummariesItemSchema,
      execute: async (parsed): Promise<ReservationSummariesListResult> =>
        client.reservationsSummariesListByReservationOrderAndReservation({ ...parsed }),
    }),
    defineTool({
      name: "operations_list",
      description: "Lists all of the available consumption REST API operations.",
      method: "GET",
      path: `${CONSUMPTION}/operations`,
      operationId: "Operations_List",
      schema: operationsSchema,
      execute: async (parsed): Promise<OperationListResult> => client.operationsList({ ...parsed }),
    }),
    defineTool({
      name: "tags_get",
      description: "Get all available tag keys for a billing account.",
      method: "GET",
      path: `/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}${CONSUMPTION}/tags`,
      operationId: "Tags_Get",
      schema: billingAccountSchema,
      execute: async (parsed): Promise<Tags> => client.tagsGet({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_list_by_billing_period",
      description: "Lists the marketplaces for a scope by billing period and subscriptionId.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${BILLING_PERIODS}${CONSUMPTION}/marketplaces`,
      operationId: "Marketplaces_ListByBillingPeriod",
      schema: subscriptionBillingPeriodSchema,
      execute: async (parsed): Promise<MarketplacesListResult> =>
        client.marketplacesListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "price_sheet_get_by_billing_period",
      description: "Get the price sheet for a scope by subscriptionId and billing period.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${BILLING_PERIODS}${CONSUMPTION}/pricesheets/default`,
      operationId: "PriceSheet_GetByBillingPeriod",
      schema: subscriptionPriceSheetBillingPeriodSchema,
      execute: async (parsed): Promise<PriceSheetResult> =>
        client.priceSheetGetByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_list_by_billing_period",
      description: "Lists the usage details for a scope by billing period.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${BILLING_PERIODS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetails_ListByBillingPeriod",
      schema: subscriptionUsageBillingPeriodSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> =>
        client.usageDetailsListByBillingPeriod({ ...parsed }),
    }),
    defineTool({
      name: "budgets_list",
      description: "Lists all budgets for a subscription.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/budgets`,
      operationId: "Budgets_List",
      schema: subscriptionSchema,
      execute: async (parsed): Promise<BudgetsListResult> => client.budgetsList({ ...parsed }),
    }),
    defineTool({
      name: "budgets_delete",
      description: "The operation to delete a budget.",
      method: "DELETE",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/budgets/{budgetName}`,
      operationId: "Budgets_Delete",
      schema: budgetSchema,
      execute: async (parsed): Promise<void> => client.budgetsDelete({ ...parsed }),
    }),
    defineTool({
      name: "budgets_get",
      description: "Gets the budget for a subscription by budget name.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/budgets/{budgetName}`,
      operationId: "Budgets_Get",
      schema: budgetSchema,
      execute: async (parsed): Promise<Budget> => client.budgetsGet({ ...parsed }),
    }),
    defineTool({
      name: "budgets_create_or_update",
      description: "The operation to create or update a budget.",
      method: "PUT",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/budgets/{budgetName}`,
      operationId: "Budgets_CreateOrUpdate",
      schema: budgetSchema,
      execute: async (parsed): Promise<Budget> => client.budgetsCreateOrUpdate({ ...parsed }),
    }),
    defineTool({
      name: "marketplaces_list",
      description: "Lists the marketplaces for a scope by subscriptionId and current billing period.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/marketplaces`,
      operationId: "Marketplaces_List",
      schema: subscriptionMarketplacesSchema,
      execute: async (parsed): Promise<MarketplacesListResult> => client.marketplacesList({ ...parsed }),
    }),
    defineTool({
      name: "price_sheet_get",
      description: "Gets the price sheet for a scope by subscriptionId.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/pricesheets/default`,
      operationId: "PriceSheet_Get",
      schema: subscriptionPriceSheetSchema,
      execute: async (parsed): Promise<PriceSheetResult> => client.priceSheetGet({ ...parsed }),
    }),
    defineTool({
      name: "reservation_recommendations_list",
      description: "List of recommendations for purchasing reserved instances.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/reservationRecommendations`,
      operationId: "ReservationRecommendations_List",
      schema: subscriptionRecommendationsSchema,
      execute: async (parsed): Promise<ReservationRecommendationsListResult> =>
        client.reservationRecommendationsList({ ...parsed }),
    }),
    defineTool({
      name: "usage_details_list",
      description: "Lists the usage details for a scope by current billing period.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${CONSUMPTION}/usageDetails`,
      operationId: "UsageDetails_List",
      schema: subscriptionUsageSchema,
      execute: async (parsed): Promise<UsageDetailsListResult> => client.usageDetailsList({ ...parsed }),
    }),
    defineTool({
      name: "budgets_list_by_resource_group_name",
      description: "Lists all budgets for a resource group under a subscription.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${RESOURCE_GROUPS}${CONSUMPTION}/budgets`,
      operationId: "Budgets_ListByResourceGroupName",
      schema: resourceGroupBudgetsSchema,
      execute: async (parsed): Promise<BudgetsListResult> =>
        client.budgetsListByResourceGroupName({ ...parsed }),
    }),
    defineTool({
      name: "budgets_delete_by_resource_group_name",
      description: "The operation to delete a budget in a resource group.",
      method: "DELETE",
      path: `${SUBSCRIPTIONS}${RESOURCE_GROUPS}${CONSUMPTION}/budgets/{budgetName}`,
      operationId: "Budgets_DeleteByResourceGroupName",
      schema: resourceGroupBudgetSchema,
      execute: async (parsed): Promise<void> =>
        client.budgetsDeleteByResourceGroupName({ ...parsed }),
    }),
    defineTool({
      name: "budgets_get_by_resource_group_name",
      description: "Gets the budget for a resource group under a subscription by budget name.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${RESOURCE_GROUPS}${CONSUMPTION}/budgets/{budgetName}`,
      operationId: "Budgets_GetByResourceGroupName",
      schema: resourceGroupBudgetSchema,
      execute: async (parsed): Promise<Budget> =>
        client.budgetsGetByResourceGroupName({ ...parsed }),
    }),
    defineTool({
      name: "budgets_create_or_update_by_resource_group_name",
      description: "The operation to create or update a budget in a resource group.",
      method: "PUT",
      path: `${SUBSCRIPTIONS}${RESOURCE_GROUPS}${CONSUMPTION}/budgets/{budgetName}`,
      operationId: "Budgets_CreateOrUpdateByResourceGroupName",
      schema: resourceGroupBudgetSchema,
      execute: async (parsed): Promise<Budget> =>
        client.budgetsCreateOrUpdateByResourceGroupName({ ...parsed }),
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ConsumptionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ConsumptionClient());
