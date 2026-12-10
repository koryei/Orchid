import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DimensionsParams,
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

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2018-08-31-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-08-31");

const comparisonExpressionSchema = z
  .object({
    name: z.string().min(1).describe("The name of the column to use in comparison"),
    operator: z.enum(["In", "Contains"]).describe("The operator to use for comparison"),
    values: z.array(z.string()).min(1).describe("Array of values to use for comparison"),
  })
  .strict();

const reportConfigFilterSchema: z.ZodType<ReportConfigFilter> = z.lazy(() =>
  z
    .object({
      and: z.array(reportConfigFilterSchema).min(2).optional().describe("Logical AND expression"),
      or: z.array(reportConfigFilterSchema).min(2).optional().describe("Logical OR expression"),
      not: reportConfigFilterSchema.optional().describe("Logical NOT expression"),
      dimension: comparisonExpressionSchema.optional().describe("Dimension comparison expression"),
      tag: comparisonExpressionSchema.optional().describe("Tag comparison expression"),
    })
    .strict()
);

const reportConfigDatasetSchema = z
  .object({
    aggregation: z
      .record(
        z
          .object({
            name: z.string().min(1).describe("The name of the column to aggregate"),
            function: z.literal("Sum").describe("The aggregation function to use"),
          })
          .strict()
      )
      .optional()
      .describe("Aggregation expressions keyed by output alias"),
    configuration: z
      .object({ columns: z.array(z.string()).optional().describe("Column names to include") })
      .strict()
      .optional()
      .describe("Dataset configuration"),
    filter: reportConfigFilterSchema.optional().describe("Filter expression applied to the dataset"),
    granularity: z.literal("Daily").optional().describe("Row granularity of the report"),
    grouping: z
      .array(
        z
          .object({
            type: z.enum(["Tag", "Dimension"]).describe("The type of the grouping column"),
            name: z.string().min(1).describe("The name of the column to group"),
          })
          .strict()
      )
      .max(2)
      .optional()
      .describe("Group by expressions"),
    sorting: z
      .array(
        z
          .object({
            name: z.string().min(1).describe("The name of the column to sort"),
            direction: z.enum(["Ascending", "Descending"]).optional().describe("Direction of sort"),
          })
          .strict()
      )
      .optional()
      .describe("Order by expressions"),
  })
  .strict();

const reportConfigDefinitionSchema = z
  .object({
    type: z.literal("Usage").describe("The type of the report"),
    timeframe: z
      .enum(["WeekToDate", "MonthToDate", "YearToDate", "Custom"])
      .describe("The time frame for pulling data for the report"),
    timePeriod: z
      .object({
        from: z.string().min(1).describe("The start date to pull data from"),
        to: z.string().min(1).describe("The end date to pull data to"),
      })
      .strict()
      .optional()
      .describe("Start and end date, required when timeframe is Custom"),
    dataset: reportConfigDatasetSchema.optional().describe("The definition of data present in the report"),
  })
  .strict();

const dimensionsQueryShape = {
  filter: z
    .string()
    .min(1)
    .optional()
    .describe("Filter dimensions by properties/category, properties/usageStart, properties/usageEnd"),
  expand: z.string().min(1).optional().describe("Expand the properties/data within a dimension category"),
  skiptoken: z.string().min(1).optional().describe("Continuation token from a previous nextLink"),
  top: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("Limit the number of results to the most recent N dimension data"),
  apiVersion: apiVersionSchema,
};

const billingAccountId = z.string().min(1).describe("BillingAccount ID");
const departmentId = z.string().min(1).describe("Department ID");
const enrollmentAccountId = z.string().min(1).describe("Enrollment Account ID");
const managementGroupId = z.string().min(1).describe("ManagementGroup ID");
const subscriptionId = z.string().min(1).describe("Azure Subscription ID");
const resourceGroupName = z.string().min(1).describe("Azure Resource Group Name");

const dimensionsInputSchema = z.object(dimensionsQueryShape).strict();

type DimensionsInput = z.infer<typeof dimensionsInputSchema>;

