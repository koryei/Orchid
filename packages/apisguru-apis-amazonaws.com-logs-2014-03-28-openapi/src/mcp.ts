import { z } from "zod";
import {
  ApiError,
  LogsClient,
  OPERATION_IDS,
  type ClientOptions,
  type JsonObject,
  type LogsOperationId,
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

/** Semantic MCP server exposing every operation of the CloudWatch Logs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-logs-2014-03-28-openapi";
const SERVER_VERSION = "2014-03-28";
const TARGET_PREFIX = "Logs_20140328.";

const logGroupName = z.string().min(1).max(512).describe("The name of the log group");
const logGroupIdentifier = z
  .string()
  .min(1)
  .max(2048)
  .describe("The name or ARN of the log group");
const logStreamName = z.string().min(1).max(512).describe("The name of the log stream");
const filterName = z.string().min(1).max(512).describe("The name of the filter");
const destinationName = z.string().min(1).max(512).describe("The name of the destination");
const resourceArn = z.string().min(1).max(1011).describe("The ARN of the CloudWatch Logs resource");
const nextToken = z.string().min(1).describe("Pagination token returned by a previous call");
const limit = z.number().int().min(1).max(50).describe("Maximum number of items to return (1-50)");
const tags = z
  .record(z.string().max(256))
  .describe("Tag key/value pairs to associate with the resource");
const tagKeys = z.array(z.string().min(1).max(128)).describe("Tag keys to remove");
const filterPattern = z
  .string()
  .max(1024)
  .describe("CloudWatch Logs filter pattern expression");
const accountIds = z
  .array(z.string().regex(/^\d{12}$/))
  .max(20)
  .describe("12-digit AWS account IDs");

const inputLogEvent = z
  .object({
    timestamp: z.number().int().min(0).describe("Event time in milliseconds since the epoch"),
    message: z.string().min(1).describe("The raw event message (256 KB max)"),
  })
  .strict();

const metricTransformation = z
  .object({
    metricName: z.string().min(1).max(255).describe("The CloudWatch metric name"),
    metricNamespace: z.string().min(1).max(255).describe("The CloudWatch metric namespace"),
    metricValue: z.string().min(1).max(100).describe("The value published when the pattern matches"),
    defaultValue: z.number().optional().describe("Value emitted when the pattern does not match"),
    dimensions: z.record(z.string().max(255)).optional().describe("Metric dimensions"),
    unit: z.string().optional().describe("Standard unit of the metric"),
  })
  .strict();

const SCHEMAS = {
  AssociateKmsKey: z
    .object({
      kmsKeyId: z.string().min(1).max(256).describe("ARN of the KMS key to use"),
      logGroupName: logGroupName.optional(),
      resourceIdentifier: z.string().min(1).max(2048).optional().describe("Log group or query-result ARN"),
    })
    .strict(),
  CancelExportTask: z.object({ taskId: z.string().min(1).max(512).describe("The ID of the export task") }).strict(),
  CreateExportTask: z
    .object({
      logGroupName,
      from: z.number().int().min(0).describe("Start time in milliseconds since the epoch"),
      to: z.number().int().min(0).describe("End time in milliseconds since the epoch"),
      destination: z.string().min(1).max(512).describe("S3 bucket receiving the exported data"),
      taskName: z.string().min(1).max(512).optional().describe("The name of the export task"),
      logStreamNamePrefix: z.string().min(1).max(512).optional(),
      destinationPrefix: z.string().optional(),
    })
    .strict(),
  CreateLogGroup: z
    .object({
      logGroupName,
      kmsKeyId: z.string().max(256).optional(),
      tags: tags.optional(),
    })
    .strict(),
  CreateLogStream: z.object({ logGroupName, logStreamName }).strict(),
  DeleteAccountPolicy: z
    .object({
      policyName: z.string().min(1).describe("The name of the policy to delete"),
      policyType: z.enum(["DATA_PROTECTION_POLICY"]).describe("The type of policy"),
    })
    .strict(),
  DeleteDataProtectionPolicy: z.object({ logGroupIdentifier }).strict(),
  DeleteDestination: z.object({ destinationName }).strict(),
  DeleteLogGroup: z.object({ logGroupName }).strict(),
  DeleteLogStream: z.object({ logGroupName, logStreamName }).strict(),
  DeleteMetricFilter: z.object({ logGroupName, filterName }).strict(),
  DeleteQueryDefinition: z
    .object({ queryDefinitionId: z.string().min(0).max(256).describe("The ID of the query definition") })
    .strict(),
  DeleteResourcePolicy: z
    .object({ policyName: z.string().optional().describe("The name of the policy to revoke") })
    .strict(),
  DeleteRetentionPolicy: z.object({ logGroupName }).strict(),
  DeleteSubscriptionFilter: z.object({ logGroupName, filterName }).strict(),
  DescribeAccountPolicies: z
    .object({
      policyType: z.enum(["DATA_PROTECTION_POLICY"]),
      policyName: z.string().optional(),
      accountIdentifiers: accountIds.optional(),
    })
    .strict(),
  DescribeDestinations: z
    .object({
      DestinationNamePrefix: z.string().optional().describe("Prefix of destination names"),
      nextToken: nextToken.optional(),
      limit: limit.optional(),
    })
    .strict(),
  DescribeExportTasks: z
    .object({
      taskId: z.string().min(1).max(512).optional(),
      statusCode: z
        .enum(["CANCELLED", "COMPLETED", "FAILED", "PENDING", "PENDING_CANCEL", "RUNNING"])
        .optional(),
      nextToken: nextToken.optional(),
      limit: limit.optional(),
    })
    .strict(),
  DescribeLogGroups: z
    .object({
      accountIdentifiers: accountIds.optional(),
      logGroupNamePrefix: logGroupName.optional(),
      logGroupNamePattern: z.string().max(512).optional(),
      nextToken: nextToken.optional(),
      limit: limit.optional(),
      includeLinkedAccounts: z.boolean().optional(),
    })
    .strict(),
  DescribeLogStreams: z
    .object({
      logGroupName: logGroupName.optional(),
      logGroupIdentifier: logGroupIdentifier.optional(),
      logStreamNamePrefix: logStreamName.optional(),
      orderBy: z.enum(["LogStreamName", "LastEventTime"]).optional(),
      descending: z.boolean().optional(),
      nextToken: nextToken.optional(),
      limit: limit.optional(),
    })
    .strict(),
  DescribeMetricFilters: z
    .object({
      logGroupName: logGroupName.optional(),
      filterNamePrefix: filterName.optional(),
      nextToken: nextToken.optional(),
      limit: limit.optional(),
      metricName: z.string().max(255).optional(),
      metricNamespace: z.string().max(255).optional(),
    })
    .strict(),
  DescribeQueries: z
    .object({
      logGroupName: logGroupName.optional(),
      status: z
        .enum(["Scheduled", "Running", "Complete", "Failed", "Cancelled", "Timeout", "Unknown"])
        .optional(),
      maxResults: z.number().int().min(1).max(1000).optional(),
      nextToken: nextToken.optional(),
    })
    .strict(),
  DescribeQueryDefinitions: z
    .object({
      queryDefinitionNamePrefix: z.string().min(1).max(255).optional(),
      maxResults: z.number().int().min(1).max(1000).optional(),
      nextToken: nextToken.optional(),
    })
    .strict(),
  DescribeResourcePolicies: z
    .object({ nextToken: nextToken.optional(), limit: limit.optional() })
    .strict(),
  DescribeSubscriptionFilters: z
    .object({
      logGroupName,
      filterNamePrefix: filterName.optional(),
      nextToken: nextToken.optional(),
      limit: limit.optional(),
    })
    .strict(),
  DisassociateKmsKey: z
    .object({ logGroupName: logGroupName.optional(), resourceIdentifier: z.string().max(2048).optional() })
    .strict(),
  FilterLogEvents: z
    .object({
      logGroupName: logGroupName.optional(),
      logGroupIdentifier: logGroupIdentifier.optional(),
      logStreamNames: z.array(logStreamName).min(1).max(100).optional(),
      logStreamNamePrefix: logStreamName.optional(),
      startTime: z.number().int().min(0).optional(),
      endTime: z.number().int().min(0).optional(),
      filterPattern: filterPattern.optional(),
      nextToken: nextToken.optional(),
      limit: z.number().int().min(1).max(10000).optional(),
      interleaved: z.boolean().optional(),
      unmask: z.boolean().optional(),
    })
    .strict(),
  GetDataProtectionPolicy: z.object({ logGroupIdentifier }).strict(),
  GetLogEvents: z
    .object({
      logStreamName,
      logGroupName: logGroupName.optional(),
      logGroupIdentifier: logGroupIdentifier.optional(),
      startTime: z.number().int().min(0).optional(),
      endTime: z.number().int().min(0).optional(),
      nextToken: nextToken.optional(),
      limit: z.number().int().min(1).max(10000).optional(),
      startFromHead: z.boolean().optional(),
      unmask: z.boolean().optional(),
    })
    .strict(),
  GetLogGroupFields: z
    .object({
      logGroupName: logGroupName.optional(),
      time: z.number().int().min(0).optional(),
      logGroupIdentifier: logGroupIdentifier.optional(),
    })
    .strict(),
  GetLogRecord: z
    .object({
      logRecordPointer: z.string().min(1).describe("Pointer from a GetQueryResults response"),
      unmask: z.boolean().optional(),
    })
    .strict(),
  GetQueryResults: z
    .object({ queryId: z.string().min(0).max(256).describe("The ID of the query") })
    .strict(),
  ListTagsForResource: z.object({ resourceArn }).strict(),
  ListTagsLogGroup: z.object({ logGroupName }).strict(),
  PutAccountPolicy: z
    .object({
      policyName: z.string().min(1).describe("Unique name of the policy"),
      policyDocument: z.string().min(1).describe("The data protection policy document"),
      policyType: z.enum(["DATA_PROTECTION_POLICY"]),
      scope: z.enum(["ALL"]).optional(),
    })
    .strict(),
  PutDataProtectionPolicy: z
    .object({
      logGroupIdentifier,
      policyDocument: z.string().min(1).describe("The data protection policy document"),
    })
    .strict(),
  PutDestination: z
    .object({
      destinationName,
      targetArn: z.string().min(1).describe("ARN of the Kinesis stream receiving events"),
      roleArn: z.string().min(1).describe("ARN of the IAM role used for delivery"),
      tags: tags.optional(),
    })
    .strict(),
  PutDestinationPolicy: z
    .object({
      destinationName,
      accessPolicy: z.string().min(1).describe("IAM policy authorizing cross-account delivery"),
      forceUpdate: z.boolean().optional(),
    })
    .strict(),
  PutLogEvents: z
    .object({
      logGroupName,
      logStreamName,
      logEvents: z.array(inputLogEvent).min(1).max(10000).describe("The log events"),
      sequenceToken: z.string().min(1).optional(),
    })
    .strict(),
  PutMetricFilter: z
    .object({
      logGroupName,
      filterName,
      filterPattern,
      metricTransformations: z.array(metricTransformation).min(1).max(1),
    })
    .strict(),
  PutQueryDefinition: z
    .object({
      name: z.string().min(1).max(255).describe("A name for the query definition"),
      queryString: z.string().min(1).max(10000).describe("The query string"),
      queryDefinitionId: z.string().max(256).optional(),
      logGroupNames: z.array(logGroupName).optional(),
    })
    .strict(),
  PutResourcePolicy: z
    .object({
      policyName: z.string().optional(),
      policyDocument: z.string().min(1).max(5120).optional(),
    })
    .strict(),
  PutRetentionPolicy: z
    .object({
      logGroupName,
      retentionInDays: z.number().int().min(1).describe("Days to retain log events"),
    })
    .strict(),
  PutSubscriptionFilter: z
    .object({
      logGroupName,
      filterName,
      filterPattern,
      destinationArn: z.string().min(1).describe("ARN of the delivery destination"),
      roleArn: z.string().min(1).optional(),
      distribution: z.enum(["Random", "ByLogStream"]).optional(),
    })
    .strict(),
  StartQuery: z
    .object({
      startTime: z.number().int().min(0).describe("Query start, epoch seconds"),
      endTime: z.number().int().min(0).describe("Query end, epoch seconds"),
      queryString: z.string().min(0).max(10000).describe("The CloudWatch Logs Insights query"),
      logGroupName: logGroupName.optional(),
      logGroupNames: z.array(logGroupName).optional(),
      logGroupIdentifiers: z.array(logGroupIdentifier).optional(),
      limit: z.number().int().min(1).max(10000).optional(),
    })
    .strict(),
  StopQuery: z.object({ queryId: z.string().max(256).describe("The ID of the query to stop") }).strict(),
  TagLogGroup: z.object({ logGroupName, tags }).strict(),
  TagResource: z.object({ resourceArn, tags }).strict(),
  TestMetricFilter: z
    .object({
      filterPattern,
      logEventMessages: z.array(z.string().min(1)).min(1).max(50),
    })
    .strict(),
  UntagLogGroup: z.object({ logGroupName, tags: tagKeys.min(1) }).strict(),
  UntagResource: z.object({ resourceArn, tagKeys }).strict(),
} satisfies Record<LogsOperationId, z.ZodTypeAny>;

const DESCRIPTIONS = {
  AssociateKmsKey: "Associates a KMS key with a log group or with all stored query results in the account.",
  CancelExportTask: "Cancels an export task that is in the PENDING or RUNNING state.",
  CreateExportTask: "Exports log data from a log group to an Amazon S3 bucket.",
  CreateLogGroup: "Creates a log group with the specified name.",
  CreateLogStream: "Creates a log stream for the specified log group.",
  DeleteAccountPolicy: "Deletes a CloudWatch Logs account policy.",
  DeleteDataProtectionPolicy: "Deletes the data protection policy from the specified log group.",
  DeleteDestination: "Deletes the specified destination and disables its subscription filters.",
  DeleteLogGroup: "Deletes the specified log group and all of its archived log events.",
  DeleteLogStream: "Deletes the specified log stream and all of its archived log events.",
  DeleteMetricFilter: "Deletes the specified metric filter.",
  DeleteQueryDefinition: "Deletes a saved CloudWatch Logs Insights query definition.",
  DeleteResourcePolicy: "Deletes a resource policy from this account.",
  DeleteRetentionPolicy: "Deletes the retention policy of the specified log group.",
  DeleteSubscriptionFilter: "Deletes the specified subscription filter.",
  DescribeAccountPolicies: "Returns a list of all CloudWatch Logs account policies in the account.",
  DescribeDestinations: "Lists all destinations, ASCII-sorted by destination name.",
  DescribeExportTasks: "Lists export tasks, optionally filtered by task ID or status.",
  DescribeLogGroups: "Lists log groups, optionally filtered by name prefix or pattern.",
  DescribeLogStreams: "Lists the log streams of a log group, ordered by name or last event time.",
  DescribeMetricFilters: "Lists metric filters, optionally filtered by log group, metric or namespace.",
  DescribeQueries: "Returns CloudWatch Logs Insights queries that are scheduled, running or recent.",
  DescribeQueryDefinitions: "Returns a paginated list of saved query definitions.",
  DescribeResourcePolicies: "Lists the resource policies in this account.",
  DescribeSubscriptionFilters: "Lists the subscription filters for the specified log group.",
  DisassociateKmsKey: "Disassociates a KMS key from a log group or from query results in the account.",
  FilterLogEvents: "Lists log events from a log group, filtered by pattern, time range or stream.",
  GetDataProtectionPolicy: "Returns information about a log group data protection policy.",
  GetLogEvents: "Lists log events from the specified log stream.",
  GetLogGroupFields: "Returns the fields found in the log events of a log group with their percentages.",
  GetLogRecord: "Retrieves all fields and values of a single log event.",
  GetQueryResults: "Returns the results from the specified CloudWatch Logs Insights query.",
  ListTagsForResource: "Displays the tags associated with a CloudWatch Logs resource.",
  ListTagsLogGroup: "Lists the tags for the specified log group (deprecated in favour of ListTagsForResource).",
  PutAccountPolicy: "Creates an account-level data protection policy for all log groups in the account.",
  PutDataProtectionPolicy: "Creates a data protection policy for the specified log group.",
  PutDestination: "Creates or updates a cross-account destination backed by a Kinesis stream.",
  PutDestinationPolicy: "Creates or updates the access policy of an existing destination.",
  PutLogEvents: "Uploads a batch of log events to the specified log stream.",
  PutMetricFilter: "Creates or updates a metric filter for the specified log group.",
  PutQueryDefinition: "Creates or updates a saved CloudWatch Logs Insights query definition.",
  PutResourcePolicy: "Creates or updates a resource policy allowing services to put log events here.",
  PutRetentionPolicy: "Sets the number of days that log events are retained in a log group.",
  PutSubscriptionFilter: "Creates or updates a subscription filter delivering real-time log events.",
  StartQuery: "Schedules a CloudWatch Logs Insights query over one or more log groups.",
  StopQuery: "Stops a CloudWatch Logs Insights query that is in progress.",
  TagLogGroup: "Adds or updates tags for a log group (deprecated in favour of TagResource).",
  TagResource: "Assigns one or more tags to a CloudWatch Logs resource.",
  TestMetricFilter: "Tests a metric filter pattern against sample log event messages.",
  UntagLogGroup: "Removes tags from a log group (deprecated in favour of UntagResource).",
  UntagResource: "Removes one or more tags from the specified resource.",
} satisfies Record<LogsOperationId, string>;

/** Convert an operation ID to a snake_case MCP tool name. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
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
export function createMcpTools(client: LogsClient): readonly McpTool[] {
  return OPERATION_IDS.map((operationId): McpTool => {
    const inputSchema = SCHEMAS[operationId];
    return {
      name: toolName(operationId),
      description: DESCRIPTIONS[operationId],
      method: "POST",
      path: `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(
            new Error(`Invalid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`)
          );
        }
        try {
          const result: JsonObject = await client.invoke(operationId, parsed.data);
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LogsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LogsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LogsClient());

export type { ClientOptions };
