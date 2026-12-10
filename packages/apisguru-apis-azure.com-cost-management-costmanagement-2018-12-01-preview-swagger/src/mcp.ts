import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DimensionsListResult,
  type OperationListResult,
  type QueryResult,
  type ReportConfigDefinition,
  type ReportConfigFilter,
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

/** Semantic MCP server exposing every operation of the Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2018-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const BILLING_ACCOUNT = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const DEPARTMENT = `${BILLING_ACCOUNT}/departments/{departmentId}`;
const ENROLLMENT_ACCOUNT = `${BILLING_ACCOUNT}/enrollmentAccounts/{enrollmentAccountId}`;
const MANAGEMENT_GROUP = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourcegroups/{resourceGroupName}`;

const OPERATIONS_PATH = "/providers/Microsoft.CostManagement/operations";
const BILLING_ACCOUNT_QUERY_PATH = `${BILLING_ACCOUNT}/providers/Microsoft.CostManagement/Query`;
const BILLING_ACCOUNT_FORECAST_PATH = `${BILLING_ACCOUNT}/providers/Microsoft.CostManagement/Forecast`;
const BILLING_ACCOUNT_DIMENSIONS_PATH = `${BILLING_ACCOUNT}/providers/Microsoft.CostManagement/dimensions`;
const DEPARTMENT_QUERY_PATH = `${DEPARTMENT}/providers/Microsoft.CostManagement/Query`;
const DEPARTMENT_FORECAST_PATH = `${DEPARTMENT}/providers/Microsoft.CostManagement/Forecast`;
const DEPARTMENT_DIMENSIONS_PATH = `${DEPARTMENT}/providers/Microsoft.CostManagement/dimensions`;
const ENROLLMENT_ACCOUNT_QUERY_PATH = `${ENROLLMENT_ACCOUNT}/providers/Microsoft.CostManagement/Query`;
const ENROLLMENT_ACCOUNT_FORECAST_PATH = `${ENROLLMENT_ACCOUNT}/providers/Microsoft.CostManagement/Forecast`;
const ENROLLMENT_ACCOUNT_DIMENSIONS_PATH = `${ENROLLMENT_ACCOUNT}/providers/Microsoft.CostManagement/dimensions`;
const MANAGEMENT_GROUP_QUERY_PATH = `${MANAGEMENT_GROUP}/providers/Microsoft.CostManagement/Query`;
const MANAGEMENT_GROUP_FORECAST_PATH = `${MANAGEMENT_GROUP}/providers/Microsoft.CostManagement/Forecast`;
const MANAGEMENT_GROUP_DIMENSIONS_PATH = `${MANAGEMENT_GROUP}/providers/Microsoft.CostManagement/dimensions`;
const SUBSCRIPTION_QUERY_PATH = `${SUBSCRIPTION}/providers/Microsoft.CostManagement/Query`;
const SUBSCRIPTION_FORECAST_PATH = `${SUBSCRIPTION}/providers/Microsoft.CostManagement/Forecast`;
const SUBSCRIPTION_DIMENSIONS_PATH = `${SUBSCRIPTION}/providers/Microsoft.CostManagement/dimensions`;
const RESOURCE_GROUP_QUERY_PATH = `${RESOURCE_GROUP}/providers/Microsoft.CostManagement/Query`;
const RESOURCE_GROUP_FORECAST_PATH = `${RESOURCE_GROUP}/providers/Microsoft.CostManagement/Forecast`;
const RESOURCE_GROUP_DIMENSIONS_PATH = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01-preview");

const billingAccountIdSchema = z.string().min(1).describe("Billing Account ID");
const departmentIdSchema = z.string().min(1).describe("Department ID");
const enrollmentAccountIdSchema = z.string().min(1).describe("Enrollment Account ID");
const managementGroupIdSchema = z.string().min(1).describe("Management Group ID");
const subscriptionIdSchema = z.string().min(1).describe("Azure Subscription ID");
const resourceGroupNameSchema = z.string().min(1).describe("Azure Resource Group Name");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Filter dimensions by properties/category, properties/usageStart or properties/usageEnd. Supported operators are 'eq', 'lt', 'gt', 'le', 'ge'."
  );
const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expand the properties/data within a dimension category. By default data is not included.");
const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token taken from the nextLink of a previous partial result.");
const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Limit the number of results to the most recent N dimension data.");

const dimensionsSchema = z
  .object({
    filter: filterSchema,
    expand: expandSchema,
    skiptoken: skiptokenSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const comparisonExpressionSchema = z
  .object({
    name: z.string().min(1).describe("The name of the column to use in comparison."),
    operator: z.enum(["In", "Contains"]).describe("The operator to use for comparison."),
    values: z.array(z.string()).min(1).describe("Array of values to use for comparison."),
  })
  .strict();

const reportFilterSchema: z.ZodType<ReportConfigFilter> = z.lazy(() =>
  z
    .object({
      and: z.array(reportFilterSchema).min(2).optional().describe("The logical AND expression."),
      dimension: comparisonExpressionSchema.optional(),
      not: reportFilterSchema.optional(),
      or: z.array(reportFilterSchema).min(2).optional().describe("The logical OR expression."),
      tag: comparisonExpressionSchema.optional(),
    })
    .strict()
);

const aggregationSchema = z
  .object({
    function: z.enum(["Sum"]).describe("The name of the aggregation function to use."),
    name: z.string().min(1).describe("The name of the column to aggregate."),
  })
  .strict();

const datasetConfigurationSchema = z
  .object({
    columns: z.array(z.string()).optional().describe("Array of column names to include in the report."),
  })
  .strict();

const groupingSchema = z
  .object({
    name: z.string().min(1).describe("The name of the column to group."),
    type: z.enum(["Tag", "Dimension"]).describe("The type of the column in the report."),
  })
  .strict();

const sortingSchema = z
  .object({
    direction: z.enum(["Ascending", "Descending"]).optional().describe("Direction of sort."),
    name: z.string().min(1).describe("The name of the column to sort."),
  })
  .strict();

const datasetSchema = z
  .object({
    aggregation: z
      .record(aggregationSchema)
      .optional()
      .describe("Dictionary of aggregation expressions, keyed by the aggregated column alias."),
    configuration: datasetConfigurationSchema.optional(),
    filter: reportFilterSchema.optional(),
    granularity: z.enum(["Daily", "Monthly"]).optional().describe("The granularity of rows in the report."),
    grouping: z.array(groupingSchema).max(2).optional().describe("Array of group by expressions."),
    sorting: z.array(sortingSchema).optional().describe("Array of order by expressions."),
  })
  .strict();

const timePeriodSchema = z
  .object({
    from: z.string().min(1).describe("The start date to pull data from (ISO 8601 date-time)."),
    to: z.string().min(1).describe("The end date to pull data to (ISO 8601 date-time)."),
  })
  .strict();

const reportConfigDefinitionSchema: z.ZodType<ReportConfigDefinition> = z
  .object({
    dataset: datasetSchema.optional(),
    timePeriod: timePeriodSchema.optional(),
    timeframe: z
      .enum(["WeekToDate", "MonthToDate", "YearToDate", "Custom"])
      .describe("The time frame for pulling data for the report."),
    type: z.enum(["Usage"]).describe("The type of the report."),
  })
  .strict();

const reportSchema = z
  .object({
    body: reportConfigDefinitionSchema.describe("Parameters supplied to the Query or Forecast operation."),
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Query-string parameters shared by the dimension listing operations. */
interface DimensionsQueryArgs {
  filter?: string;
  expand?: string;
  skiptoken?: string;
  top?: number;
  apiVersion?: string;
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

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${key}`);
  }
  return value;
}

function optionalString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function optionalNumber(record: Record<string, unknown>, key: string): number | undefined {
  const value = record[key];
  return typeof value === "number" ? value : undefined;
}

function dimensionsQuery(record: Record<string, unknown>): DimensionsQueryArgs {
  const query: DimensionsQueryArgs = {};
  const filter = optionalString(record, "filter");
  if (filter !== undefined) query.filter = filter;
  const expand = optionalString(record, "expand");
  if (expand !== undefined) query.expand = expand;
  const skiptoken = optionalString(record, "skiptoken");
  if (skiptoken !== undefined) query.skiptoken = skiptoken;
  const top = optionalNumber(record, "top");
  if (top !== undefined) query.top = top;
  const apiVersion = optionalString(record, "apiVersion");
  if (apiVersion !== undefined) query.apiVersion = apiVersion;
  return query;
}

interface DimensionsToolConfig {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly call: (record: Record<string, unknown>, query: DimensionsQueryArgs) => Promise<DimensionsListResult>;
}

function dimensionsTool(config: DimensionsToolConfig): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: "GET",
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) =>
      run(config.schema, input, async (parsed): Promise<DimensionsListResult> => {
        const record = parsed as Record<string, unknown>;
        return config.call(record, dimensionsQuery(record));
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const billingAccountReport = reportSchema.extend({ billingAccountId: billingAccountIdSchema }).strict();
  const departmentReport = billingAccountReport.extend({ departmentId: departmentIdSchema }).strict();
  const enrollmentReport = billingAccountReport
    .extend({ enrollmentAccountId: enrollmentAccountIdSchema })
    .strict();
  const managementGroupReport = reportSchema.extend({ managementGroupId: managementGroupIdSchema }).strict();
  const subscriptionReport = reportSchema.extend({ subscriptionId: subscriptionIdSchema }).strict();
  const resourceGroupReport = subscriptionReport.extend({ resourceGroupName: resourceGroupNameSchema }).strict();

  const billingAccountDimensions = dimensionsSchema.extend({ billingAccountId: billingAccountIdSchema }).strict();
  const departmentDimensions = billingAccountDimensions.extend({ departmentId: departmentIdSchema }).strict();
  const enrollmentDimensions = billingAccountDimensions
    .extend({ enrollmentAccountId: enrollmentAccountIdSchema })
    .strict();
  const managementGroupDimensions = dimensionsSchema.extend({ managementGroupId: managementGroupIdSchema }).strict();
  const subscriptionDimensions = dimensionsSchema.extend({ subscriptionId: subscriptionIdSchema }).strict();
  const resourceGroupDimensions = subscriptionDimensions.extend({ resourceGroupName: resourceGroupNameSchema }).strict();

  return [
    {
      name: "operations_list",
      description: `Lists all of the available Cost Management REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "query_usage_by_billing_account",
      description: `Query the usage data for a billing account from POST ${BILLING_ACCOUNT_QUERY_PATH}.`,
      method: "POST",
      path: BILLING_ACCOUNT_QUERY_PATH,
      operationId: "Query_UsageByBillingAccount",
      inputSchema: billingAccountReport,
      handler: (input) =>
        run(billingAccountReport, input, async (parsed): Promise<QueryResult> =>
          client.queryUsageByBillingAccount({
            billingAccountId: parsed.billingAccountId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "forecast_usage_by_billing_account",
      description: `Forecast the usage data for a billing account from POST ${BILLING_ACCOUNT_FORECAST_PATH}.`,
      method: "POST",
      path: BILLING_ACCOUNT_FORECAST_PATH,
      operationId: "Forecast_UsageByBillingAccount",
      inputSchema: billingAccountReport,
      handler: (input) =>
        run(billingAccountReport, input, async (parsed): Promise<QueryResult> =>
          client.forecastUsageByBillingAccount({
            billingAccountId: parsed.billingAccountId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    dimensionsTool({
      name: "dimensions_list_by_billing_account",
      description: `Lists the dimensions by billing account id from GET ${BILLING_ACCOUNT_DIMENSIONS_PATH}.`,
      path: BILLING_ACCOUNT_DIMENSIONS_PATH,
      operationId: "Dimensions_ListByBillingAccount",
      schema: billingAccountDimensions,
      call: (record, query) =>
        client.dimensionsListByBillingAccount({
          billingAccountId: requiredString(record, "billingAccountId"),
          ...query,
        }),
    }),
    {
      name: "query_usage_by_department",
      description: `Query the usage data for a department from POST ${DEPARTMENT_QUERY_PATH}.`,
      method: "POST",
      path: DEPARTMENT_QUERY_PATH,
      operationId: "Query_UsageByDepartment",
      inputSchema: departmentReport,
      handler: (input) =>
        run(departmentReport, input, async (parsed): Promise<QueryResult> =>
          client.queryUsageByDepartment({
            billingAccountId: parsed.billingAccountId,
            departmentId: parsed.departmentId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "forecast_usage_by_department",
      description: `Forecast the usage data for a department from POST ${DEPARTMENT_FORECAST_PATH}.`,
      method: "POST",
      path: DEPARTMENT_FORECAST_PATH,
      operationId: "Forecast_UsageByDepartment",
      inputSchema: departmentReport,
      handler: (input) =>
        run(departmentReport, input, async (parsed): Promise<QueryResult> =>
          client.forecastUsageByDepartment({
            billingAccountId: parsed.billingAccountId,
            departmentId: parsed.departmentId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    dimensionsTool({
      name: "dimensions_list_by_department",
      description: `Lists the dimensions by department id from GET ${DEPARTMENT_DIMENSIONS_PATH}.`,
      path: DEPARTMENT_DIMENSIONS_PATH,
      operationId: "Dimensions_ListByDepartment",
      schema: departmentDimensions,
      call: (record, query) =>
        client.dimensionsListByDepartment({
          billingAccountId: requiredString(record, "billingAccountId"),
          departmentId: requiredString(record, "departmentId"),
          ...query,
        }),
    }),
    {
      name: "query_usage_by_enrollment_account",
      description: `Query the usage data for an enrollment account from POST ${ENROLLMENT_ACCOUNT_QUERY_PATH}.`,
      method: "POST",
      path: ENROLLMENT_ACCOUNT_QUERY_PATH,
      operationId: "Query_UsageByEnrollmentAccount",
      inputSchema: enrollmentReport,
      handler: (input) =>
        run(enrollmentReport, input, async (parsed): Promise<QueryResult> =>
          client.queryUsageByEnrollmentAccount({
            billingAccountId: parsed.billingAccountId,
            enrollmentAccountId: parsed.enrollmentAccountId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "forecast_usage_by_enrollment_account",
      description: `Forecast the usage data for an enrollment account from POST ${ENROLLMENT_ACCOUNT_FORECAST_PATH}.`,
      method: "POST",
      path: ENROLLMENT_ACCOUNT_FORECAST_PATH,
      operationId: "Forecast_UsageByEnrollmentAccount",
      inputSchema: enrollmentReport,
      handler: (input) =>
        run(enrollmentReport, input, async (parsed): Promise<QueryResult> =>
          client.forecastUsageByEnrollmentAccount({
            billingAccountId: parsed.billingAccountId,
            enrollmentAccountId: parsed.enrollmentAccountId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    dimensionsTool({
      name: "dimensions_list_by_enrollment_account",
      description: `Lists the dimensions by enrollment account id from GET ${ENROLLMENT_ACCOUNT_DIMENSIONS_PATH}.`,
      path: ENROLLMENT_ACCOUNT_DIMENSIONS_PATH,
      operationId: "Dimensions_ListByEnrollmentAccount",
      schema: enrollmentDimensions,
      call: (record, query) =>
        client.dimensionsListByEnrollmentAccount({
          billingAccountId: requiredString(record, "billingAccountId"),
          enrollmentAccountId: requiredString(record, "enrollmentAccountId"),
          ...query,
        }),
    }),
    {
      name: "query_usage_by_management_group",
      description: `Lists the usage data for a management group from POST ${MANAGEMENT_GROUP_QUERY_PATH}.`,
      method: "POST",
      path: MANAGEMENT_GROUP_QUERY_PATH,
      operationId: "Query_UsageByManagmentGroup",
      inputSchema: managementGroupReport,
      handler: (input) =>
        run(managementGroupReport, input, async (parsed): Promise<QueryResult> =>
          client.queryUsageByManagementGroup({
            managementGroupId: parsed.managementGroupId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "forecast_usage_by_management_group",
      description: `Lists the forecasted usage data for a management group from POST ${MANAGEMENT_GROUP_FORECAST_PATH}.`,
      method: "POST",
      path: MANAGEMENT_GROUP_FORECAST_PATH,
      operationId: "Forecast_UsageByManagmentGroup",
      inputSchema: managementGroupReport,
      handler: (input) =>
        run(managementGroupReport, input, async (parsed): Promise<QueryResult> =>
          client.forecastUsageByManagementGroup({
            managementGroupId: parsed.managementGroupId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    dimensionsTool({
      name: "dimensions_list_by_management_group",
      description: `Lists the dimensions by management group id from GET ${MANAGEMENT_GROUP_DIMENSIONS_PATH}.`,
      path: MANAGEMENT_GROUP_DIMENSIONS_PATH,
      operationId: "Dimensions_ListByManagementGroup",
      schema: managementGroupDimensions,
      call: (record, query) =>
        client.dimensionsListByManagementGroup({
          managementGroupId: requiredString(record, "managementGroupId"),
          ...query,
        }),
    }),
    {
      name: "query_usage_by_subscription",
      description: `Query the usage data for a subscription from POST ${SUBSCRIPTION_QUERY_PATH}.`,
      method: "POST",
      path: SUBSCRIPTION_QUERY_PATH,
      operationId: "Query_UsageBySubscription",
      inputSchema: subscriptionReport,
      handler: (input) =>
        run(subscriptionReport, input, async (parsed): Promise<QueryResult> =>
          client.queryUsageBySubscription({
            subscriptionId: parsed.subscriptionId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "forecast_usage_by_subscription",
      description: `Forecast the usage data for a subscription from POST ${SUBSCRIPTION_FORECAST_PATH}.`,
      method: "POST",
      path: SUBSCRIPTION_FORECAST_PATH,
      operationId: "Forecast_UsageBySubscription",
      inputSchema: subscriptionReport,
      handler: (input) =>
        run(subscriptionReport, input, async (parsed): Promise<QueryResult> =>
          client.forecastUsageBySubscription({
            subscriptionId: parsed.subscriptionId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    dimensionsTool({
      name: "dimensions_list_by_subscription",
      description: `Lists the dimensions by subscription id from GET ${SUBSCRIPTION_DIMENSIONS_PATH}.`,
      path: SUBSCRIPTION_DIMENSIONS_PATH,
      operationId: "Dimensions_ListBySubscription",
      schema: subscriptionDimensions,
      call: (record, query) =>
        client.dimensionsListBySubscription({
          subscriptionId: requiredString(record, "subscriptionId"),
          ...query,
        }),
    }),
    dimensionsTool({
      name: "dimensions_list_by_resource_group",
      description: `Lists the dimensions by resource group id from GET ${RESOURCE_GROUP_DIMENSIONS_PATH}.`,
      path: RESOURCE_GROUP_DIMENSIONS_PATH,
      operationId: "Dimensions_ListByResourceGroup",
      schema: resourceGroupDimensions,
      call: (record, query) =>
        client.dimensionsListByResourceGroup({
          subscriptionId: requiredString(record, "subscriptionId"),
          resourceGroupName: requiredString(record, "resourceGroupName"),
          ...query,
        }),
    }),
    {
      name: "query_usage_by_resource_group",
      description: `Query the usage data for a subscription and resource group from POST ${RESOURCE_GROUP_QUERY_PATH}.`,
      method: "POST",
      path: RESOURCE_GROUP_QUERY_PATH,
      operationId: "Query_UsageByResourceGroup",
      inputSchema: resourceGroupReport,
      handler: (input) =>
        run(resourceGroupReport, input, async (parsed): Promise<QueryResult> =>
          client.queryUsageByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "forecast_usage_by_resource_group",
      description: `Forecast the usage data for a subscription and resource group from POST ${RESOURCE_GROUP_FORECAST_PATH}.`,
      method: "POST",
      path: RESOURCE_GROUP_FORECAST_PATH,
      operationId: "Forecast_UsageByResourceGroup",
      inputSchema: resourceGroupReport,
      handler: (input) =>
        run(resourceGroupReport, input, async (parsed): Promise<QueryResult> =>
          client.forecastUsageByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            body: parsed.body,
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