function toDimensionsParams(input: DimensionsInput): DimensionsParams {
  return {
    filter: input.filter,
    expand: input.expand,
    skiptoken: input.skiptoken,
    top: input.top,
    apiVersion: input.apiVersion,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const departmentQuerySchema = z.object({ billingAccountId, departmentId, apiVersion: apiVersionSchema, body: reportConfigDefinitionSchema }).strict();
  const departmentDimensionsSchema = z.object({ billingAccountId, departmentId, ...dimensionsQueryShape }).strict();
  const enrollmentQuerySchema = z
    .object({ billingAccountId, enrollmentAccountId, apiVersion: apiVersionSchema, body: reportConfigDefinitionSchema })
    .strict();
  const enrollmentDimensionsSchema = z.object({ billingAccountId, enrollmentAccountId, ...dimensionsQueryShape }).strict();
  const billingQuerySchema = z.object({ billingAccountId, apiVersion: apiVersionSchema, body: reportConfigDefinitionSchema }).strict();
  const billingDimensionsSchema = z.object({ billingAccountId, ...dimensionsQueryShape }).strict();
  const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();
  const managementQuerySchema = z
    .object({ managementGroupId, apiVersion: apiVersionSchema, body: reportConfigDefinitionSchema })
    .strict();
  const managementDimensionsSchema = z.object({ managementGroupId, ...dimensionsQueryShape }).strict();
  const subscriptionQuerySchema = z.object({ subscriptionId, apiVersion: apiVersionSchema, body: reportConfigDefinitionSchema }).strict();
  const subscriptionDimensionsSchema = z.object({ subscriptionId, ...dimensionsQueryShape }).strict();
  const resourceGroupDimensionsSchema = z.object({ subscriptionId, resourceGroupName, ...dimensionsQueryShape }).strict();
  const resourceGroupQuerySchema = z
    .object({ subscriptionId, resourceGroupName, apiVersion: apiVersionSchema, body: reportConfigDefinitionSchema })
    .strict();

  return [
    {
      name: "query_usage_by_department",
      description: "Query the usage data for a billing account department.",
      method: "POST",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/Query",
      operationId: "Query_UsageByDepartment",
      inputSchema: departmentQuerySchema,
      handler: (input) =>
        run(departmentQuerySchema, input, async (parsed): Promise<unknown> =>
          client.queryByDepartment(parsed.billingAccountId, parsed.departmentId, parsed.body as ReportConfigDefinition, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_dimensions_by_department",
      description: "Lists the dimensions by Department Id.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListByDepartment",
      inputSchema: departmentDimensionsSchema,
      handler: (input) =>
        run(departmentDimensionsSchema, input, async (parsed): Promise<unknown> =>
          client.listDimensionsByDepartment(parsed.billingAccountId, parsed.departmentId, toDimensionsParams(parsed))
        ),
    },
    {
      name: "query_usage_by_enrollment_account",
      description: "Query the usage data for an enrollment account.",
      method: "POST",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/Query",
      operationId: "Query_UsageByEnrollmentAccount",
      inputSchema: enrollmentQuerySchema,
      handler: (input) =>
        run(enrollmentQuerySchema, input, async (parsed): Promise<unknown> =>
          client.queryByEnrollmentAccount(parsed.billingAccountId, parsed.enrollmentAccountId, parsed.body as ReportConfigDefinition, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_dimensions_by_enrollment_account",
      description: "Lists the dimensions by Enrollment Account Id.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListByEnrollmentAccount",
      inputSchema: enrollmentDimensionsSchema,
      handler: (input) =>
        run(enrollmentDimensionsSchema, input, async (parsed): Promise<unknown> =>
          client.listDimensionsByEnrollmentAccount(parsed.billingAccountId, parsed.enrollmentAccountId, toDimensionsParams(parsed))
        ),
    },
    {
      name: "query_usage_by_billing_account",
      description: "Query the usage data for a billing account.",
      method: "POST",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query",
      operationId: "Query_UsageByBillingAccount",
      inputSchema: billingQuerySchema,
      handler: (input) =>
        run(billingQuerySchema, input, async (parsed): Promise<unknown> =>
          client.queryByBillingAccount(parsed.billingAccountId, parsed.body as ReportConfigDefinition, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_dimensions_by_billing_account",
      description: "Lists the dimensions by billingAccount Id.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListByBillingAccount",
      inputSchema: billingDimensionsSchema,
      handler: (input) =>
        run(billingDimensionsSchema, input, async (parsed): Promise<unknown> =>
          client.listDimensionsByBillingAccount(parsed.billingAccountId, toDimensionsParams(parsed))
        ),
    },
    {
      name: "list_operations",
      description: "Lists all of the available Cost Management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.CostManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<unknown> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "query_usage_by_management_group",
      description: "Lists the usage data for a management group.",
      method: "POST",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/Query",
      operationId: "Query_UsageByManagmentGroup",
      inputSchema: managementQuerySchema,
      handler: (input) =>
        run(managementQuerySchema, input, async (parsed): Promise<unknown> =>
          client.queryByManagementGroup(parsed.managementGroupId, parsed.body as ReportConfigDefinition, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_dimensions_by_management_group",
      description: "Lists the dimensions by managementGroup Id.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListByManagementGroup",
      inputSchema: managementDimensionsSchema,
      handler: (input) =>
        run(managementDimensionsSchema, input, async (parsed): Promise<unknown> =>
          client.listDimensionsByManagementGroup(parsed.managementGroupId, toDimensionsParams(parsed))
        ),
    },
    {
      name: "query_usage_by_subscription",
      description: "Query the usage data for a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query",
      operationId: "Query_UsageBySubscription",
      inputSchema: subscriptionQuerySchema,
      handler: (input) =>
        run(subscriptionQuerySchema, input, async (parsed): Promise<unknown> =>
          client.queryBySubscription(parsed.subscriptionId, parsed.body as ReportConfigDefinition, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_dimensions_by_subscription",
      description: "Lists the dimensions by subscription Id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListBySubscription",
      inputSchema: subscriptionDimensionsSchema,
      handler: (input) =>
        run(subscriptionDimensionsSchema, input, async (parsed): Promise<unknown> =>
          client.listDimensionsBySubscription(parsed.subscriptionId, toDimensionsParams(parsed))
        ),
    },
    {
      name: "list_dimensions_by_resource_group",
      description: "Lists the dimensions by resource group Id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListByResourceGroup",
      inputSchema: resourceGroupDimensionsSchema,
      handler: (input) =>
        run(resourceGroupDimensionsSchema, input, async (parsed): Promise<unknown> =>
          client.listDimensionsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, toDimensionsParams(parsed))
        ),
    },
    {
      name: "query_usage_by_resource_group",
      description: "Query the usage data for a subscription and resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query",
      operationId: "Query_UsageByResourceGroup",
      inputSchema: resourceGroupQuerySchema,
      handler: (input) =>
        run(resourceGroupQuerySchema, input, async (parsed): Promise<unknown> =>
          client.queryByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.body as ReportConfigDefinition, {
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
