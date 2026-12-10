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

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.CostManagement/operations";
const DIMENSIONS_PATH = "/{scope}/providers/Microsoft.CostManagement/dimensions";
const EXPORTS_PATH = "/{scope}/providers/Microsoft.CostManagement/exports";
const EXPORT_PATH = "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}";
const EXPORT_RUN_PATH = "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run";
const EXPORT_RUN_HISTORY_PATH = "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory";
const QUERY_PATH = "/{scope}/providers/Microsoft.CostManagement/query";

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)?$/i)
  .optional()
  .describe("Azure API version, defaults to 2019-11-01");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Resource scope, e.g. subscriptions/{subscriptionId}, subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}, or providers/Microsoft.Billing/billingAccounts/{billingAccountId}"
  );

const exportNameSchema = z.string().min(1).describe("Name of the export");

const comparisonExpressionSchema = z
  .object({
    name: z.string().min(1).describe("Column name used in the comparison"),
    operator: z.literal("In"),
    values: z.array(z.string()).min(1),
  })
  .strict();

const filterSchema: z.ZodType<QueryFilter> = z.lazy(() =>
  z
    .object({
      and: z.array(filterSchema).min(2).optional(),
      or: z.array(filterSchema).min(2).optional(),
      not: filterSchema.optional(),
      dimension: comparisonExpressionSchema.optional(),
      tag: comparisonExpressionSchema.optional(),
    })
    .strict()
);

const queryDefinitionSchema = z
  .object({
    type: z.enum(["Usage", "ActualCost", "AmortizedCost"]),
    timeframe: z.enum([
      "MonthToDate",
      "BillingMonthToDate",
      "TheLastMonth",
      "TheLastBillingMonth",
      "WeekToDate",
      "Custom",
    ]),
    dataset: z
      .object({
        aggregation: z
          .record(
            z
              .object({
                name: z.string().min(1),
                function: z.literal("Sum"),
              })
              .strict()
          )
          .optional(),
        configuration: z
          .object({ columns: z.array(z.string()).optional() })
          .strict()
          .optional(),
        filter: filterSchema.optional(),
        granularity: z.literal("Daily").optional(),
        grouping: z
          .array(
            z
              .object({
                type: z.enum(["Tag", "Dimension"]),
                name: z.string().min(1),
              })
              .strict()
          )
          .max(2)
          .optional(),
      })
      .strict()
      .optional(),
    timePeriod: z
      .object({ from: z.string().min(1), to: z.string().min(1) })
      .strict()
      .optional(),
  })
  .strict();

const exportSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        definition: queryDefinitionSchema,
        deliveryInfo: z
          .object({
            destination: z
              .object({
                resourceId: z.string().min(1),
                container: z.string().min(1),
                rootFolderPath: z.string().optional(),
              })
              .strict(),
          })
          .strict(),
        format: z.literal("Csv").optional(),
        schedule: z
          .object({
            recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]),
            recurrencePeriod: z
              .object({ from: z.string().min(1), to: z.string().min(1).optional() })
              .strict()
              .optional(),
            status: z.enum(["Active", "Inactive"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const dimensionsListSchema = z
  .object({
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
    filter: z
      .string()
      .optional()
      .describe("OData filter, e.g. properties/category eq 'resourceId'"),
    expand: z.string().optional().describe("Expand clause, e.g. properties/data"),
    skiptoken: z.string().optional().describe("Continuation token from a previous nextLink"),
    top: z.number().int().min(1).max(1000).optional().describe("Limit to the most recent N results"),
  })
  .strict();

const exportsListSchema = z.object({ scope: scopeSchema, apiVersion: apiVersionSchema }).strict();

const exportByNameSchema = z
  .object({
    scope: scopeSchema,
    exportName: exportNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const exportCreateOrUpdateSchema = z
  .object({
    scope: scopeSchema,
    exportName: exportNameSchema,
    apiVersion: apiVersionSchema,
    body: exportSchema,
  })
  .strict();

const queryUsageSchema = z
  .object({
    scope: scopeSchema,
    apiVersion: apiVersionSchema,
    body: queryDefinitionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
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
      description: "Lists all of the available cost management REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> => client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "dimensions_list",
      description: "Lists the cost management dimensions available at the given scope.",
      method: "GET",
      path: DIMENSIONS_PATH,
      operationId: "Dimensions_List",
      inputSchema: dimensionsListSchema,
      handler: (input) =>
        run(
          dimensionsListSchema,
          input,
          async (parsed): Promise<DimensionsListResult> =>
            client.listDimensions({
              scope: parsed.scope,
              apiVersion: parsed.apiVersion,
              filter: parsed.filter,
              expand: parsed.expand,
              skiptoken: parsed.skiptoken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "exports_list",
      description: "Lists all cost management exports configured at the given scope.",
      method: "GET",
      path: EXPORTS_PATH,
      operationId: "Exports_List",
      inputSchema: exportsListSchema,
      handler: (input) =>
        run(
          exportsListSchema,
          input,
          async (parsed): Promise<ExportListResult> =>
            client.listExports({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "exports_delete",
      description: "Deletes the named cost management export at the given scope.",
      method: "DELETE",
      path: EXPORT_PATH,
      operationId: "Exports_Delete",
      inputSchema: exportByNameSchema,
      handler: (input) =>
        run(exportByNameSchema, input, async (parsed): Promise<void> => {
          await client.deleteExport({
            scope: parsed.scope,
            exportName: parsed.exportName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "exports_get",
      description: "Gets the named cost management export at the given scope.",
      method: "GET",
      path: EXPORT_PATH,
      operationId: "Exports_Get",
      inputSchema: exportByNameSchema,
      handler: (input) =>
        run(
          exportByNameSchema,
          input,
          async (parsed): Promise<Export> =>
            client.getExport({
              scope: parsed.scope,
              exportName: parsed.exportName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "exports_create_or_update",
      description: "Creates or updates the named cost management export at the given scope.",
      method: "PUT",
      path: EXPORT_PATH,
      operationId: "Exports_CreateOrUpdate",
      inputSchema: exportCreateOrUpdateSchema,
      handler: (input) =>
        run(
          exportCreateOrUpdateSchema,
          input,
          async (parsed): Promise<Export> =>
            client.createOrUpdateExport({
              scope: parsed.scope,
              exportName: parsed.exportName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "exports_execute",
      description: "Runs the named cost management export on demand.",
      method: "POST",
      path: EXPORT_RUN_PATH,
      operationId: "Exports_Execute",
      inputSchema: exportByNameSchema,
      handler: (input) =>
        run(exportByNameSchema, input, async (parsed): Promise<void> => {
          await client.executeExport({
            scope: parsed.scope,
            exportName: parsed.exportName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "exports_get_execution_history",
      description: "Gets the execution history of the named cost management export.",
      method: "GET",
      path: EXPORT_RUN_HISTORY_PATH,
      operationId: "Exports_GetExecutionHistory",
      inputSchema: exportByNameSchema,
      handler: (input) =>
        run(
          exportByNameSchema,
          input,
          async (parsed): Promise<ExportExecutionListResult> =>
            client.getExecutionHistory({
              scope: parsed.scope,
              exportName: parsed.exportName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "query_usage",
      description: "Queries cost and usage data for the given scope.",
      method: "POST",
      path: QUERY_PATH,
      operationId: "Query_Usage",
      inputSchema: queryUsageSchema,
      handler: (input) =>
        run(
          queryUsageSchema,
          input,
          async (parsed): Promise<QueryResult> =>
            client.queryUsage({
              scope: parsed.scope,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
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
