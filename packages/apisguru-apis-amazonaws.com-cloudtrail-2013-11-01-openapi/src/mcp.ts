import { z } from "zod";
import {
  ApiError,
  CloudTrailClient,
  OPERATION_IDS,
  type CloudTrailOperationId,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the CloudTrail API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-cloudtrail-2013-11-01-openapi";
const SERVER_VERSION = "2013-11-01";
const TARGET_PREFIX = "com.amazonaws.cloudtrail.v20131101.CloudTrail_20131101.";

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag key"),
    Value: z.string().max(256).describe("The tag value"),
  })
  .strict();

const advancedFieldSelectorSchema = z
  .object({
    Field: z.string().min(1).max(1000).describe("The event record field to filter on"),
    Equals: z.array(z.string()).min(1).optional().describe("Exact-match values"),
    StartsWith: z.array(z.string()).min(1).optional().describe("Prefix-match values"),
    EndsWith: z.array(z.string()).min(1).optional().describe("Suffix-match values"),
    NotEquals: z.array(z.string()).min(1).optional().describe("Excluded exact values"),
    NotStartsWith: z.array(z.string()).min(1).optional().describe("Excluded prefixes"),
    NotEndsWith: z.array(z.string()).min(1).optional().describe("Excluded suffixes"),
  })
  .strict();

const advancedEventSelectorSchema = z
  .object({
    Name: z.string().max(1000).optional().describe("A descriptive name for the selector"),
    FieldSelectors: z
      .array(advancedFieldSelectorSchema)
      .min(1)
      .describe("The selector statements of this advanced event selector"),
  })
  .strict();

const eventSelectorSchema = z
  .object({
    ReadWriteType: z.enum(["read-only", "write-only", "all"]).optional(),
    IncludeManagementEvents: z.boolean().optional(),
    DataResources: z
      .array(
        z
          .object({
            Type: z.string().min(1),
            Values: z.array(z.string()).optional(),
          })
          .strict()
      )
      .optional(),
    ExcludeManagementEventSources: z.array(z.string()).optional(),
  })
  .strict();

const insightSelectorSchema = z
  .object({
    InsightType: z
      .enum(["ApiCallRateInsight", "ApiErrorRateInsight"])
      .optional()
      .describe("The Insights event type to log"),
  })
  .strict();

const paginationSchema = {
  MaxResults: z.number().int().min(1).optional().describe("Maximum entries per page"),
  NextToken: z.string().min(1).optional().describe("Pagination token from a previous call"),
};

const trailSelector = {
  Name: z.string().min(3).max(128).describe("The trail name or trail ARN"),
};

const eventDataStoreSelector = {
  EventDataStore: z
    .string()
    .min(3)
    .max(256)
    .describe("The event data store ARN or the ID suffix of the ARN"),
};

const channelSelector = {
  Channel: z.string().min(3).max(256).describe("The channel ARN or UUID"),
};

const resourceArnSelector = {
  ResourceArn: z.string().min(3).describe("The ARN of the CloudTrail channel"),
};

