/**
 * Semantic MCP server for the Amazon CloudWatch RUM API (2018-05-10).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  RumClient,
  type AppMonitorConfiguration,
  type JsonObject,
  type MetricDestination,
  type MetricDefinitionRequest,
  type QueryFilter,
  type RumEvent,
  type TagMap,
  type Telemetry
} from "./client";

const appMonitorNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^(?!\.)[.\-_#A-Za-z0-9]+$/)
  .describe("Name of the app monitor, e.g. my-app-monitor.");

const appMonitorIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/)
  .describe("UUID of the app monitor, e.g. 0a1b2c3d-4e5f-6789-abcd-ef0123456789.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:[^:]*:[^:]*:[^:]*:[^:]*:.*$/)
  .describe("ARN of the RUM resource, e.g. arn:aws:rum:us-east-1:123456789012:appmonitor/my-monitor.");

const tokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in one operation (1-100).");

const destinationSchema = z
  .enum(["CloudWatch", "Evidently"])
  .describe("Metrics destination: CloudWatch or a CloudWatch Evidently experiment.");

const destinationArnSchema = z
  .string()
  .max(2048)
  .regex(/^arn:[^:]*:[^:]*:[^:]*:[^:]*:.*$/)
  .describe("ARN of the Evidently experiment; required when Destination is Evidently.");

const iamRoleArnSchema = z
  .string()
  .regex(/^arn:[^:]*:[^:]*:[^:]*:[^:]*:.*$/)
  .describe("ARN of the IAM role RUM assumes to write to the Evidently experiment.");

const metricDefinitionRequestSchema: z.ZodType<MetricDefinitionRequest> = z
  .object({
    Name: z.string().min(1).max(255).describe("Metric name, e.g. JsErrorCount or a custom name."),
    ValueKey: z.string().min(1).max(280).optional().describe("Event field the metric value is sourced from."),
    UnitLabel: z.string().min(1).max(256).optional().describe("CloudWatch metric unit."),
    Namespace: z
      .string()
      .min(1)
      .max(237)
      .optional()
      .describe("Namespace for custom metrics; must not start with AWS/."),
    EventPattern: z.string().max(4000).optional().describe("JSON event pattern that selects matching events."),
    DimensionKeys: z
      .record(z.string(), z.string())
      .optional()
      .describe("Map of event field path to CloudWatch dimension name."),
  })
  .describe("One extended or custom metric definition to send.");

const appMonitorConfigurationSchema: z.ZodType<AppMonitorConfiguration> = z
  .object({
    AllowCookies: z.boolean().optional().describe("Whether the web client sets session and user cookies."),
    EnableXRay: z.boolean().optional().describe("Whether X-Ray tracing is enabled for sampled sessions."),
    ExcludedPages: z.array(z.string()).max(50).optional().describe("URLs excluded from data collection."),
    FavoritePages: z.array(z.string()).max(50).optional().describe("Pages flagged as favourites in the console."),
    GuestRoleArn: z.string().optional().describe("ARN of the guest IAM role for the identity pool."),
    IdentityPoolId: z.string().min(1).max(55).optional().describe("Cognito identity pool ID used for authorization."),
    IncludedPages: z.array(z.string()).max(50).optional().describe("URLs included in data collection."),
    SessionSampleRate: z.number().min(0).max(1).optional().describe("Fraction of sessions sampled (0-1)."),
    Telemetries: z.array(z.enum(["errors", "performance", "http"])).optional().describe("Telemetry kinds to collect."),
  })
  .describe("Configuration of the RUM web client for an app monitor.");

const customEventsSchema = z
  .object({
    Status: z.enum(["ENABLED", "DISABLED"]).optional().describe("Whether custom events are accepted."),
  })
  .describe("Custom events configuration.");

const tagsSchema: z.ZodType<TagMap> = z
  .record(z.string(), z.string().max(256))
  .describe("Map of tag key to tag value.");

const timeRangeSchema = z
  .object({
    After: z.number().int().describe("Start of the time range, in epoch milliseconds."),
    Before: z.number().int().optional().describe("End of the time range; defaults to now."),
  })
  .describe("Time range of the raw events to retrieve.");

const queryFilterSchema: z.ZodType<QueryFilter> = z
  .object({
    Name: z.string().optional().describe("Filter key: Browser, Device, Country, Page, OS, EventType or Invert."),
    Values: z.array(z.string()).optional().describe("Values of the filter key to include."),
  })
  .describe("One key/values filter applied to raw app monitor events.");

const rumEventSchema: z.ZodType<RumEvent> = z
  .object({
    id: z.string().describe("Unique ID of the event."),
    timestamp: z.string().describe("Exact time the event occurred (ISO-8601)."),
    type: z.string().describe("Event type, e.g. com.amazon.rum.page_view_event."),
    details: z.string().describe("JSON string with event details."),
    metadata: z.string().optional().describe("JSON string describing the user identity."),
  })
  .describe("One telemetry event collected by the RUM web client.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RumClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RumClient) => Promise<unknown>;
}

let sharedClient: RumClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RumClient {
  if (sharedClient === null) {
    sharedClient = new RumClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: RumClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchCreateRumMetricDefinitions",
    description: "Sends extended metrics and custom metrics to a CloudWatch or Evidently destination.",
    method: "POST",
    path: "/rummetrics/{AppMonitorName}/metrics",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      Destination: destinationSchema,
      DestinationArn: destinationArnSchema.optional(),
      MetricDefinitions: z
        .array(metricDefinitionRequestSchema)
        .max(200)
        .describe("Up to 200 metric definitions to create."),
    }),
    handler: (input, client) => client.batchCreateRumMetricDefinitions(input),
  }),
  defineTool({
    name: "UpdateRumMetricDefinition",
    description: "Modifies one existing metric definition of an app monitor.",
    method: "PATCH",
    path: "/rummetrics/{AppMonitorName}/metrics",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      Destination: destinationSchema,
      DestinationArn: destinationArnSchema.optional(),
      MetricDefinition: metricDefinitionRequestSchema,
      MetricDefinitionId: z.string().min(1).max(255).describe("ID of the metric definition to update."),
    }),
    handler: (input, client) => client.updateRumMetricDefinition(input),
  }),
  defineTool({
    name: "BatchDeleteRumMetricDefinitions",
    description: "Removes the specified metric definitions from an extended metrics destination.",
    method: "DELETE",
    path: "/rummetrics/{AppMonitorName}/metrics#destination&metricDefinitionIds",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      destination: destinationSchema,
      destinationArn: destinationArnSchema.optional(),
      metricDefinitionIds: z
        .array(z.string().min(1).max(255))
        .min(1)
        .max(200)
        .describe("IDs of the metric definitions to stop sending."),
    }),
    handler: (input, client) => client.batchDeleteRumMetricDefinitions(input),
  }),
  defineTool({
    name: "BatchGetRumMetricDefinitions",
    description: "Lists the metrics and dimensions one app monitor sends to a single destination.",
    method: "GET",
    path: "/rummetrics/{AppMonitorName}/metrics#destination",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      destination: destinationSchema,
      destinationArn: destinationArnSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.batchGetRumMetricDefinitions(input),
  }),
  defineTool({
    name: "CreateAppMonitor",
    description: "Creates a CloudWatch RUM app monitor that collects telemetry from your application.",
    method: "POST",
    path: "/appmonitor",
    inputSchema: z.object({
      Name: appMonitorNameSchema,
      Domain: z.string().min(1).max(253).describe("Top-level internet domain your application controls."),
      AppMonitorConfiguration: appMonitorConfigurationSchema.optional(),
      CustomEvents: customEventsSchema.optional(),
      CwLogEnabled: z
        .boolean()
        .optional()
        .describe("Whether to copy telemetry data to CloudWatch Logs for longer retention."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createAppMonitor(input),
  }),
  defineTool({
    name: "DeleteAppMonitor",
    description: "Deletes an existing app monitor, immediately stopping data collection.",
    method: "DELETE",
    path: "/appmonitor/{Name}",
    inputSchema: z.object({ Name: appMonitorNameSchema }),
    handler: (input, client) => client.deleteAppMonitor(input),
  }),
  defineTool({
    name: "GetAppMonitor",
    description: "Retrieves the complete configuration information for one app monitor.",
    method: "GET",
    path: "/appmonitor/{Name}",
    inputSchema: z.object({ Name: appMonitorNameSchema }),
    handler: (input, client) => client.getAppMonitor(input),
  }),
  defineTool({
    name: "UpdateAppMonitor",
    description: "Updates the configuration of an existing app monitor, keeping omitted fields.",
    method: "PATCH",
    path: "/appmonitor/{Name}",
    inputSchema: z.object({
      Name: appMonitorNameSchema,
      AppMonitorConfiguration: appMonitorConfigurationSchema.optional(),
      CustomEvents: customEventsSchema.optional(),
      CwLogEnabled: z.boolean().optional().describe("Whether telemetry is copied to CloudWatch Logs."),
      Domain: z.string().min(1).max(253).optional().describe("Top-level internet domain of the application."),
    }),
    handler: (input, client) => client.updateAppMonitor(input),
  }),
  defineTool({
    name: "DeleteRumMetricsDestination",
    description: "Deletes an extended metrics destination so the app monitor stops sending metrics there.",
    method: "DELETE",
    path: "/rummetrics/{AppMonitorName}/metricsdestination#destination",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      destination: destinationSchema,
      destinationArn: destinationArnSchema.optional(),
    }),
    handler: (input, client) => client.deleteRumMetricsDestination(input),
  }),
  defineTool({
    name: "GetAppMonitorData",
    description: "Retrieves the raw performance events collected by one app monitor.",
    method: "POST",
    path: "/appmonitor/{Name}/data",
    inputSchema: z.object({
      Name: appMonitorNameSchema,
      TimeRange: timeRangeSchema,
      Filters: z.array(queryFilterSchema).optional().describe("Filters applied to the returned events."),
      MaxResults: z.number().int().min(0).max(100).optional().describe("Maximum number of events to return."),
      NextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.getAppMonitorData(input),
  }),
  defineTool({
    name: "ListAppMonitors",
    description: "Returns a list of the CloudWatch RUM app monitors in the account.",
    method: "POST",
    path: "/appmonitors",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listAppMonitors(input),
  }),
  defineTool({
    name: "ListRumMetricsDestinations",
    description: "Lists the extended metrics destinations configured for one app monitor.",
    method: "GET",
    path: "/rummetrics/{AppMonitorName}/metricsdestination",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listRumMetricsDestinations(input),
  }),
  defineTool({
    name: "PutRumMetricsDestination",
    description: "Creates or updates a destination that receives extended metrics from CloudWatch RUM.",
    method: "POST",
    path: "/rummetrics/{AppMonitorName}/metricsdestination",
    inputSchema: z.object({
      AppMonitorName: appMonitorNameSchema,
      Destination: destinationSchema,
      DestinationArn: destinationArnSchema.optional(),
      IamRoleArn: iamRoleArnSchema.optional(),
    }),
    handler: (input, client) => client.putRumMetricsDestination(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Displays the tags associated with a CloudWatch RUM resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to the specified CloudWatch RUM resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagsSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "PutRumEvents",
    description: "Sends a batch of telemetry events from one user session to CloudWatch RUM.",
    method: "POST",
    path: "/appmonitors/{Id}/",
    inputSchema: z.object({
      Id: appMonitorIdSchema,
      AppMonitorDetails: z
        .object({
          id: z.string().optional().describe("Unique ID of the app monitor."),
          name: z.string().optional().describe("Name of the app monitor."),
          version: z.string().optional().describe("Version of the app monitor."),
        })
        .describe("Information about the app monitor that collected this data."),
      BatchId: z
        .string()
        .regex(/^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/)
        .describe("Unique identifier for this batch of events."),
      RumEvents: z.array(rumEventSchema).describe("Telemetry events in this batch."),
      UserDetails: z
        .object({
          sessionId: z.string().optional().describe("Session ID the events came from."),
          userId: z.string().optional().describe("Anonymous user ID generated by RUM."),
        })
        .describe("Information about the user session that produced this batch."),
    }),
    handler: (input, client) => client.putRumEvents(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified CloudWatch RUM resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z.array(z.string()).min(1).max(50).describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RumClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Metrics destination, re-exported for tool consumers. */
export type RumMetricDestination = MetricDestination;
/** Telemetry kind, re-exported for tool consumers. */
export type RumTelemetry = Telemetry;
