import { z } from "zod";
import {
  ApiError,
  ConsumptionClient,
  type Balance,
  type Budget,
  type BudgetsListResult,
  type CostTag,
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

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-06-30-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Azure Subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("Azure Resource Group Name.");
const billingAccountIdSchema = z.string().min(1).describe("BillingAccount ID.");
const billingPeriodNameSchema = z.string().min(1).describe("Billing Period Name, for example 201702.");
const departmentIdSchema = z.string().min(1).describe("Department ID.");
const enrollmentAccountIdSchema = z.string().min(1).describe("EnrollmentAccount ID.");
const managementGroupIdSchema = z.string().min(1).describe("Azure Management Group ID.");
const reservationOrderIdSchema = z.string().min(1).describe("Order Id of the reservation.");
const reservationIdSchema = z.string().min(1).describe("Id of the reservation.");
const budgetNameSchema = z.string().min(1).describe("Budget Name.");
const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly.");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter expression supported by the operation, using eq/lt/gt/le/ge and 'and'.");
const requiredFilterSchema = z
  .string()
  .min(1)
  .describe("OData filter expression, for example properties/usageDate ge '2017-10-01'.");
const expandSchema = z
  .string()
  .optional()
  .describe("Expands properties/additionalProperties or properties/meterDetails when listing.");
const applySchema = z
  .string()
  .optional()
  .describe("OData apply expression to aggregate by tags or (tags and properties/usageStart).");
const skiptokenSchema = z
  .string()
  .optional()
  .describe("Continuation token taken from a previous response nextLink.");
const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Limits the number of results to the most recent N entries.");

const listQueryShape = {
  apply: applySchema,
  expand: expandSchema,
  filter: filterSchema,
  skiptoken: skiptokenSchema,
  top: topSchema,
};

const costTagItemSchema = z
  .object({ key: z.string().optional().describe("Cost tag key.") })
  .strict();

const costTagSchema: z.ZodType<CostTag> = z
  .object({
    eTag: z.string().optional().describe("eTag of the resource."),
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({ costTags: z.array(costTagItemSchema).optional().describe("Cost tags.") })
      .strict()
      .optional()
      .describe("The cost tag properties."),
  })
  .strict();

const budgetTimePeriodSchema = z
  .object({
    endDate: z.string().optional().describe("The end date for the budget."),
    startDate: z.string().describe("The start date for the budget."),
  })
  .strict();

const currentSpendSchema = z
  .object({
    amount: z.number().optional().describe("The total amount of cost being tracked."),
    unit: z.string().optional().describe("The unit of measure for the budget amount."),
  })
  .strict();

const filtersSchema = z
  .object({
    meters: z.array(z.string()).optional().describe("Filters on meters (GUID)."),
    resourceGroups: z.array(z.string()).optional().describe("Filters on resource groups."),
    resources: z.array(z.string()).optional().describe("Filters on resources."),
    tags: z.record(z.array(z.string())).optional().describe("Filters on tags."),
  })
  .strict();

const notificationSchema = z
  .object({
    contactEmails: z.array(z.string()).min(1).describe("Email addresses notified when the threshold is exceeded."),
    contactGroups: z.array(z.string()).optional().describe("Action groups notified when the threshold is exceeded."),
    contactRoles: z.array(z.string()).optional().describe("Contact roles notified when the threshold is exceeded."),
    enabled: z.boolean().describe("Whether the notification is enabled."),
    operator: z
      .enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"])
      .describe("The comparison operator."),
    threshold: z.number().describe("Threshold value (percent) associated with the notification."),
  })
  .strict();

const budgetSchema: z.ZodType<Budget> = z
  .object({
    eTag: z.string().optional().describe("eTag of the resource."),
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        amount: z.number().optional().describe("The total amount of cost to track with the budget."),
        category: z.enum(["Cost", "Usage"]).optional().describe("Whether the budget tracks cost or usage."),
        currentSpend: currentSpendSchema.optional().describe("The current amount of cost being tracked."),
        filters: filtersSchema.optional().describe("Filters applied to the budget."),
        notifications: z
          .record(notificationSchema)
          .optional()
          .describe("Dictionary of notifications associated with the budget."),
        timeGrain: z
          .enum(["Monthly", "Quarterly", "Annually"])
          .optional()
          .describe("The time covered by a budget."),
        timePeriod: budgetTimePeriodSchema.optional().describe("The start and end date for a budget."),
      })
      .strict()
      .optional()
      .describe("The properties of the budget."),
  })
  .strict();

