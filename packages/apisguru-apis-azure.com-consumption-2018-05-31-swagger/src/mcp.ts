import { z } from "zod";
import {
  ApiError,
  ConsumptionClient,
  type ForecastsListResult,
  type ListQueryOptions,
  type OperationListResult,
  type PriceSheetResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-05-31-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Azure Subscription ID.");
const billingAccountIdSchema = z.string().min(1).describe("BillingAccount ID.");
const departmentIdSchema = z.string().min(1).describe("Department ID.");
const enrollmentAccountIdSchema = z.string().min(1).describe("EnrollmentAccount ID.");
const billingPeriodNameSchema = z.string().min(1).describe("Billing Period Name, for example 201702.");

const oDataQueryShape = {
  expand: z
    .string()
    .optional()
    .describe("Expands properties/additionalProperties or properties/meterDetails within the results."),
  filter: z.string().optional().describe("OData filter expression, for example tags eq 'dev:tools'."),
  apply: z.string().optional().describe("OData apply expression used to aggregate results by tags."),
  skiptoken: z
    .string()
    .optional()
    .describe("Continuation token taken from the nextLink of a previous partial result."),
  top: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("Limits the number of results to the most recent N entries."),
};

type ODataQueryInput = {
  expand?: string;
  filter?: string;
  apply?: string;
  skiptoken?: string;
  top?: number;
};

function queryOf(parsed: ODataQueryInput): ListQueryOptions {
  const query: {
    expand?: string;
    filter?: string;
    apply?: string;
    skiptoken?: string;
    top?: number;
  } = {};
  if (parsed.expand !== undefined) query.expand = parsed.expand;
  if (parsed.filter !== undefined) query.filter = parsed.filter;
  if (parsed.apply !== undefined) query.apply = parsed.apply;
  if (parsed.skiptoken !== undefined) query.skiptoken = parsed.skiptoken;
  if (parsed.top !== undefined) query.top = parsed.top;
  return query;
}

const operationsInputSchema = z.object({}).strict();

const billingAccountInputSchema = z.object({ billingAccountId: billingAccountIdSchema }).extend(oDataQueryShape).strict();
const billingAccountPeriodInputSchema = z
  .object({ billingAccountId: billingAccountIdSchema, billingPeriodName: billingPeriodNameSchema })
  .extend(oDataQueryShape)
  .strict();
const departmentInputSchema = z.object({ departmentId: departmentIdSchema }).extend(oDataQueryShape).strict();
const departmentPeriodInputSchema = z
  .object({ departmentId: departmentIdSchema, billingPeriodName: billingPeriodNameSchema })
  .extend(oDataQueryShape)
  .strict();
const enrollmentAccountInputSchema = z
  .object({ enrollmentAccountId: enrollmentAccountIdSchema })
  .extend(oDataQueryShape)
  .strict();
const enrollmentAccountPeriodInputSchema = z
  .object({ enrollmentAccountId: enrollmentAccountIdSchema, billingPeriodName: billingPeriodNameSchema })
  .extend(oDataQueryShape)
  .strict();

const priceSheetQueryShape = {
  expand: oDataQueryShape.expand,
  skiptoken: oDataQueryShape.skiptoken,
  top: oDataQueryShape.top,
};

const priceSheetInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema })
  .extend(priceSheetQueryShape)
  .strict();
const priceSheetByPeriodInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema, billingPeriodName: billingPeriodNameSchema })
  .extend(priceSheetQueryShape)
  .strict();
const subscriptionPeriodInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema, billingPeriodName: billingPeriodNameSchema })
  .extend(oDataQueryShape)
  .strict();