const SCHEMAS = {
  AddTags: z
    .object({
      ResourceId: z.string().min(1).describe("ARN of the trail, event data store or channel"),
      TagsList: z.array(tagSchema).min(1).max(50).describe("Tags to add"),
    })
    .strict(),
  CancelQuery: z
    .object({
      QueryId: z.string().min(1).describe("The ID of the query to cancel"),
      EventDataStore: z.string().min(3).optional().describe("Deprecated event data store ARN"),
    })
    .strict(),
  CreateChannel: z
    .object({
      Name: z.string().min(3).max(128).describe("The channel name"),
      Source: z.string().min(1).max(256).describe("The partner or external event source"),
      Destinations: z
        .array(z.string().min(3))
        .min(1)
        .max(200)
        .describe("Event data store ARNs receiving the channel events"),
      TagsList: z.array(tagSchema).max(200).optional(),
    })
    .strict(),
  CreateEventDataStore: z
    .object({
      Name: z.string().min(3).max(128).describe("The event data store name"),
      AdvancedEventSelectors: z.array(advancedEventSelectorSchema).optional(),
      MultiRegionEnabled: z.boolean().optional(),
      OrganizationEnabled: z.boolean().optional(),
      RetentionPeriod: z.number().int().min(7).max(2557).optional(),
      TerminationProtectionEnabled: z.boolean().optional(),
      TagsList: z.array(tagSchema).max(200).optional(),
      KmsKeyId: z.string().min(1).max(350).optional(),
      StartIngestion: z.boolean().optional(),
    })
    .strict(),
  CreateTrail: z
    .object({
      Name: z.string().min(3).max(128).describe("The trail name"),
      S3BucketName: z.string().min(1).describe("The S3 bucket for log delivery"),
      S3KeyPrefix: z.string().max(200).optional(),
      SnsTopicName: z.string().max(256).optional(),
      IncludeGlobalServiceEvents: z.boolean().optional(),
      IsMultiRegionTrail: z.boolean().optional(),
      EnableLogFileValidation: z.boolean().optional(),
      CloudWatchLogsLogGroupArn: z.string().optional(),
      CloudWatchLogsRoleArn: z.string().optional(),
      KmsKeyId: z.string().optional(),
      IsOrganizationTrail: z.boolean().optional(),
      TagsList: z.array(tagSchema).max(200).optional(),
    })
    .strict(),
  DeleteChannel: z.object(channelSelector).strict(),
  DeleteEventDataStore: z.object(eventDataStoreSelector).strict(),
  DeleteResourcePolicy: z.object(resourceArnSelector).strict(),
  DeleteTrail: z.object(trailSelector).strict(),
  DeregisterOrganizationDelegatedAdmin: z
    .object({
      DelegatedAdminAccountId: z
        .string()
        .regex(/^\d{12,16}$/)
        .describe("The delegated administrator account ID to deregister"),
    })
    .strict(),
  DescribeQuery: z
    .object({
      EventDataStore: z.string().min(3).optional(),
      QueryId: z.string().min(1).optional().describe("The query ID"),
      QueryAlias: z.string().min(1).optional().describe("The alias of a query template"),
    })
    .strict(),
  DescribeTrails: z
    .object({
      trailNameList: z
        .array(z.string().min(3))
        .optional()
        .describe("Trail names or ARNs to describe; empty lists all trails"),
      includeShadowTrails: z.boolean().optional(),
    })
    .strict(),
  GetChannel: z.object(channelSelector).strict(),
  GetEventDataStore: z.object(eventDataStoreSelector).strict(),
  GetEventSelectors: z.object({ TrailName: trailSelector.Name }).strict(),
  GetImport: z.object({ ImportId: z.string().min(1).describe("The import ID") }).strict(),
  GetInsightSelectors: z.object({ TrailName: trailSelector.Name }).strict(),
  GetQueryResults: z
    .object({
      QueryId: z.string().min(1).describe("The ID of the query"),
      EventDataStore: z.string().min(3).optional(),
      NextToken: z.string().min(1).optional(),
      MaxQueryResults: z.number().int().min(1).optional(),
    })
    .strict(),
  GetResourcePolicy: z.object(resourceArnSelector).strict(),
  GetTrail: z.object(trailSelector).strict(),
  GetTrailStatus: z.object(trailSelector).strict(),
  ListChannels: z.object({ ...paginationSchema }).strict(),
  ListEventDataStores: z.object({ ...paginationSchema }).strict(),
  ListImportFailures: z
    .object({
      ImportId: z.string().min(1).describe("The import ID"),
      ...paginationSchema,
    })
    .strict(),
  ListImports: z
    .object({
      Destination: z.string().min(3).optional().describe("Destination event data store ARN"),
      ImportStatus: z
        .enum(["INITIALIZING", "IN_PROGRESS", "FAILED", "STOPPED", "COMPLETED"])
        .optional(),
      ...paginationSchema,
    })
    .strict(),
  ListPublicKeys: z
    .object({
      StartTime: z.string().datetime().optional().describe("UTC start of the time range"),
      EndTime: z.string().datetime().optional().describe("UTC end of the time range"),
      NextToken: z.string().min(1).optional(),
    })
    .strict(),
  ListQueries: z
    .object({
      EventDataStore: z.string().min(3).describe("The event data store ARN"),
      ...paginationSchema,
      StartTime: z.string().datetime().optional(),
      EndTime: z.string().datetime().optional(),
      QueryStatus: z
        .enum(["QUEUED", "RUNNING", "FINISHED", "FAILED", "CANCELLED", "TIMED_OUT"])
        .optional(),
    })
    .strict(),
  ListTags: z
    .object({
      ResourceIdList: z
        .array(z.string().min(1))
        .min(1)
        .max(20)
        .describe("Trail, event data store or channel ARNs whose tags are listed"),
      NextToken: z.string().min(1).optional(),
    })
    .strict(),
  ListTrails: z.object({ NextToken: z.string().min(1).optional() }).strict(),
  LookupEvents: z
    .object({
      LookupAttributes: z
        .array(
          z
            .object({
              AttributeKey: z
                .enum([
                  "EventId",
                  "EventName",
                  "ReadOnly",
                  "Username",
                  "ResourceType",
                  "ResourceName",
                  "EventSource",
                  "AccessKeyId",
                ])
                .describe("The attribute to look up"),
              AttributeValue: z.string().min(1).max(256),
            })
            .strict()
        )
        .max(1)
        .optional(),
      StartTime: z.string().datetime().optional(),
      EndTime: z.string().datetime().optional(),
      EventCategory: z.enum(["insight"]).optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
      NextToken: z.string().min(1).optional(),
    })
    .strict(),
  PutEventSelectors: z
    .object({
      TrailName: trailSelector.Name,
      EventSelectors: z.array(eventSelectorSchema).max(5).optional(),
      AdvancedEventSelectors: z.array(advancedEventSelectorSchema).optional(),
    })
    .strict(),
  PutInsightSelectors: z
    .object({
      TrailName: trailSelector.Name,
      InsightSelectors: z.array(insightSelectorSchema).describe("Insights event types to log"),
    })
    .strict(),
  PutResourcePolicy: z
    .object({
      ResourceArn: resourceArnSelector.ResourceArn,
      ResourcePolicy: z.string().min(1).describe("The JSON resource-based policy document"),
    })
    .strict(),
  RegisterOrganizationDelegatedAdmin: z
    .object({
      MemberAccountId: z
        .string()
        .regex(/^\d{12,16}$/)
        .describe("The organization member account ID to designate"),
    })
    .strict(),
  RemoveTags: z
    .object({
      ResourceId: z.string().min(1).describe("ARN of the trail, event data store or channel"),
      TagsList: z.array(tagSchema).min(1).describe("Tags to remove"),
    })
    .strict(),
  RestoreEventDataStore: z.object(eventDataStoreSelector).strict(),
  StartEventDataStoreIngestion: z.object(eventDataStoreSelector).strict(),
  StartImport: z
    .object({
      Destinations: z.array(z.string().min(3)).optional().describe("Destination event data stores"),
      ImportSource: z
        .object({ S3: z.object({ Bucket: z.string().min(1), KeyPrefix: z.string().optional() }).strict() })
        .strict()
        .optional(),
      StartEventTime: z.string().datetime().optional(),
      EndEventTime: z.string().datetime().optional(),
      ImportId: z.string().min(1).optional().describe("Set when retrying an import"),
    })
    .strict(),
  StartLogging: z.object(trailSelector).strict(),
  StartQuery: z
    .object({
      QueryStatement: z.string().min(1).describe("The SQL statement to run"),
      DeliveryS3Uri: z.string().min(1).optional(),
      QueryAlias: z.string().min(1).optional(),
      QueryParameters: z.array(z.string()).optional(),
    })
    .strict(),
  StopEventDataStoreIngestion: z.object(eventDataStoreSelector).strict(),
  StopImport: z.object({ ImportId: z.string().min(1).describe("The import ID") }).strict(),
  StopLogging: z.object(trailSelector).strict(),
  UpdateChannel: z
    .object({
      Channel: channelSelector.Channel,
      Destinations: z.array(z.string().min(3)).optional(),
      Name: z.string().min(3).max(128).optional(),
    })
    .strict(),
  UpdateEventDataStore: z
    .object({
      EventDataStore: eventDataStoreSelector.EventDataStore,
      Name: z.string().min(3).max(128).optional(),
      AdvancedEventSelectors: z.array(advancedEventSelectorSchema).optional(),
      MultiRegionEnabled: z.boolean().optional(),
      OrganizationEnabled: z.boolean().optional(),
      RetentionPeriod: z.number().int().min(7).max(2557).optional(),
      TerminationProtectionEnabled: z.boolean().optional(),
      KmsKeyId: z.string().min(1).max(350).optional(),
    })
    .strict(),
  UpdateTrail: z
    .object({
      Name: trailSelector.Name,
      S3BucketName: z.string().min(1).optional(),
      S3KeyPrefix: z.string().max(200).optional(),
      SnsTopicName: z.string().max(256).optional(),
      IncludeGlobalServiceEvents: z.boolean().optional(),
      IsMultiRegionTrail: z.boolean().optional(),
      EnableLogFileValidation: z.boolean().optional(),
      CloudWatchLogsLogGroupArn: z.string().optional(),
      CloudWatchLogsRoleArn: z.string().optional(),
      KmsKeyId: z.string().optional(),
      IsOrganizationTrail: z.boolean().optional(),
    })
    .strict(),
} satisfies Record<CloudTrailOperationId, z.ZodTypeAny>;