const billingAccountSchema = z.object({ billingAccountId: billingAccountIdSchema }).strict();
const billingPeriodAccountSchema = z
  .object({ billingAccountId: billingAccountIdSchema, billingPeriodName: billingPeriodNameSchema })
  .strict();
const billingPeriodAccountListSchema = billingPeriodAccountSchema.extend(listQueryShape).strict();
const billingPeriodDepartmentSchema = z
  .object({ departmentId: departmentIdSchema, billingPeriodName: billingPeriodNameSchema })
  .strict();
const departmentSchema = z.object({ departmentId: departmentIdSchema }).strict();
const billingPeriodEnrollmentSchema = z
  .object({ enrollmentAccountId: enrollmentAccountIdSchema, billingPeriodName: billingPeriodNameSchema })
  .strict();
const enrollmentSchema = z.object({ enrollmentAccountId: enrollmentAccountIdSchema }).strict();
const reservationOrderSchema = z.object({ reservationOrderId: reservationOrderIdSchema }).strict();
const reservationOrderFilterSchema = reservationOrderSchema
  .extend({ filter: requiredFilterSchema })
  .strict();
const reservationOrderGrainSchema = reservationOrderSchema
  .extend({ grain: grainSchema, filter: filterSchema })
  .strict();
const reservationPairSchema = z
  .object({ reservationOrderId: reservationOrderIdSchema, reservationId: reservationIdSchema })
  .strict();
const reservationPairFilterSchema = reservationPairSchema.extend({ filter: requiredFilterSchema }).strict();
const reservationPairGrainSchema = reservationPairSchema
  .extend({ grain: grainSchema, filter: filterSchema })
  .strict();
const managementGroupSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();
const billingPeriodManagementGroupSchema = z
  .object({ managementGroupId: managementGroupIdSchema, billingPeriodName: billingPeriodNameSchema })
  .strict();
const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const subscriptionListSchema = subscriptionSchema.extend(listQueryShape).strict();
const billingPeriodSubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, billingPeriodName: billingPeriodNameSchema })
  .strict();
const billingPeriodSubscriptionListSchema = billingPeriodSubscriptionSchema.extend(listQueryShape).strict();
const priceSheetQuerySchema = z
  .object({ expand: expandSchema, skiptoken: skiptokenSchema, top: topSchema })
  .strict();
const billingPeriodSubscriptionPriceSheetSchema = billingPeriodSubscriptionSchema
  .extend({ expand: expandSchema, skiptoken: skiptokenSchema, top: topSchema })
  .strict();
const budgetNameKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, budgetName: budgetNameSchema })
  .strict();
const budgetNameWithBodySchema = budgetNameKeySchema
  .extend({ body: budgetSchema.describe("Parameters supplied to the Create Budget operation.") })
  .strict();
const resourceGroupBudgetNameKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    budgetName: budgetNameSchema,
  })
  .strict();
const resourceGroupBudgetNameWithBodySchema = resourceGroupBudgetNameKeySchema
  .extend({ body: budgetSchema.describe("Parameters supplied to the Create Budget operation.") })
  .strict();
const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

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

