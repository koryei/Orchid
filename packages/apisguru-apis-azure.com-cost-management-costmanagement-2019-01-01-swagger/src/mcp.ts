import { z } from "zod";
import {
  ApiError,
  CostManagementClient,
  type DimensionsListResult,
  type Export,
  type ExportExecutionListResult,
  type ExportListResult,
  type OperationListResult,
  type QueryAggregation,
  type QueryDataset,
  type QueryDefinition,
  type QueryFilter,
  type QueryResult,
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

/** Semantic MCP server exposing every operation of the Azure Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the operation, e.g. 'subscriptions/{subscriptionId}', 'subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}' or 'providers/Microsoft.Billing/billingAccounts/{billingAccountId}'."
  );
const exportNameSchema = z.string().min(1).describe("The name of the export.");

const queryAggregationSchema: z.ZodType<QueryAggregation> = z.object({
  function: z.literal("Sum").describe("The name of the aggregation function to use."),
  name: z.string().min(1).describe("The name of the column to aggregate."),
});

const queryGroupingSchema = z.object({
  name: z.string().min(1).describe("The name of the column to group."),
  type: z.enum(["Tag", "Dimension"]).describe("The type of the grouping column."),
});

const querySortingSchema = z.object({
  name: z.string().min(1).describe("The name of the column to use in sorting."),
  querySortingDirection: z
    .enum(["Ascending", "Descending"])
    .optional()
    .describe("The sorting direction."),
});

const queryDatasetConfigurationSchema = z.object({
  columns: z.array(z.string()).optional().describe("Array of column names to be included in the query."),
});

const queryComparisonExpressionSchema = z.object({
  name: z.string().min(1).describe("The name of the column to use in comparison."),
  operator: z.literal("In").describe("The operator to use for comparison."),
  values: z.array(z.string()).min(1).describe("Array of values to use for comparison."),
});

const queryFilterSchema: z.ZodType<QueryFilter> = z.lazy(() =>
  z.object({
    and: z.array(queryFilterSchema).min(2).optional().describe("The logical AND expression."),
    dimension: queryComparisonExpressionSchema.optional().describe("The dimension comparison expression."),
    not: queryFilterSchema.optional().describe("The negated filter expression."),
    or: z.array(queryFilterSchema).min(2).optional().describe("The logical OR expression."),
    tag: queryComparisonExpressionSchema.optional().describe("The tag comparison expression."),
  })
);

const queryDatasetSchema: z.ZodType<QueryDataset> = z.object({
  aggregation: z
    .record(queryAggregationSchema)
    .optional()
    .describe("Dictionary of aggregation expressions keyed by output column alias."),
  configuration: queryDatasetConfigurationSchema.optional().describe("The configuration of the dataset."),
  filter: queryFilterSchema.optional().describe("The filter expression to apply."),
  granularity: z.enum(["Daily", "Hourly"]).optional().describe("The granularity of rows in the query."),
  grouping: z.array(queryGroupingSchema).max(2).optional().describe("Array of group by expressions."),
  sorting: z.array(querySortingSchema).optional().describe("Array of sorting configurations."),
});

const queryTimePeriodSchema = z.object({
  from: z.string().min(1).describe("The start date to pull data from."),
  to: z.string().min(1).describe("The end date to pull data to."),
});

const queryDefinitionSchema: z.ZodType<QueryDefinition> = z.object({
  dataset: queryDatasetSchema.optional().describe("The definition of data present in the query."),
  timePeriod: queryTimePeriodSchema.optional().describe("The start and end date for the query."),
  timeframe: z
    .enum([
      "WeekToDate",
      "MonthToDate",
      "YearToDate",
      "TheLastWeek",
      "TheLastMonth",
      "TheLastYear",
      "Custom",
      "BillingMonthToDate",
      "TheLastBillingMonth",
    ])
    .describe("The time frame for pulling data for the query."),
  type: z.literal("Usage").describe("The type of the query."),
});

const exportDeliveryDestinationSchema = z.object({
  container: z.string().min(1).describe("The name of the container where exports will be uploaded."),
  resourceId: z
    .string()
    .min(1)
    .describe("The resource id of the storage account where exports will be delivered."),
  rootFolderPath: z.string().optional().describe("The name of the directory where exports will be uploaded."),
});

const exportScheduleSchema = z.object({
  recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]).describe("The schedule recurrence."),
  recurrencePeriod: z
    .object({
      from: z.string().min(1).describe("The start date of recurrence."),
      to: z.string().optional().describe("The end date of recurrence."),
    })
    .optional()
    .describe("The start and end date for recurrence schedule."),
  status: z
    .enum(["Active", "Inactive"])
    .optional()
    .describe("The status of the schedule. Whether active or not."),
});

const exportPropertiesSchema = z.object({
  definition: queryDefinitionSchema.describe("The definition of the export."),
  deliveryInfo: z
    .object({ destination: exportDeliveryDestinationSchema })
    .describe("The delivery information associated with the export."),
  format: z.literal("Csv").optional().describe("The format of the export being delivered."),
  schedule: exportScheduleSchema.optional().describe("The schedule associated with the export."),
});

const exportSchema: z.ZodType<Export> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    properties: exportPropertiesSchema.optional().describe("The properties of the export."),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const dimensionsListSchema = z
  .object({
    scope: scopeSchema,
    filter: z
      .string()
      .optional()
      .describe(
        "May be used to filter dimensions by properties/category, properties/usageStart, properties/usageEnd."
      ),
    expand: z
      .string()
      .optional()
      .describe("May be used to expand the properties/data within a dimension category."),
    skipToken: z
      .string()
      .optional()
      .describe("Continuation token taken from the nextLink of a previous partial result."),
    top: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Limits the number of results to the most recent N dimension data."),
  })
  .strict();

const exportsListSchema = z.object({ scope: scopeSchema }).strict();

const exportKeySchema = z
  .object({
    scope: scopeSchema,
    exportName: exportNameSchema,
  })
  .strict();

const exportWriteSchema = z
  .object({
    scope: scopeSchema,
    exportName: exportNameSchema,
    body: exportSchema.describe("Parameters supplied to the CreateOrUpdate Export operation."),
  })
  .strict();

const queryUsageSchema = z
  .object({
    scope: scopeSchema,
    body: queryDefinitionSchema.describe("Parameters supplied to the Query Usage operation."),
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
export function createMcpTools(client: CostManagementClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available cost management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.CostManagement/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "dimensions_list_by_subscription",
      description: "Lists the dimensions by the defined scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListBySubscription",
      inputSchema: dimensionsListSchema,
      handler: (input) =>
        run(
          dimensionsListSchema,
          input,
          async (parsed): Promise<DimensionsListResult> =>
            client.listDimensions(parsed.scope, {
              filter: parsed.filter,
              expand: parsed.expand,
              skipToken: parsed.skipToken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "exports_list",
      description: "Lists all exports at the given scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports",
      operationId: "Exports_List",
      inputSchema: exportsListSchema,
      handler: (input) =>
        run(
          exportsListSchema,
          input,
          async (parsed): Promise<ExportListResult> => client.listExports(parsed.scope)
        ),
    },
    {
      name: "exports_get",
      description: "Gets the export for the defined scope by export name.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_Get",
      inputSchema: exportKeySchema,
      handler: (input) =>
        run(
          exportKeySchema,
          input,
          async (parsed): Promise<Export> => client.getExport(parsed.scope, parsed.exportName)
        ),
    },
    {
      name: "exports_create_or_update",
      description:
        "Creates or updates an export. Updates require the latest eTag obtained from a get operation.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_CreateOrUpdate",
      inputSchema: exportWriteSchema,
      handler: (input) =>
        run(
          exportWriteSchema,
          input,
          async (parsed): Promise<Export> =>
            client.createOrUpdateExport(parsed.scope, parsed.exportName, parsed.body)
        ),
    },
    {
      name: "exports_delete",
      description: "Deletes an export.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_Delete",
      inputSchema: exportKeySchema,
      handler: (input) =>
        run(exportKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteExport(parsed.scope, parsed.exportName);
          return null;
        }),
    },
    {
      name: "exports_execute",
      description: "Executes an export immediately.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
      operationId: "Exports_Execute",
      inputSchema: exportKeySchema,
      handler: (input) =>
        run(exportKeySchema, input, async (parsed): Promise<null> => {
          await client.executeExport(parsed.scope, parsed.exportName);
          return null;
        }),
    },
    {
      name: "exports_get_execution_history",
      description: "Gets the execution history of an export for the defined scope by export name.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
      operationId: "Exports_GetExecutionHistory",
      inputSchema: exportKeySchema,
      handler: (input) =>
        run(
          exportKeySchema,
          input,
          async (parsed): Promise<ExportExecutionListResult> =>
            client.getExportExecutionHistory(parsed.scope, parsed.exportName)
        ),
    },
    {
      name: "query_usage_by_scope",
      description: "Queries the usage data for the scope defined.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.CostManagement/query",
      operationId: "Query_UsageByScope",
      inputSchema: queryUsageSchema,
      handler: (input) =>
        run(
          queryUsageSchema,
          input,
          async (parsed): Promise<QueryResult> => client.queryUsage(parsed.scope, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CostManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CostManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CostManagementClient());