const DESCRIPTIONS = {
  AddTags: "Adds one or more tags to a trail, event data store or channel, overwriting existing tag values.",
  CancelQuery: "Cancels a CloudTrail Lake query that has not yet reached a terminated state.",
  CreateChannel: "Creates a channel that ingests events from a partner or external source into CloudTrail Lake.",
  CreateEventDataStore: "Creates a new CloudTrail Lake event data store.",
  CreateTrail: "Creates a trail that delivers log data to an Amazon S3 bucket.",
  DeleteChannel: "Deletes a channel.",
  DeleteEventDataStore: "Disables an event data store and schedules it for deletion after seven days.",
  DeleteResourcePolicy: "Deletes the resource-based policy attached to a CloudTrail channel.",
  DeleteTrail: "Deletes a trail in the Region where it was created.",
  DeregisterOrganizationDelegatedAdmin:
    "Removes CloudTrail delegated administrator permissions from an organization member account.",
  DescribeQuery: "Returns metadata about a query, including run time, events scanned and status.",
  DescribeTrails: "Retrieves settings for one or more trails associated with the current Region.",
  GetChannel: "Returns information about a specific channel.",
  GetEventDataStore: "Returns information about an event data store specified by ARN or ARN suffix.",
  GetEventSelectors: "Describes the event selectors configured for a trail.",
  GetImport: "Returns information about a specific import.",
  GetInsightSelectors: "Describes the Insights selectors configured for a trail.",
  GetQueryResults: "Returns event data results for a CloudTrail Lake query.",
  GetResourcePolicy: "Retrieves the resource-based policy document attached to a CloudTrail channel.",
  GetTrail: "Returns settings information for a specified trail.",
  GetTrailStatus: "Returns delivery, notification and logging status for a trail in one Region.",
  ListChannels: "Lists the channels in the current account together with their source names.",
  ListEventDataStores: "Returns information about all event data stores in the account and Region.",
  ListImportFailures: "Returns the failures recorded for a specified import.",
  ListImports: "Returns information about all imports, optionally filtered by status or destination.",
  ListPublicKeys: "Returns the public keys used to sign digest files within a time range.",
  ListQueries: "Returns the CloudTrail Lake queries and statuses of the past seven days.",
  ListTags: "Lists the tags for the specified trails, event data stores or channels.",
  ListTrails: "Lists the trails in the current account.",
  LookupEvents: "Looks up management or Insights events captured in the Region within 90 days.",
  PutEventSelectors: "Configures event selectors or advanced event selectors for a trail.",
  PutInsightSelectors: "Enables or disables Insights event logging on an existing trail.",
  PutResourcePolicy: "Attaches a resource-based permission policy to a CloudTrail channel.",
  RegisterOrganizationDelegatedAdmin:
    "Registers an organization member account as the CloudTrail delegated administrator.",
  RemoveTags: "Removes the specified tags from a trail, event data store or channel.",
  RestoreEventDataStore: "Restores a deleted event data store within the seven-day wait period.",
  StartEventDataStoreIngestion: "Starts ingestion of live events into an event data store.",
  StartImport: "Starts an import of trail events from an S3 bucket into an event data store.",
  StartLogging: "Starts recording AWS API calls and log file delivery for a trail.",
  StartQuery: "Starts a CloudTrail Lake query, optionally delivering results to an S3 bucket.",
  StopEventDataStoreIngestion: "Stops ingestion of live events into an event data store.",
  StopImport: "Stops a specified import.",
  StopLogging: "Suspends recording of AWS API calls and log file delivery for a trail.",
  UpdateChannel: "Updates a channel specified by ARN or UUID.",
  UpdateEventDataStore: "Updates the configuration of an event data store.",
  UpdateTrail: "Updates trail settings that control event logging and log file handling.",
} satisfies Record<CloudTrailOperationId, string>;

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
export function createMcpTools(client: CloudTrailClient): readonly McpTool[] {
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
        const parsed = inputSchema.safeParse(input);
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
export function createMcpServer(client: CloudTrailClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudTrailClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudTrailClient());

export type { ClientOptions };
