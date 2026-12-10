import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type EventQueryParams,
  type EventsResults,
  type MetricQueryParams,
  type MetricsResult,
  type QueryBody,
  type QueryResults,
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

/** Semantic MCP server exposing every operation of the Application Insights Data Plane API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger";
const SERVER_VERSION = "0.0.1";
const APP_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Insights/components/{applicationName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group, which is case insensitive");

const applicationNameSchema = z
  .string()
  .min(1)
  .describe("Name of the Application Insights application");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-04-20)");

const eventTypeSchema = z
  .string()
  .min(1)
  .describe(
    "The type of events to query; either a standard event type (traces, customEvents, pageViews, requests, dependencies, exceptions, availabilityResults) or $all"
  );

const eventIdSchema = z.string().min(1).describe("ID of the event");

const metricIdSchema = z
  .string()
  .min(1)
  .describe("ID of the metric, either a standard AI metric or an application-specific custom metric");

const timespanSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ISO8601 time period, e.g. PT12H or P2D");

const appOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventTypeInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    eventType: eventTypeSchema,
    timespan: timespanSchema,
    filter: z.string().min(1).optional().describe("An expression used to filter the returned events"),
    search: z.string().min(1).optional().describe("A free-text search expression matched against events"),
    orderby: z.string().min(1).optional().describe("Comma-separated properties with asc (default) or desc"),
    select: z.string().min(1).optional().describe("Limits the properties returned on each event"),
    skip: z.number().int().min(0).optional().describe("Number of items to skip before returning events"),
    top: z.number().int().min(0).optional().describe("Number of events to return"),
    format: z.string().min(1).optional().describe("Format for the returned events"),
    count: z.boolean().optional().describe("Request a count of matching items with the returned events"),
    apply: z.string().min(1).optional().describe("An expression used for aggregation over returned events"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    eventType: eventTypeSchema,
    eventId: eventIdSchema,
    timespan: timespanSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const metricInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    metricId: metricIdSchema,
    timespan: timespanSchema,
    interval: z.string().min(1).optional().describe("ISO8601 duration used to segment the metric data"),
    aggregation: z
      .array(z.enum(["min", "max", "avg", "sum", "count", "unique"]))
      .min(1)
      .optional()
      .describe("Aggregations to compute for the metric"),
    segment: z.array(z.string().min(1)).min(1).optional().describe("Dimensions to segment the metric values by"),
    top: z.number().int().min(0).optional().describe("Number of segments to return"),
    orderby: z.string().min(1).optional().describe("Aggregation function and direction used to sort segments"),
    filter: z.string().min(1).optional().describe("OData filter expression over applicable metric dimensions"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const queryGetInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    query: z.string().min(1).describe("The Analytics query"),
    timespan: timespanSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const queryBodySchema = z
  .object({
    query: z.string().min(1).describe("The Analytics query"),
    timespan: z.string().min(1).optional().describe("ISO8601 time period applied on top of the query"),
    applications: z.array(z.string().min(1)).optional().describe("Application IDs for cross-application queries"),
  })
  .strict();

const queryPostInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationName: applicationNameSchema,
    body: queryBodySchema,
    apiVersion: apiVersionSchema,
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
      name: "events_get_odata_metadata",
      description: "Gets OData EDMX metadata describing the event data model.",
      method: "GET",
      path: `${APP_PATH}/events/$metadata`,
      operationId: "Events_GetOdataMetadata",
      inputSchema: appOnlySchema,
      handler: (input) =>
        run(appOnlySchema, input, async (parsed): Promise<string> =>
          client.getEventMetadata(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "events_get_by_type",
      description: "Executes an OData query for events of one event type.",
      method: "GET",
      path: `${APP_PATH}/events/{eventType}`,
      operationId: "Events_GetByType",
      inputSchema: eventTypeInputSchema,
      handler: (input) =>
        run(eventTypeInputSchema, input, async (parsed): Promise<EventsResults> => {
          const query: EventQueryParams = {
            timespan: parsed.timespan,
            filter: parsed.filter,
            search: parsed.search,
            orderby: parsed.orderby,
            select: parsed.select,
            skip: parsed.skip,
            top: parsed.top,
            format: parsed.format,
            count: parsed.count,
            apply: parsed.apply,
          };
          return client.getEventsByType(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
              eventType: parsed.eventType,
            },
            query,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "events_get",
      description: "Gets the data for a single event.",
      method: "GET",
      path: `${APP_PATH}/events/{eventType}/{eventId}`,
      operationId: "Events_Get",
      inputSchema: eventInputSchema,
      handler: (input) =>
        run(eventInputSchema, input, async (parsed): Promise<EventsResults> =>
          client.getEvent(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
              eventType: parsed.eventType,
              eventId: parsed.eventId,
            },
            { timespan: parsed.timespan },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "metrics_get_metadata",
      description: "Gets metadata describing the available metrics.",
      method: "GET",
      path: `${APP_PATH}/metrics/metadata`,
      operationId: "Metrics_GetMetadata",
      inputSchema: appOnlySchema,
      handler: (input) =>
        run(appOnlySchema, input, async (parsed): Promise<Record<string, unknown>> =>
          client.getMetricMetadata(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "metrics_get",
      description: "Gets metric values for a single metric.",
      method: "GET",
      path: `${APP_PATH}/metrics/{metricId}`,
      operationId: "Metrics_Get",
      inputSchema: metricInputSchema,
      handler: (input) =>
        run(metricInputSchema, input, async (parsed): Promise<MetricsResult> => {
          const query: MetricQueryParams = {
            timespan: parsed.timespan,
            interval: parsed.interval,
            aggregation: parsed.aggregation,
            segment: parsed.segment,
            top: parsed.top,
            orderby: parsed.orderby,
            filter: parsed.filter,
          };
          return client.getMetric(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
              metricId: parsed.metricId,
            },
            query,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "query_get",
      description: "Executes an Analytics query supplied as a query-string parameter.",
      method: "GET",
      path: `${APP_PATH}/query`,
      operationId: "Query_Get",
      inputSchema: queryGetInputSchema,
      handler: (input) =>
        run(queryGetInputSchema, input, async (parsed): Promise<QueryResults> =>
          client.query(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
              query: parsed.query,
              timespan: parsed.timespan,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "query_execute",
      description: "Executes an Analytics query supplied in the JSON request body.",
      method: "POST",
      path: `${APP_PATH}/query`,
      operationId: "Query_Execute",
      inputSchema: queryPostInputSchema,
      handler: (input) =>
        run(queryPostInputSchema, input, async (parsed): Promise<QueryResults> => {
          const body: QueryBody = {
            query: parsed.body.query,
            timespan: parsed.body.timespan,
            applications: parsed.body.applications,
          };
          return client.queryPost(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationName: parsed.applicationName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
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
