import { z } from "zod";
import {
  ApiError,
  RegionHealthClient,
  type MetricsSourceType,
  type MetricsUnit,
  type MetricsValue,
  type RegionHealth,
  type RegionHealthList,
  type RegionHealthModel,
  type UsageMetric,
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

/** Semantic MCP server exposing every operation of the RegionHealth API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-regionhealth-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const locationSchema = z.string().min(1).describe("Name of the region.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const metricsSourceTypeSchema: z.ZodType<MetricsSourceType> = z
  .enum(["PhysicalNode", "VirtualMachine", "ResourceProvider"])
  .describe("The origin of the metric.");

const metricsUnitSchema: z.ZodType<MetricsUnit> = z
  .enum(["One", "Percentage", "B", "KB", "MB", "GB", "TB"])
  .describe("The unit of the metric.");

const metricsValueSchema: z.ZodType<MetricsValue> = z
  .object({
    maCounterName: z.string().optional().describe("Name of the counter."),
    name: z.string().optional().describe("Name of the usage metric."),
    observedTimestamp: z.string().optional().describe("Time counter was observed."),
    sourceName: metricsSourceTypeSchema.optional(),
    sourceType: z.string().optional().describe("Type of the source."),
    unit: metricsUnitSchema.optional(),
    value: z.number().optional().describe("Value of the usage metric."),
  })
  .strict();

const usageMetricSchema: z.ZodType<UsageMetric> = z
  .object({
    metricsValue: z.array(metricsValueSchema).optional().describe("List of usage metrics."),
    name: z.string().optional().describe("Name of the usage metric."),
  })
  .strict();

const regionHealthModelSchema: z.ZodType<RegionHealthModel> = z
  .object({
    alertSummary: z
      .object({
        criticalAlertCount: z.number().int().optional().describe("The number of critical alerts for the service."),
        warningAlertCount: z.number().int().optional().describe("The number of warning alerts for the service."),
      })
      .strict()
      .optional()
      .describe("Summary of the alerts."),
    usageMetrics: z.array(usageMetricSchema).optional().describe("List of usage metrics for the region."),
  })
  .strict();

const regionHealthSchema: z.ZodType<RegionHealth> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    location: z.string().optional().describe("The Azure Region where the resource lives."),
    name: z.string().optional().describe("The name of the resource."),
    properties: regionHealthModelSchema.optional().describe("Contains information related to the health of a region."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const regionScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
};

const listRegionHealthsSchema = z.object({ ...regionScopeShape, filter: filterSchema }).strict();

const regionHealthRefSchema = z.object({ ...regionScopeShape, location: locationSchema }).strict();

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
export function createMcpTools(client: RegionHealthClient): readonly McpTool[] {
  return [
    {
      name: "region_healths_list",
      description: "Returns the list of all health status for the region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths",
      operationId: "RegionHealths_List",
      inputSchema: listRegionHealthsSchema,
      handler: (input) =>
        run(listRegionHealthsSchema, input, async (parsed): Promise<RegionHealthList> =>
          client.listRegionHealths(parsed)
        ),
    },
    {
      name: "region_healths_get",
      description: "Returns the requested health status of a region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}",
      operationId: "RegionHealths_Get",
      inputSchema: regionHealthRefSchema,
      handler: (input) =>
        run(regionHealthRefSchema, input, async (parsed): Promise<RegionHealth> => client.getRegionHealth(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RegionHealthClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RegionHealthClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RegionHealthClient());
