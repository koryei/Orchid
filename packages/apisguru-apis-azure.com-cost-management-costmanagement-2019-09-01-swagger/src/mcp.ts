import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DimensionsListResult,
  type Export,
  type ExportExecutionListResult,
  type ExportListResult,
  type OperationListResult,
  type QueryDefinition,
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

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2019-09-01-swagger";
const SERVER_VERSION = "2019-09-01";

const scope = z
  .string()
  .min(1)
  .describe(
    "ARM scope, e.g. subscriptions/{id}, subscriptions/{id}/resourceGroups/{rg}, providers/Microsoft.Billing/billingAccounts/{id}"
  );
const exportName = z.string().min(1).describe("The export name");

const aggregation = z
  .object({
    name: z.string().min(1).describe("The column to aggregate"),
    function: z.enum(["Sum"]).describe("The aggregation function"),
  })
  .strict();

const comparisonExpression = z
  .object({
    name: z.string().min(1),
    operator: z.enum(["In"]),
    values: z.array(z.string()).min(1),
  })
  .strict();

const filterSchema: z.ZodType<{
  and?: unknown[];
  or?: unknown[];
  not?: unknown;
  dimension?: { name: string; operator: "In"; values: string[] };
  tag?: { name: string; operator: "In"; values: string[] };
}> = z.lazy(() =>
  z
    .object({
      and: z.array(filterSchema).min(2).optional(),
      or: z.array(filterSchema).min(2).optional(),
      not: filterSchema.optional(),
      dimension: comparisonExpression.optional(),
      tag: comparisonExpression.optional(),
    })
    .strict()
);

const grouping = z
  .object({
    type: z.enum(["Tag", "Dimension"]),
    name: z.string().min(1),
  })
  .strict();

const sorting = z
  .object({
    name: z.string().min(1),
    querySortingDirection: z.enum(["Ascending", "Descending"]),
  })
  .strict();

const dataset = z
  .object({
    aggregation: z.record(aggregation).optional(),
    configuration: z.object({ columns: z.array(z.string()).optional() }).strict().optional(),
    filter: filterSchema.optional(),
    granularity: z.enum(["Daily", "Hourly"]).optional(),
    grouping: z.array(grouping).optional(),
    sorting: z.array(sorting).optional(),
  })
  .strict();

const queryDefinition = z
  .object({
    type: z.enum(["Usage"]),
    timeframe: z.enum([
      "WeekToDate",
      "MonthToDate",
      "YearToDate",
      "TheLastWeek",
      "TheLastMonth",
      "TheLastYear",
      "Custom",
    ]),
    dataset: dataset.optional(),
    timePeriod: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict().optional(),
  })
  .strict();

const deliveryDestination = z
  .object({
    resourceId: z.string().min(1),
    container: z.string().min(1),
    rootFolderPath: z.string().optional(),
  })
  .strict();

const exportSchedule = z
  .object({
    recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]),
    recurrencePeriod: z.object({ from: z.string().min(1), to: z.string().optional() }).strict().optional(),
    status: z.enum(["Active", "Inactive"]).optional(),
  })
  .strict();

const exportBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        definition: queryDefinition,
        deliveryInfo: z.object({ destination: deliveryDestination }).strict(),
        format: z.enum(["Csv"]).optional(),
        schedule: exportSchedule.optional(),
      })
      .strict(),
  })
  .strict();

const operationsListSchema = z.object({}).strict();
const dimensionsListSchema = z
  .object({
    scope,
    filter: z.string().optional().describe("OData filter, e.g. properties/category eq 'resourceId'"),
    expand: z.string().optional().describe("Expand properties/data within a dimension category"),
    skipToken: z.string().optional().describe("Page continuation token"),
    top: z.number().int().min(1).max(1000).optional().describe("Max number of dimension rows"),
  })
  .strict();
const exportsListSchema = z.object({ scope }).strict();
const exportGetSchema = z.object({ scope, exportName }).strict();
const exportCreateSchema = z.object({ scope, exportName, body: exportBody }).strict();
const querySchema = z.object({ scope, body: queryDefinition }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
  return [
    {
      name: "operations_list",
      description: "List all available Azure Cost Management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.CostManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "dimensions_list_by_scope",
      description: "List the cost dimensions available at a billing, subscription, resource group or management group scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_ListBySubscription",
      inputSchema: dimensionsListSchema,
      handler: (input) =>
        run(
          dimensionsListSchema,
          input,
          async (parsed): Promise<DimensionsListResult> =>
            client.listDimensions({
              scope: parsed.scope,
              filter: parsed.filter,
              expand: parsed.expand,
              skipToken: parsed.skipToken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "exports_list",
      description: "List every cost export configured at the given scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports",
      operationId: "Exports_List",
      inputSchema: exportsListSchema,
      handler: (input) =>
        run(
          exportsListSchema,
          input,
          async (parsed): Promise<ExportListResult> => client.listExports({ scope: parsed.scope })
        ),
    },
    {
      name: "exports_delete",
      description: "Delete a cost export by name at the given scope.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_Delete",
      inputSchema: exportGetSchema,
      handler: (input) =>
        run(exportGetSchema, input, async (parsed): Promise<void> => {
          await client.deleteExport({ scope: parsed.scope, exportName: parsed.exportName });
        }),
    },
    {
      name: "exports_get",
      description: "Get a single cost export definition by name at the given scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_Get",
      inputSchema: exportGetSchema,
      handler: (input) =>
        run(
          exportGetSchema,
          input,
          async (parsed): Promise<Export> =>
            client.getExport({ scope: parsed.scope, exportName: parsed.exportName })
        ),
    },
    {
      name: "exports_create_or_update",
      description: "Create or update a cost export definition at the given scope.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_CreateOrUpdate",
      inputSchema: exportCreateSchema,
      handler: (input) =>
        run(
          exportCreateSchema,
          input,
          async (parsed): Promise<Export> =>
            client.createOrUpdateExport(parsed.body as Export, {
              scope: parsed.scope,
              exportName: parsed.exportName,
            })
        ),
    },
    {
      name: "exports_execute",
      description: "Run a cost export immediately at the given scope.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
      operationId: "Exports_Execute",
      inputSchema: exportGetSchema,
      handler: (input) =>
        run(exportGetSchema, input, async (parsed): Promise<void> => {
          await client.executeExport({ scope: parsed.scope, exportName: parsed.exportName });
        }),
    },
    {
      name: "exports_get_execution_history",
      description: "Get the execution history of a cost export at the given scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
      operationId: "Exports_GetExecutionHistory",
      inputSchema: exportGetSchema,
      handler: (input) =>
        run(
          exportGetSchema,
          input,
          async (parsed): Promise<ExportExecutionListResult> =>
            client.getExportExecutionHistory({ scope: parsed.scope, exportName: parsed.exportName })
        ),
    },
    {
      name: "query_usage_by_scope",
      description: "Query aggregated usage and cost data for a scope with grouping, filtering and sorting.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.CostManagement/query",
      operationId: "Query_UsageByScope",
      inputSchema: querySchema,
      handler: (input) =>
        run(
          querySchema,
          input,
          async (parsed): Promise<QueryResult> =>
            client.queryUsageByScope(parsed.body as QueryDefinition, { scope: parsed.scope })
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