const subscriptionInputSchema = z.object({ subscriptionId: subscriptionIdSchema }).extend(oDataQueryShape).strict();
const forecastInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: z
      .string()
      .optional()
      .describe("Filters forecasts by properties/usageDate, properties/chargeType or properties/grain."),
  })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return [
    {
      name: "usage_details_list_for_billing_period_by_billing_account",
      description:
        "Lists the usage details based on billingAccountId for a scope by billing period. Available for May 1, 2014 or later.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByBillingAccount",
      inputSchema: billingAccountPeriodInputSchema,
      handler: (input) =>
        run(
          billingAccountPeriodInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByBillingAccount(
              parsed.billingAccountId,
              parsed.billingPeriodName,
              queryOf(parsed)
            )
        ),
    },
    {
      name: "usage_details_list_by_billing_account",
      description: "Lists the usage details by billingAccountId for a scope by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByBillingAccount",
      inputSchema: billingAccountInputSchema,
      handler: (input) =>
        run(
          billingAccountInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByBillingAccount(parsed.billingAccountId, queryOf(parsed))
        ),
    },
    {
      name: "usage_details_list_for_billing_period_by_department",
      description: "Lists the usage details based on departmentId for a scope by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByDepartment",
      inputSchema: departmentPeriodInputSchema,
      handler: (input) =>
        run(
          departmentPeriodInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByDepartment(
              parsed.departmentId,
              parsed.billingPeriodName,
              queryOf(parsed)
            )
        ),
    },
    {
      name: "usage_details_list_by_department",
      description: "Lists the usage details by departmentId for a scope by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByDepartment",
      inputSchema: departmentInputSchema,
      handler: (input) =>
        run(
          departmentInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByDepartment(parsed.departmentId, queryOf(parsed))
        ),
    },
    {
      name: "usage_details_list_for_billing_period_by_enrollment_account",
      description: "Lists the usage details based on enrollmentAccountId for a scope by billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount",
      inputSchema: enrollmentAccountPeriodInputSchema,
      handler: (input) =>
        run(
          enrollmentAccountPeriodInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsForBillingPeriodByEnrollmentAccount(
              parsed.enrollmentAccountId,
              parsed.billingPeriodName,
              queryOf(parsed)
            )
        ),
    },
    {
      name: "usage_details_list_by_enrollment_account",
      description: "Lists the usage details by enrollmentAccountId for a scope by current billing period.",
      method: "GET",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_ListByEnrollmentAccount",
      inputSchema: enrollmentAccountInputSchema,
      handler: (input) =>
        run(
          enrollmentAccountInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByEnrollmentAccount(parsed.enrollmentAccountId, queryOf(parsed))
        ),
    },
    {
      name: "operations_list",
      description: "Lists all of the available consumption REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Consumption/operations",
      operationId: "Operations_List",
      inputSchema: operationsInputSchema,
      handler: (input) =>
        run(operationsInputSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "price_sheet_get_by_billing_period",
      description: "Get the price sheet for a scope by subscriptionId and billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_GetByBillingPeriod",
      inputSchema: priceSheetByPeriodInputSchema,
      handler: (input) =>
        run(
          priceSheetByPeriodInputSchema,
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
      inputSchema: subscriptionPeriodInputSchema,
      handler: (input) =>
        run(
          subscriptionPeriodInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetailsByBillingPeriod(parsed.subscriptionId, parsed.billingPeriodName, queryOf(parsed))
        ),
    },
    {
      name: "forecasts_list",
      description: "Lists the forecast charges by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
      operationId: "Forecasts_List",
      inputSchema: forecastInputSchema,
      handler: (input) =>
        run(
          forecastInputSchema,
          input,
          async (parsed): Promise<ForecastsListResult> =>
            client.listForecasts(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "price_sheet_get",
      description: "Gets the price sheet for a scope by subscriptionId.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
      operationId: "PriceSheet_Get",
      inputSchema: priceSheetInputSchema,
      handler: (input) =>
        run(
          priceSheetInputSchema,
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
      name: "usage_details_list",
      description: "Lists the usage details for a scope by current billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails",
      operationId: "UsageDetails_List",
      inputSchema: subscriptionInputSchema,
      handler: (input) =>
        run(
          subscriptionInputSchema,
          input,
          async (parsed): Promise<UsageDetailsListResult> =>
            client.listUsageDetails(parsed.subscriptionId, queryOf(parsed))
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
