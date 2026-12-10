import { z } from "zod";
import {
  ApiError,
  OPERATIONS_METADATA,
  XrayClient,
  type ClientOptions,
  type JsonObject,
  type XrayOperationId,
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

/** The subset of an MCP tool that a server advertises through `listTools`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the X-Ray API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-xray-2016-04-12-openapi";
const SERVER_VERSION = "2016-04-12";

const timestamp = z
  .string()
  .describe("An ISO-8601 timestamp, for example 2024-01-01T00:00:00Z");

const groupName = z.string().min(1).max(32).describe("The case-sensitive name of the group");
const groupArn = z.string().min(1).max(400).describe("The ARN of the group");
const resourceArn = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Number (ARN) of an X-Ray group, sampling rule or sink");
const policyName = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[\w+=,.@-]+$/, "must match [\\w+=,.@-]+")
  .describe("The name of the resource policy");
const policyRevisionId = z.string().describe("A specific policy revision identifier");
const nextToken = z.string().min(1).describe("Pagination token returned by a previous request");
const insightId = z
  .string()
  .regex(
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/,
    "must be an insight UUID"
  )
  .describe("The insight's unique identifier");
const traceId = z.string().min(1).max(35).describe("A trace ID such as 1-58406520-a006649127e371903a2de979");
const traceIds = z.array(traceId).min(1).describe("Trace IDs to operate on");
const tag = z
  .object({ Key: z.string().min(1).max(128), Value: z.string().min(0).max(256) })
  .describe("A tag key/value pair");
const tagList = z.array(tag).max(200).describe("Tag key/value pairs to attach to the resource");

const insightsConfiguration = z
  .object({
    InsightsEnabled: z.boolean().optional().describe("Enable or disable insights for the group"),
    NotificationsEnabled: z
      .boolean()
      .optional()
      .describe("Enable insights notifications (requires InsightsEnabled)"),
  })
  .describe("The structure containing configurations related to insights");

const samplingRule = z
  .object({
    RuleName: z.string().min(1).max(32).optional().describe("The name of the sampling rule"),
    RuleARN: z.string().optional().describe("The ARN of the sampling rule"),
    ResourceARN: z.string().max(500).describe("ARN of the resource on which the service runs"),
    Priority: z.number().int().min(1).max(9999).describe("The priority of the sampling rule"),
    FixedRate: z.number().min(0).max(1).describe("Percentage of matching requests to instrument"),
    ReservoirSize: z.number().int().min(0).describe("Requests per second to instrument"),
    ServiceName: z.string().max(64).describe("Matches the service name in segments"),
    ServiceType: z.string().max(64).describe("Matches the service origin in segments"),
    Host: z.string().max(64).describe("Matches the hostname from a request URL"),
    HTTPMethod: z.string().max(10).describe("Matches the HTTP method of a request"),
    URLPath: z.string().max(128).describe("Matches the path from a request URL"),
    Version: z.number().int().min(1).describe("The version of the sampling rule format"),
    Attributes: z
      .record(z.string().min(1).max(32), z.string().min(1).max(32))
      .optional()
      .describe("Matches attributes derived from the request"),
  })
  .describe("A sampling rule that services use to decide whether to instrument a request");

const samplingRuleUpdate = z
  .object({
    RuleName: z.string().min(1).max(32).optional(),
    RuleARN: z.string().optional(),
    ResourceARN: z.string().max(500).optional(),
    Priority: z.number().int().optional(),
    FixedRate: z.number().optional(),
    ReservoirSize: z.number().int().optional(),
    Host: z.string().max(64).optional(),
    ServiceName: z.string().max(64).optional(),
    ServiceType: z.string().max(64).optional(),
    HTTPMethod: z.string().max(10).optional(),
    URLPath: z.string().max(128).optional(),
    Attributes: z
      .record(z.string().min(1).max(32), z.string().min(1).max(32))
      .optional(),
  })
  .describe("A document specifying changes to a sampling rule's configuration");

const samplingStatisticsDocument = z
  .object({
    RuleName: z.string().min(1).max(32).describe("The name of the sampling rule"),
    ClientID: z.string().min(24).max(24).describe("A unique identifier for the service"),
    Timestamp: timestamp.describe("The current time"),
    RequestCount: z.number().int().min(0).describe("The number of requests that matched the rule"),
    SampledCount: z.number().int().min(0).describe("The number of requests recorded"),
    BorrowCount: z.number().int().min(0).optional().describe("Requests recorded with borrowed quota"),
  })
  .describe("Request sampling results for a single rule from a service");

const telemetryRecord = z
  .object({
    Timestamp: timestamp,
    SegmentsReceivedCount: z.number().int().optional(),
    SegmentsSentCount: z.number().int().optional(),
    SegmentsSpilloverCount: z.number().int().optional(),
    SegmentsRejectedCount: z.number().int().optional(),
    BackendConnectionErrors: z
      .object({
        TimeoutCount: z.number().int().optional(),
        ConnectionRefusedCount: z.number().int().optional(),
        HTTPCode4XXCount: z.number().int().optional(),
        HTTPCode5XXCount: z.number().int().optional(),
        UnknownHostCount: z.number().int().optional(),
        OtherCount: z.number().int().optional(),
      })
      .optional(),
  })
  .describe("Telemetry emitted by the X-Ray daemon");

const empty = z.object({}).strict();

const SCHEMAS = {
  BatchGetTraces: z
    .object({ TraceIds: traceIds, NextToken: nextToken.optional() })
    .strict(),
  CreateGroup: z
    .object({
      GroupName: groupName,
      FilterExpression: z.string().optional().describe("The filter expression defining the group"),
      InsightsConfiguration: insightsConfiguration.optional(),
      Tags: tagList.optional(),
    })
    .strict(),
  CreateSamplingRule: z
    .object({ SamplingRule: samplingRule, Tags: tagList.optional() })
    .strict(),
  DeleteGroup: z.object({ GroupName: groupName.optional(), GroupARN: groupArn.optional() }).strict(),
  DeleteResourcePolicy: z
    .object({ PolicyName: policyName, PolicyRevisionId: policyRevisionId.optional() })
    .strict(),
  DeleteSamplingRule: z
    .object({ RuleName: z.string().optional(), RuleARN: z.string().optional() })
    .strict(),
  GetEncryptionConfig: empty,
  GetGroup: z.object({ GroupName: groupName.optional(), GroupARN: groupArn.optional() }).strict(),
  GetGroups: z.object({ NextToken: nextToken.optional() }).strict(),
  GetInsight: z.object({ InsightId: insightId }).strict(),
  GetInsightEvents: z
    .object({
      InsightId: insightId,
      MaxResults: z.number().int().min(1).max(50).optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  GetInsightImpactGraph: z
    .object({
      InsightId: insightId,
      StartTime: timestamp,
      EndTime: timestamp,
      NextToken: nextToken.optional(),
    })
    .strict(),
  GetInsightSummaries: z
    .object({
      States: z.array(z.enum(["ACTIVE", "CLOSED"])).max(1).optional(),
      GroupARN: groupArn.optional(),
      GroupName: groupName.optional(),
      StartTime: timestamp,
      EndTime: timestamp,
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  GetSamplingRules: z.object({ NextToken: nextToken.optional() }).strict(),
  GetSamplingStatisticSummaries: z.object({ NextToken: nextToken.optional() }).strict(),
  GetSamplingTargets: z
    .object({ SamplingStatisticsDocuments: z.array(samplingStatisticsDocument).max(25) })
    .strict(),
  GetServiceGraph: z
    .object({
      StartTime: timestamp,
      EndTime: timestamp,
      GroupName: groupName.optional(),
      GroupARN: groupArn.optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  GetTimeSeriesServiceStatistics: z
    .object({
      StartTime: timestamp,
      EndTime: timestamp,
      GroupName: groupName.optional(),
      GroupARN: groupArn.optional(),
      EntitySelectorExpression: z.string().min(1).max(500).optional(),
      Period: z.number().int().optional(),
      ForecastStatistics: z.boolean().optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  GetTraceGraph: z.object({ TraceIds: traceIds, NextToken: nextToken.optional() }).strict(),
  GetTraceSummaries: z
    .object({
      StartTime: timestamp,
      EndTime: timestamp,
      TimeRangeType: z.enum(["TraceId", "Event"]).optional(),
      Sampling: z.boolean().optional(),
      SamplingStrategy: z
        .object({
          Name: z.enum(["PartialScan", "FixedRate"]).optional(),
          Value: z.number().optional(),
        })
        .optional(),
      FilterExpression: z.string().optional(),
      NextToken: nextToken.optional(),
    })
    .strict(),
  ListResourcePolicies: z.object({ NextToken: nextToken.optional() }).strict(),
  ListTagsForResource: z.object({ ResourceARN: resourceArn, NextToken: nextToken.optional() }).strict(),
  PutEncryptionConfig: z
    .object({
      KeyId: z.string().min(1).max(3000).optional().describe("A KMS key id, alias or ARN"),
      Type: z.enum(["NONE", "KMS"]).describe("The type of encryption"),
    })
    .strict(),
  PutResourcePolicy: z
    .object({
      PolicyName: policyName,
      PolicyDocument: z.string().describe("The resource policy document, up to 5kb"),
      PolicyRevisionId: policyRevisionId.optional(),
      BypassPolicyLockoutCheck: z.boolean().optional(),
    })
    .strict(),
  PutTelemetryRecords: z
    .object({
      TelemetryRecords: z.array(telemetryRecord).min(1),
      EC2InstanceId: z.string().max(20).optional(),
      Hostname: z.string().max(255).optional(),
      ResourceARN: z.string().max(500).optional(),
    })
    .strict(),
  PutTraceSegments: z
    .object({ TraceSegmentDocuments: z.array(z.string()).min(1) })
    .strict(),
  TagResource: z.object({ ResourceARN: resourceArn, Tags: tagList }).strict(),
  UntagResource: z
    .object({ ResourceARN: resourceArn, TagKeys: z.array(z.string().min(1).max(128)).max(200) })
    .strict(),
  UpdateGroup: z
    .object({
      GroupName: groupName.optional(),
      GroupARN: groupArn.optional(),
      FilterExpression: z.string().optional(),
      InsightsConfiguration: insightsConfiguration.optional(),
    })
    .strict(),
  UpdateSamplingRule: z.object({ SamplingRuleUpdate: samplingRuleUpdate }).strict(),
} satisfies Record<XrayOperationId, z.ZodTypeAny>;

const DESCRIPTIONS = {
  BatchGetTraces:
    "Retrieves a list of traces specified by ID, returning the segments that comprise each trace.",
  CreateGroup: "Creates a group resource with a name and a filter expression.",
  CreateSamplingRule: "Creates a rule to control sampling behavior for instrumented applications.",
  DeleteGroup: "Deletes a group resource.",
  DeleteResourcePolicy: "Deletes a resource policy from the target Amazon Web Services account.",
  DeleteSamplingRule: "Deletes a sampling rule.",
  GetEncryptionConfig: "Retrieves the current encryption configuration for X-Ray data.",
  GetGroup: "Retrieves group resource details.",
  GetGroups: "Retrieves all active group details.",
  GetInsight:
    "Retrieves the summary information of an insight, including impact and anomalous services.",
  GetInsightEvents:
    "Retrieves the intermediate states recorded for an insight over its lifetime.",
  GetInsightImpactGraph:
    "Retrieves a service graph structure filtered by the specified insight.",
  GetInsightSummaries:
    "Retrieves the summaries of all insights in the specified group matching the filters.",
  GetSamplingRules: "Retrieves all sampling rules.",
  GetSamplingStatisticSummaries:
    "Retrieves information about recent sampling results for all sampling rules.",
  GetSamplingTargets: "Requests a sampling quota for rules that the service is using.",
  GetServiceGraph:
    "Retrieves a document describing services that process requests and their downstream services.",
  GetTimeSeriesServiceStatistics:
    "Gets an aggregation of service statistics defined by a specific time range.",
  GetTraceGraph: "Retrieves a service graph for one or more specific trace IDs.",
  GetTraceSummaries:
    "Retrieves IDs and annotations for traces available for a time frame using an optional filter.",
  ListResourcePolicies: "Returns the list of resource policies in the target account.",
  ListTagsForResource: "Returns a list of tags applied to a group or sampling rule.",
  PutEncryptionConfig: "Updates the encryption configuration for X-Ray data.",
  PutResourcePolicy:
    "Sets the resource policy granting services and accounts permission to access X-Ray.",
  PutTelemetryRecords: "Used by the X-Ray daemon to upload telemetry.",
  PutTraceSegments: "Uploads segment documents to Amazon Web Services X-Ray.",
  TagResource: "Applies tags to an existing group or sampling rule.",
  UntagResource: "Removes tags from a group or sampling rule.",
  UpdateGroup: "Updates a group resource.",
  UpdateSamplingRule: "Modifies a sampling rule's configuration.",
} satisfies Record<XrayOperationId, string>;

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
export function createMcpTools(client: XrayClient): readonly McpTool[] {
  return OPERATIONS_METADATA.map((operation): McpTool => {
    const operationId = operation.operationId;
    const inputSchema = SCHEMAS[operationId];
    return {
      name: toolName(operationId),
      description: DESCRIPTIONS[operationId],
      method: operation.method,
      path: operation.path,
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
export function createMcpServer(client: XrayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new XrayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new XrayClient());

export type { ClientOptions };
