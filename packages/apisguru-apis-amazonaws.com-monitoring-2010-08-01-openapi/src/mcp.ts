import { z } from "zod";
import {
  ApiError,
  CloudWatchClient,
  OPERATION_IDS,
  actionPath,
  type CloudWatchOperationId,
  type HttpMethod,
  type JsonObject,
  type OperationInput,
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

/** A semantic MCP tool bound to one `(METHOD, path)` OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the CloudWatch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-monitoring-2010-08-01-openapi";
const SERVER_VERSION = "2010-08-01";

const unit = z.enum([
  "Seconds",
  "Microseconds",
  "Milliseconds",
  "Bytes",
  "Kilobytes",
  "Megabytes",
  "Gigabytes",
  "Terabytes",
  "Bits",
  "Kilobits",
  "Megabits",
  "Gigabits",
  "Terabits",
  "Percent",
  "Count",
  "Bytes/Second",
  "Kilobytes/Second",
  "Megabytes/Second",
  "Gigabytes/Second",
  "Terabytes/Second",
  "Bits/Second",
  "Kilobits/Second",
  "Megabits/Second",
  "Gigabits/Second",
  "Terabits/Second",
  "Count/Second",
  "None",
]);

const statistic = z.enum(["SampleCount", "Average", "Sum", "Minimum", "Maximum"]);
const alarmType = z.enum(["CompositeAlarm", "MetricAlarm"]);
const stateValue = z.enum(["OK", "ALARM", "INSUFFICIENT_DATA"]);
const timestamp = z
  .string()
  .min(1)
  .describe("ISO 8601 timestamp, for example 2016-10-03T23:00:00Z");
const alarmName = z.string().min(1).max(255).describe("The alarm name");
const namespace = z.string().min(1).max(255).describe("The metric namespace");
const metricName = z.string().min(1).max(255).describe("The metric name");
const resourceArn = z.string().min(1).max(1024).describe("The ARN of the CloudWatch resource");
const nextToken = z.string().min(1).describe("Pagination token from a previous call");

const dimension = z
  .object({
    Name: z.string().min(1).max(255).describe("The dimension name"),
    Value: z.string().min(1).max(255).describe("The dimension value"),
  })
  .strict();

const dimensions = z.array(dimension).max(30).describe("The metric dimensions");

const tag = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag key"),
    Value: z.string().max(256).describe("The tag value"),
  })
  .strict();

const metricStat = z
  .object({
    Metric: z
      .object({
        Namespace: namespace,
        MetricName: metricName,
        Dimensions: dimensions.optional(),
      })
      .strict(),
    Period: z.number().int().min(1).describe("The granularity in seconds"),
    Stat: z.string().min(1).max(50).describe("The statistic, for example Average or p99"),
    Unit: unit.optional(),
  })
  .strict();

const metricDataQuery = z
  .object({
    Id: z.string().min(1).max(255).describe("Short name tying this query to its result"),
    MetricStat: metricStat.optional(),
    Expression: z.string().optional().describe("Math expression or Metrics Insights query"),
    Label: z.string().optional(),
    ReturnData: z.boolean().optional(),
    Period: z.number().int().min(1).optional(),
    AccountId: z.string().optional(),
  })
  .strict();

const metricDatum = z
  .object({
    MetricName: metricName,
    Dimensions: dimensions.optional(),
    Timestamp: timestamp.optional(),
    Value: z.number().optional(),
    StatisticValues: z
      .object({
        SampleCount: z.number(),
        Sum: z.number(),
        Minimum: z.number(),
        Maximum: z.number(),
      })
      .strict()
      .optional(),
    Values: z.array(z.number()).optional(),
    Counts: z.array(z.number()).optional(),
    Unit: unit.optional(),
    StorageResolution: z.number().int().min(1).max(60).optional(),
  })
  .strict();

const singleMetricAnomalyDetector = z
  .object({
    Namespace: namespace.optional(),
    MetricName: metricName.optional(),
    Dimensions: dimensions.optional(),
    Stat: z.string().min(1).max(50).optional(),
  })
  .strict();

const metricMathAnomalyDetector = z.object({ MetricDataQueries: z.array(metricDataQuery) }).strict();

const metricStreamFilter = z.object({ Namespace: namespace }).strict();

const alarmActionList = z.array(z.string().min(1)).max(5);
const alarmNames = z.array(alarmName).min(1).max(100);
const ruleNames = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("Contributor Insights rule names");

const SCHEMAS: Record<CloudWatchOperationId, z.ZodTypeAny> = {
  DeleteAlarms: z.object({ AlarmNames: alarmNames }).strict(),
  DeleteAnomalyDetector: z
    .object({
      Namespace: namespace.optional(),
      MetricName: metricName.optional(),
      Dimensions: dimensions.optional(),
      Stat: z.string().min(1).max(50).optional(),
      SingleMetricAnomalyDetector: singleMetricAnomalyDetector.optional(),
      MetricMathAnomalyDetector: metricMathAnomalyDetector.optional(),
    })
    .strict(),
  DeleteDashboards: z.object({ DashboardNames: z.array(z.string().min(1)).min(1) }).strict(),
  DeleteInsightRules: z.object({ RuleNames: ruleNames }).strict(),
  DeleteMetricStream: z.object({ Name: z.string().min(1).max(255) }).strict(),
  DescribeAlarmHistory: z
    .object({
      AlarmName: alarmName.optional(),
      AlarmTypes: z.array(alarmType).optional(),
      HistoryItemType: z.enum(["ConfigurationUpdate", "StateUpdate", "Action"]).optional(),
      StartDate: timestamp.optional(),
      EndDate: timestamp.optional(),
      MaxRecords: z.number().int().min(1).max(100).optional(),
      NextToken: nextToken.optional(),
      ScanBy: z.enum(["TimestampDescending", "TimestampAscending"]).optional(),
    })
    .strict(),
  DescribeAlarms: z
    .object({
      AlarmNames: z.array(alarmName).max(100).optional(),
      AlarmNamePrefix: z.string().min(1).max(255).optional(),
      AlarmTypes: z.array(alarmType).optional(),
      ChildrenOfAlarmName: alarmName.optional(),
      ParentsOfAlarmName: alarmName.optional(),
      StateValue: stateValue.optional(),
      ActionPrefix: z.string().min(1).max(1024).optional(),
      MaxRecords: z.number().int().min(1).max(100).optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  DescribeAlarmsForMetric: z
    .object({
      MetricName: metricName,
      Namespace: namespace,
      Statistic: statistic.optional(),
      ExtendedStatistic: z.string().min(1).optional(),
      Dimensions: dimensions.optional(),
      Period: z.number().int().min(1).optional(),
      Unit: unit.optional(),
    })
    .strict(),
  DescribeAnomalyDetectors: z
    .object({
      NextToken: nextToken.optional(),
      MaxResults: z.number().int().min(1).optional(),
      Namespace: namespace.optional(),
      MetricName: metricName.optional(),
      Dimensions: dimensions.optional(),
      AnomalyDetectorTypes: z.array(z.enum(["SINGLE_METRIC", "METRIC_MATH"])).max(2).optional(),
    })
    .strict(),
  DescribeInsightRules: z
    .object({
      NextToken: nextToken.optional(),
      MaxResults: z.number().int().min(1).max(500).optional(),
    })
    .strict(),
  DisableAlarmActions: z.object({ AlarmNames: alarmNames }).strict(),
  DisableInsightRules: z.object({ RuleNames: ruleNames }).strict(),
  EnableAlarmActions: z.object({ AlarmNames: alarmNames }).strict(),
  EnableInsightRules: z.object({ RuleNames: ruleNames }).strict(),
  GetDashboard: z.object({ DashboardName: z.string().min(1) }).strict(),
  GetInsightRuleReport: z
    .object({
      RuleName: z.string().min(1).max(128),
      StartTime: timestamp,
      EndTime: timestamp,
      Period: z.number().int().min(1),
      MaxContributorCount: z.number().int().min(1).max(100).optional(),
      Metrics: z.array(z.string().min(1).max(32)).optional(),
      OrderBy: z.string().min(1).max(32).optional(),
    })
    .strict(),
  GetMetricData: z
    .object({
      MetricDataQueries: z.array(metricDataQuery).min(1),
      StartTime: timestamp,
      EndTime: timestamp,
      NextToken: nextToken.optional(),
      ScanBy: z.enum(["TimestampDescending", "TimestampAscending"]).optional(),
      MaxDatapoints: z.number().int().min(1).optional(),
      LabelOptions: z.object({ Timezone: z.string().optional() }).strict().optional(),
    })
    .strict(),
  GetMetricStatistics: z
    .object({
      Namespace: namespace,
      MetricName: metricName,
      Dimensions: dimensions.optional(),
      StartTime: timestamp,
      EndTime: timestamp,
      Period: z.number().int().min(1),
      Statistics: z.array(statistic).min(1).max(5).optional(),
      ExtendedStatistics: z.array(z.string().min(1)).min(1).max(10).optional(),
      Unit: unit.optional(),
    })
    .strict(),
  GetMetricStream: z.object({ Name: z.string().min(1).max(255) }).strict(),
  GetMetricWidgetImage: z
    .object({
      MetricWidget: z.string().min(1).describe("JSON definition of the widget graph"),
      OutputFormat: z.string().min(1).optional(),
    })
    .strict(),
  ListDashboards: z
    .object({
      DashboardNamePrefix: z.string().max(255).optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  ListManagedInsightRules: z
    .object({
      ResourceARN: resourceArn,
      NextToken: nextToken.optional(),
      MaxResults: z.number().int().min(1).max(500).optional(),
    })
    .strict(),
  ListMetricStreams: z
    .object({
      NextToken: nextToken.optional(),
      MaxResults: z.number().int().min(1).max(500).optional(),
    })
    .strict(),
  ListMetrics: z
    .object({
      Namespace: namespace.optional(),
      MetricName: metricName.optional(),
      Dimensions: z.array(dimension).max(10).optional(),
      NextToken: nextToken.optional(),
      RecentlyActive: z.enum(["PT3H"]).optional(),
      IncludeLinkedAccounts: z.boolean().optional(),
      OwningAccount: z.string().min(1).max(255).optional(),
    })
    .strict(),
  ListTagsForResource: z.object({ ResourceARN: resourceArn }).strict(),
  PutAnomalyDetector: z
    .object({
      Namespace: namespace.optional(),
      MetricName: metricName.optional(),
      Dimensions: dimensions.optional(),
      Stat: z.string().min(1).max(50).optional(),
      Configuration: z
        .object({
          ExcludedTimeRanges: z
            .array(z.object({ StartTime: timestamp, EndTime: timestamp }).strict())
            .max(10)
            .optional(),
          MetricTimezone: z.string().min(1).optional(),
        })
        .strict()
        .optional(),
      SingleMetricAnomalyDetector: singleMetricAnomalyDetector.optional(),
      MetricMathAnomalyDetector: metricMathAnomalyDetector.optional(),
    })
    .strict(),
  PutCompositeAlarm: z
    .object({
      ActionsEnabled: z.boolean().optional(),
      AlarmActions: alarmActionList.optional(),
      AlarmDescription: z.string().max(1024).optional(),
      AlarmName: alarmName,
      AlarmRule: z.string().min(1).max(10240).describe("The composite alarm rule expression"),
      InsufficientDataActions: alarmActionList.optional(),
      OKActions: alarmActionList.optional(),
      Tags: z.array(tag).optional(),
      ActionsSuppressor: z.string().min(1).max(1600).optional(),
      ActionsSuppressorWaitPeriod: z.number().int().min(0).optional(),
      ActionsSuppressorExtensionPeriod: z.number().int().min(0).optional(),
    })
    .strict(),
  PutDashboard: z
    .object({
      DashboardName: z.string().min(1),
      DashboardBody: z.string().min(1).describe("JSON dashboard definition"),
    })
    .strict(),
  PutInsightRule: z
    .object({
      RuleName: z.string().min(1).max(128),
      RuleState: z.string().min(1).max(32).optional(),
      RuleDefinition: z.string().min(1).max(8192),
      Tags: z.array(tag).optional(),
    })
    .strict(),
  PutManagedInsightRules: z
    .object({
      ManagedRules: z
        .array(
          z
            .object({
              TemplateName: z.string().min(1).describe("The managed rule template name"),
              ResourceARN: resourceArn,
              Tags: z.array(tag).optional(),
            })
            .strict()
        )
        .min(1),
    })
    .strict(),
  PutMetricAlarm: z
    .object({
      AlarmName: alarmName,
      AlarmDescription: z.string().max(1024).optional(),
      ActionsEnabled: z.boolean().optional(),
      OKActions: alarmActionList.optional(),
      AlarmActions: alarmActionList.optional(),
      InsufficientDataActions: alarmActionList.optional(),
      MetricName: metricName.optional(),
      Namespace: namespace.optional(),
      Statistic: statistic.optional(),
      ExtendedStatistic: z.string().min(1).optional(),
      Dimensions: dimensions.optional(),
      Period: z.number().int().min(1).optional(),
      Unit: unit.optional(),
      EvaluationPeriods: z.number().int().min(1),
      DatapointsToAlarm: z.number().int().min(1).optional(),
      Threshold: z.number().optional(),
      ComparisonOperator: z.enum([
        "GreaterThanOrEqualToThreshold",
        "GreaterThanThreshold",
        "LessThanThreshold",
        "LessThanOrEqualToThreshold",
        "LessThanLowerOrGreaterThanUpperThreshold",
        "LessThanLowerThreshold",
        "GreaterThanUpperThreshold",
      ]),
      TreatMissingData: z.string().min(1).max(255).optional(),
      EvaluateLowSampleCountPercentile: z.string().min(1).max(255).optional(),
      Metrics: z.array(metricDataQuery).optional(),
      Tags: z.array(tag).optional(),
      ThresholdMetricId: z.string().min(1).max(255).optional(),
    })
    .strict(),
  PutMetricData: z.object({ Namespace: namespace, MetricData: z.array(metricDatum).min(1) }).strict(),
  PutMetricStream: z
    .object({
      Name: z.string().min(1).max(255),
      IncludeFilters: z.array(metricStreamFilter).optional(),
      ExcludeFilters: z.array(metricStreamFilter).optional(),
      FirehoseArn: z.string().min(1).max(1024),
      RoleArn: z.string().min(1).max(1024),
      OutputFormat: z.enum(["json", "opentelemetry0.7"]),
      Tags: z.array(tag).optional(),
      IncludeLinkedAccountsMetrics: z.boolean().optional(),
    })
    .strict(),
  SetAlarmState: z
    .object({
      AlarmName: alarmName,
      StateValue: stateValue,
      StateReason: z.string().max(1023),
      StateReasonData: z.string().max(4000).optional(),
    })
    .strict(),
  StartMetricStreams: z.object({ Names: z.array(z.string().min(1)).min(1) }).strict(),
  StopMetricStreams: z.object({ Names: z.array(z.string().min(1)).min(1) }).strict(),
  TagResource: z.object({ ResourceARN: resourceArn, Tags: z.array(tag).min(1) }).strict(),
  UntagResource: z
    .object({ ResourceARN: resourceArn, TagKeys: z.array(z.string().min(1)).min(1) })
    .strict(),
};

const DESCRIPTIONS: Record<CloudWatchOperationId, string> = {
  DeleteAlarms: "Deletes the specified alarms, up to 100 per operation.",
  DeleteAnomalyDetector: "Deletes an anomaly detection model from the account.",
  DeleteDashboards: "Deletes the specified dashboards, up to 100 per operation.",
  DeleteInsightRules: "Permanently deletes the specified Contributor Insights rules.",
  DeleteMetricStream: "Permanently deletes a metric stream.",
  DescribeAlarmHistory:
    "Retrieves the history of an alarm, optionally filtered by date range or item type.",
  DescribeAlarms: "Retrieves alarms filtered by name prefix, state, or action prefix.",
  DescribeAlarmsForMetric: "Retrieves the standard alarms attached to a metric.",
  DescribeAnomalyDetectors: "Lists the anomaly detection models in the account.",
  DescribeInsightRules: "Lists all Contributor Insights rules in the account.",
  DisableAlarmActions: "Disables the actions of the specified alarms.",
  DisableInsightRules: "Disables the specified Contributor Insights rules.",
  EnableAlarmActions: "Enables the actions of the specified alarms.",
  EnableInsightRules: "Enables the specified Contributor Insights rules.",
  GetDashboard: "Displays the details of a dashboard.",
  GetInsightRuleReport: "Returns the time series data collected by a Contributor Insights rule.",
  GetMetricData: "Retrieves metric values, Metrics Insights queries, and metric math results.",
  GetMetricStatistics: "Gets statistics for the specified metric over a time range.",
  GetMetricStream: "Returns information about a metric stream.",
  GetMetricWidgetImage: "Retrieves a snapshot graph of CloudWatch metrics as a bitmap image.",
  ListDashboards: "Lists the dashboards in the account, optionally filtered by name prefix.",
  ListManagedInsightRules: "Lists the managed Contributor Insights rules for a resource.",
  ListMetricStreams: "Lists the metric streams in the account.",
  ListMetrics: "Lists metrics filtered by namespace, name, dimensions, or activity.",
  ListTagsForResource: "Displays the tags associated with a CloudWatch resource.",
  PutAnomalyDetector: "Creates an anomaly detection model for a CloudWatch metric.",
  PutCompositeAlarm: "Creates or updates a composite alarm driven by a rule expression.",
  PutDashboard: "Creates a dashboard or replaces the contents of an existing one.",
  PutInsightRule: "Creates a Contributor Insights rule.",
  PutManagedInsightRules: "Creates a managed Contributor Insights rule for a resource.",
  PutMetricAlarm: "Creates or updates an alarm on a metric, math expression or anomaly model.",
  PutMetricData: "Publishes metric data points to CloudWatch.",
  PutMetricStream: "Creates or updates a metric stream.",
  SetAlarmState: "Temporarily sets the state of an alarm for testing purposes.",
  StartMetricStreams: "Starts the streaming of metrics for one or more metric streams.",
  StopMetricStreams: "Stops the streaming of metrics for one or more metric streams.",
  TagResource: "Assigns one or more tags to a CloudWatch resource.",
  UntagResource: "Removes one or more tags from a CloudWatch resource.",
};

const METHODS: readonly HttpMethod[] = ["GET", "POST"];

/** Execute one Query-protocol operation without narrowing the generic input map. */
export type RawOperationRequest = (
  operationId: CloudWatchOperationId,
  input: OperationInput,
  options: { readonly method: HttpMethod }
) => Promise<JsonObject>;

/** Bind the SDK request method to a non-generic signature for tool handlers. */
function rawRequest(client: CloudWatchClient): RawOperationRequest {
  return client.request.bind(client) as unknown as RawOperationRequest;
}

/** Convert an operation ID to a snake_case segment. */
function snakeCase(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Build the unique MCP tool name for a `(METHOD, operation)` pair. */
export function toolName(method: HttpMethod, operationId: string): string {
  return `${method.toLowerCase()}_${snakeCase(operationId)}`;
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudWatchClient): readonly McpTool[] {
  const request = rawRequest(client);
  const tools: McpTool[] = [];
  for (const operationId of OPERATION_IDS) {
    const inputSchema = SCHEMAS[operationId];
    const path = actionPath(operationId);
    for (const method of METHODS) {
      tools.push({
        name: toolName(method, operationId),
        description: `${method} ${path.split("#")[0] ?? "/"} - ${DESCRIPTIONS[operationId]}`,
        method,
        path,
        operationId: `${method}_${operationId}`,
        inputSchema,
        handler: async (input: unknown): Promise<McpToolResult> => {
          const parsed = inputSchema.safeParse(input ?? {});
          if (!parsed.success) {
            return errorResult(
              new Error(
                `Invalid input: ${parsed.error.issues
                  .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                  .join("; ")}`
              )
            );
          }
          try {
            const result = await request(operationId, parsed.data as OperationInput, { method });
            return textResult(result);
          } catch (error) {
            return errorResult(error);
          }
        },
      });
    }
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudWatchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudWatchClient());

/** Input schemas keyed by CloudWatch operation ID. */
export const MCP_INPUT_SCHEMAS: Readonly<Record<CloudWatchOperationId, z.ZodTypeAny>> = SCHEMAS;

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudWatchClient());