function listQuery(parsed: {
  apply?: string;
  expand?: string;
  filter?: string;
  skiptoken?: string;
  top?: number;
}): { apply?: string; expand?: string; filter?: string; skiptoken?: string; top?: number } {
  return {
    apply: parsed.apply,
    expand: parsed.expand,
    filter: parsed.filter,
    skiptoken: parsed.skiptoken,
    top: parsed.top,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return [
    {
      name: "balances_get_for_billing_period_by_billing_account",
      description: "Gets the balances for a scope by billing period and billingAccountId.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
      operationId: "Balances_GetForBillingPeriodByBillingAccount",
      inputSchema: billingPeriodAccountSchema,
      handler: (input) =>
        run(
          billingPeriodAccountSchema,
          input,
          async (parsed): Promise<Balance> =>
            client.getBalanceForBillingPeriodByBillingAccount(parsed.billingAccountId, parsed.billingPeriodName)
        ),
    },
    {
      name: "marketplaces_list_for_billing_period_by_billing_account",
      description: "Lists the marketplaces for a scope by billing period and billingAccountId.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListForBillingPeriodByBillingAccount",
      inputSchema: billingPeriodAccountListSchema,
      handler: (input) =>
        run(
          billingPeriodAccountListSchema,
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesForBillingPeriodByBillingAccount(
              parsed.billingAccountId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "usage_details_list_for_billing_period_by_billing_account",
      description: "Lists the usage details based on billingAccountId for a scope by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByBillingAccount",
      inputSchema: billingPeriodAccountListSchema,
      handler: (input) =>
        run(
          billingPeriodAccountListSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByBillingAccount(
              parsed.billingAccountId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "balances_get_by_billing_account",
      description: "Gets the balances for a scope by billingAccountId.",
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
      name: "cost_tags_get",
      description: "Get cost tags for a billing account.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags",
      operationId: "CostTags_Get",
      inputSchema: billingAccountSchema,
      handler: (input) =>
        run(billingAccountSchema, input, async (parsed): Promise<CostTag> => client.getCostTags(parsed.billingAccountId)),
    },
    {
      name: "cost_tags_create_or_update",
      description: "The operation to create or update cost tags associated with a billing account.",
      method: "PUT",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags",
      operationId: "CostTags_CreateOrUpdate",
      inputSchema: billingAccountSchema
        .extend({ body: costTagSchema.describe("Parameters supplied to the Create cost tags operation.") })
        .strict(),
      handler: (input) =>
        run(
          billingAccountSchema
            .extend({ body: costTagSchema.describe("Parameters supplied to the Create cost tags operation.") })
            .strict(),
          input,
          async (parsed): Promise<CostTag> => client.createOrUpdateCostTags(parsed.billingAccountId, parsed.body)
        ),
    },
    {
      name: "marketplaces_list_by_billing_account",
      description: "Lists the marketplaces for a scope by billingAccountId and current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListByBillingAccount",
      inputSchema: billingAccountSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingAccountSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesByBillingAccount(parsed.billingAccountId, listQuery(parsed))
        ),
    },
    {
      name: "usage_details_list_by_billing_account",
      description: "Lists the usage details by billingAccountId for a scope by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByBillingAccount",
      inputSchema: billingAccountSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingAccountSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByBillingAccount(parsed.billingAccountId, listQuery(parsed))
        ),
    },
    {
      name: "marketplaces_list_for_billing_period_by_department",
      description: "Lists the marketplaces for a scope by billing period and departmentId.",
      method: "GET",
      path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListForBillingPeriodByDepartment",
      inputSchema: billingPeriodDepartmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingPeriodDepartmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesForBillingPeriodByDepartment(
              parsed.departmentId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "usage_details_list_for_billing_period_by_department",
      description: "Lists the usage details based on departmentId for a scope by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByDepartment",
      inputSchema: billingPeriodDepartmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingPeriodDepartmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByDepartment(
              parsed.departmentId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "marketplaces_list_by_department",
      description: "Lists the marketplaces for a scope by departmentId and current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListByDepartment",
      inputSchema: departmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          departmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesByDepartment(parsed.departmentId, listQuery(parsed))
        ),
    },
    {
      name: "usage_details_list_by_department",
      description: "Lists the usage details by departmentId for a scope by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByDepartment",
      inputSchema: departmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          departmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByDepartment(parsed.departmentId, listQuery(parsed))
        ),
    },
    {
      name: "marketplaces_list_for_billing_period_by_enrollment_account",
      description: "Lists the marketplaces for a scope by billing period and enrollmentAccountId.",
      method: "GET",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListForBillingPeriodByEnrollmentAccount",
      inputSchema: billingPeriodEnrollmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingPeriodEnrollmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesForBillingPeriodByEnrollmentAccount(
              parsed.enrollmentAccountId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "usage_details_list_for_billing_period_by_enrollment_account",
      description: "Lists the usage details based on enrollmentAccountId for a scope by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount",
      inputSchema: billingPeriodEnrollmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingPeriodEnrollmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByEnrollmentAccount(
              parsed.enrollmentAccountId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "marketplaces_list_by_enrollment_account",
      description: "Lists the marketplaces for a scope by enrollmentAccountId and current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListByEnrollmentAccount",
      inputSchema: enrollmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          enrollmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesByEnrollmentAccount(parsed.enrollmentAccountId, listQuery(parsed))
        ),
    },
    {
      name: "usage_details_list_by_enrollment_account",
      description: "Lists the usage details by enrollmentAccountId for a scope by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByEnrollmentAccount",
      inputSchema: enrollmentSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          enrollmentSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByEnrollmentAccount(parsed.enrollmentAccountId, listQuery(parsed))
        ),
    },
    {
      name: "reservations_details_list_by_reservation_order",
      description: "Lists the reservations details for provided date range.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrder",
      inputSchema: reservationOrderFilterSchema,
      handler: (input) =>
        run(
          reservationOrderFilterSchema,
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
      inputSchema: reservationOrderGrainSchema,
      handler: (input) =>
        run(
          reservationOrderGrainSchema,
          input,
          async (parsed): Promise<ReservationSummariesListResult> =>
            client.listReservationSummariesByReservationOrder(parsed.reservationOrderId, parsed.grain, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "reservations_details_list_by_reservation_order_and_reservation",
      description: "Lists the reservations details for provided date range by order and reservation.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
      operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
      inputSchema: reservationPairFilterSchema,
      handler: (input) =>
        run(
          reservationPairFilterSchema,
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
      description: "Lists the reservations summaries for daily or monthly grain by order and reservation.",
      method: "GET",
      path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
      operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
      inputSchema: reservationPairGrainSchema,
      handler: (input) =>
        run(
          reservationPairGrainSchema,
          input,
          async (parsed): Promise<ReservationSummariesListResult> =>
            client.listReservationSummariesByReservationOrderAndReservation(
              parsed.reservationOrderId,
              parsed.reservationId,
              parsed.grain,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "operations_list",
      description: "Lists all of the available consumption REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Consumption/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "tags_get",
      description: "Get all available tag keys for a billing account.",
      method: "GET",
      path: "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags",
      operationId: "Tags_Get",
      inputSchema: billingAccountSchema,
      handler: (input) =>
        run(billingAccountSchema, input, async (parsed): Promise<TagsResult> => client.getTags(parsed.billingAccountId)),
    },
    {
      name: "aggregated_cost_get_for_billing_period_by_management_group",
      description: "Provides the aggregate cost of a management group and all child management groups by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
      inputSchema: billingPeriodManagementGroupSchema,
      handler: (input) =>
        run(
          billingPeriodManagementGroupSchema,
          input,
          async (parsed): Promise<ManagementGroupAggregatedCostResult> =>
            client.getAggregatedCostForBillingPeriodByManagementGroup(
              parsed.managementGroupId,
              parsed.billingPeriodName
            )
        ),
    },
    {
      name: "usage_details_list_for_billing_period_by_management_group",
      description: "Lists the usage detail records for all subscriptions of a management group by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByManagementGroup",
      inputSchema: billingPeriodManagementGroupSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          billingPeriodManagementGroupSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByManagementGroup(
              parsed.managementGroupId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "aggregated_cost_get_by_management_group",
      description: "Provides the aggregate cost of a management group and all child management groups.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
      operationId: "AggregatedCost_GetByManagementGroup",
      inputSchema: managementGroupSchema,
      handler: (input) =>
        run(
          managementGroupSchema,
          input,
          async (parsed): Promise<ManagementGroupAggregatedCostResult> =>
            client.getAggregatedCostByManagementGroup(parsed.managementGroupId)
        ),
    },
    {
      name: "usage_details_list_by_management_group",
      description: "Lists the usage detail records for all subscriptions belonging to a management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByManagementGroup",
      inputSchema: managementGroupSchema.extend(listQueryShape).strict(),
      handler: (input) =>
        run(
          managementGroupSchema.extend(listQueryShape).strict(),
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByManagementGroup(parsed.managementGroupId, listQuery(parsed))
        ),
    },
    {
      name: "marketplaces_list_by_billing_period",
      description: "Lists the marketplaces for a scope by billing period and subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_ListByBillingPeriod",
      inputSchema: billingPeriodSubscriptionListSchema,
      handler: (input) =>
        run(
          billingPeriodSubscriptionListSchema,
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplacesByBillingPeriod(
              parsed.subscriptionId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "price_sheet_get_by_billing_period",
      description: "Get the price sheet for a scope by subscriptionId and billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: billingPeriodSubscriptionPriceSheetSchema,
      handler: (input) =>
        run(
          billingPeriodSubscriptionPriceSheetSchema,
          input,
          async (parsed): Promise<PriceSheetResult> =>
            client.getPriceSheetByBillingPeriod(parsed.subscriptionId, parsed.billingPeriodName, {
              expand: parsed.expand,
              skiptoken: parsed.skiptoken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "usage_details_list_by_billing_period",
      description: "Lists the usage details for a scope by billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByBillingPeriod",
      inputSchema: billingPeriodSubscriptionListSchema,
      handler: (input) =>
        run(
          billingPeriodSubscriptionListSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByBillingPeriod(
              parsed.subscriptionId,
              parsed.billingPeriodName,
              listQuery(parsed)
            )
        ),
    },
    {
      name: "budgets_list",
      description: "Lists all budgets for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets",
      operationId: "Budgets_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<BudgetsListResult> => client.listBudgets(parsed.subscriptionId)
        ),
    },
    {
      name: "budgets_delete",
      description: "The operation to delete a budget.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Delete",
      inputSchema: budgetNameKeySchema,
      handler: (input) =>
        run(budgetNameKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteBudget(parsed.subscriptionId, parsed.budgetName);
          return null;
        }),
    },
    {
      name: "budgets_get",
      description: "Gets the budget for a subscription by budget name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_Get",
      inputSchema: budgetNameKeySchema,
      handler: (input) =>
        run(
          budgetNameKeySchema,
          input,
          async (parsed): Promise<Budget> => client.getBudget(parsed.subscriptionId, parsed.budgetName)
        ),
    },
    {
      name: "budgets_create_or_update",
      description: "The operation to create or update a budget.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: budgetNameWithBodySchema,
      handler: (input) =>
        run(
          budgetNameWithBodySchema,
          input,
          async (parsed): Promise<Budget> =>
            client.createOrUpdateBudget(parsed.subscriptionId, parsed.budgetName, parsed.body)
        ),
    },
    {
      name: "forecasts_list",
      description: "Lists the forecast charges by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
      operationId: "Forecasts_List",
      inputSchema: subscriptionSchema.extend({ filter: filterSchema }).strict(),
      handler: (input) =>
        run(
          subscriptionSchema.extend({ filter: filterSchema }).strict(),
          input,
          async (parsed): Promise<ForecastsListResult> =>
            client.listForecasts(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "marketplaces_list",
      description: "Lists the marketplaces for a scope by subscriptionId and current billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces",
      operationId: "Marketplaces_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<MarketplacesListResult> =>
            client.listMarketplaces(parsed.subscriptionId, listQuery(parsed))
        ),
    },
    {
      name: "price_sheet_get",
      description: "Gets the price sheet for a scope by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_Get",
      inputSchema: subscriptionSchema.extend(priceSheetQuerySchema.shape).strict(),
      handler: (input) =>
        run(
          subscriptionSchema.extend(priceSheetQuerySchema.shape).strict(),
          input,
          async (parsed): Promise<PriceSheetResult> =>
            client.getPriceSheet(parsed.subscriptionId, {
              expand: parsed.expand,
              skiptoken: parsed.skiptoken,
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
      inputSchema: subscriptionSchema.extend({ filter: filterSchema }).strict(),
      handler: (input) =>
        run(
          subscriptionSchema.extend({ filter: filterSchema }).strict(),
          input,
          async (parsed): Promise<ReservationRecommendationsListResult> =>
            client.listReservationRecommendations(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "usage_details_list",
      description: "Lists the usage details for a scope by current billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetails(parsed.subscriptionId, listQuery(parsed))
        ),
    },
    {
      name: "budgets_list_by_resource_group_name",
      description: "Lists all budgets for a resource group under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets",
      operationId: "Budgets_ListByResourceGroupName",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<BudgetsListResult> =>
            client.listBudgetsByResourceGroupName(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "budgets_delete_by_resource_group_name",
      description: "The operation to delete a budget in a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_DeleteByResourceGroupName",
      inputSchema: resourceGroupBudgetNameKeySchema,
      handler: (input) =>
        run(resourceGroupBudgetNameKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteBudgetByResourceGroupName(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.budgetName
          );
          return null;
        }),
    },
    {
      name: "budgets_get_by_resource_group_name",
      description: "Gets the budget for a resource group under a subscription by budget name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_GetByResourceGroupName",
      inputSchema: resourceGroupBudgetNameKeySchema,
      handler: (input) =>
        run(
          resourceGroupBudgetNameKeySchema,
          input,
          async (parsed): Promise<Budget> =>
            client.getBudgetByResourceGroupName(parsed.subscriptionId, parsed.resourceGroupName, parsed.budgetName)
        ),
    },
    {
      name: "budgets_create_or_update_by_resource_group_name",
      description: "The operation to create or update a budget in a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}",
      operationId: "Budgets_CreateOrUpdateByResourceGroupName",
      inputSchema: resourceGroupBudgetNameWithBodySchema,
      handler: (input) =>
        run(
          resourceGroupBudgetNameWithBodySchema,
          input,
          async (parsed): Promise<Budget> =>
            client.createOrUpdateBudgetByResourceGroupName(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.budgetName,
              parsed.body
            )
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
