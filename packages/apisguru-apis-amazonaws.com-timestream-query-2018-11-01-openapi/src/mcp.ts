/**
 * Semantic MCP server for Amazon Timestream Query (2018-11-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { TimestreamQueryClient, type JsonObject } from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:[^:]+:[^:]*:[^:]*:[^:]*:.+$/)
  .describe("Amazon Resource Name, e.g. arn:aws:timestream:us-east-1:123456789012:dashboard/db1.");

const queryIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("ID of the query, as returned by the Query operation.");

const queryStringSchema = z
  .string()
  .min(1)
  .max(262144)
  .describe("Timestream SQL query string; named parameters use the @name form.");

const clientTokenSchema = z
  .string()
  .min(32)
  .max(128)
  .describe("Idempotency token of 32-128 characters; identical tokens return the same result.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in the response.");

const timeSchema = z
  .string()
  .datetime({ offset: true })
  .describe("Timestamp in UTC, ISO-8601 with offset, e.g. 2024-01-01T00:00:00Z.");

const tagsSchema = z
  .array(
    z.object({
      Key: z.string().min(1).max(128).describe("Tag key (case sensitive)."),
      Value: z.string().max(256).describe("Tag value (case sensitive)."),
    })
  )
  .max(200)
  .describe("List of key-value tag pairs.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Tag keys to remove from the resource.");

const scheduledQueryStateSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Target state of the scheduled query.");

const scheduleConfigurationSchema = z
  .object({
    ScheduleExpression: z
      .string()
      .min(1)
      .max(256)
      .describe("Cron or rate expression that triggers the query run."),
  })
  .describe("Schedule of the query.");

const notificationConfigurationSchema = z
  .object({
    SnsConfiguration: z
      .object({ TopicArn: arnSchema.describe("SNS topic ARN that receives status notifications.") })
      .describe("SNS details used to send notifications."),
  })
  .describe("Notification configuration of the scheduled query.");

const errorReportConfigurationSchema = z
  .object({
    S3Configuration: z
      .object({
        BucketName: z
          .string()
          .min(3)
          .max(63)
          .regex(/^[a-z0-9][.\-a-z0-9]{1,61}[a-z0-9]$/)
          .describe("S3 bucket that receives error reports."),
        ObjectKeyPrefix: z.string().min(1).max(896).optional().describe("Prefix for error report keys."),
        EncryptionOption: z
          .enum(["SSE_S3", "SSE_KMS"])
          .optional()
          .describe("Encryption at rest for error reports; defaults to SSE_S3."),
      })
      .describe("S3 location of error reports."),
  })
  .describe("Configuration required for error reporting.");

const dimensionMappingsSchema = z
  .array(
    z.object({
      Name: z.string().describe("Column name from the query result."),
      DimensionValueType: z.enum(["VARCHAR"]).describe("Type of the dimension."),
    })
  )
  .describe("Maps result columns to destination table dimensions.");

const multiMeasureAttributeMappingsSchema = z
  .array(
    z.object({
      SourceColumn: z.string().describe("Source column of the attribute value."),
      TargetMultiMeasureAttributeName: z.string().optional().describe("Name in the derived table."),
      MeasureValueType: z
        .enum(["BIGINT", "BOOLEAN", "DOUBLE", "VARCHAR", "TIMESTAMP"])
        .describe("Type of the attribute."),
    })
  )
  .min(1)
  .describe("Attribute mappings for MULTI values.");

const timestreamConfigurationSchema = z
  .object({
    DatabaseName: z.string().describe("Timestream database receiving the result."),
    TableName: z.string().describe("Timestream table receiving the result."),
    TimeColumn: z.string().describe("Result column used as the destination time column."),
    DimensionMappings: dimensionMappingsSchema,
    MultiMeasureMappings: z
      .object({
        TargetMultiMeasureName: z.string().optional().describe("Target multi-measure name."),
        MultiMeasureAttributeMappings: multiMeasureAttributeMappingsSchema,
      })
      .optional()
      .describe("Multi-measure mappings."),
    MixedMeasureMappings: z
      .array(
        z.object({
          MeasureName: z.string().optional().describe("Value of measure_name in a result row."),
          SourceColumn: z.string().optional().describe("Column to read measure values from."),
          TargetMeasureName: z.string().optional().describe("Target measure name."),
          MeasureValueType: z
            .enum(["BIGINT", "BOOLEAN", "DOUBLE", "VARCHAR", "MULTI"])
            .describe("Type read from the source column."),
          MultiMeasureAttributeMappings: multiMeasureAttributeMappingsSchema.optional(),
        })
      )
      .min(1)
      .optional()
      .describe("Mappings used to ingest a mixture of narrow and multi measures."),
    MeasureNameColumn: z.string().optional().describe("Name of the measure column."),
  })
  .describe("Configuration writing query results into a Timestream database and table.");

const targetConfigurationSchema = z
  .object({ TimestreamConfiguration: timestreamConfigurationSchema })
  .describe("Configuration used for writing the query result.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TimestreamQueryClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: TimestreamQueryClient) => Promise<unknown>;
}

let sharedClient: TimestreamQueryClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TimestreamQueryClient {
  if (sharedClient === null) {
    sharedClient = new TimestreamQueryClient();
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
    handler: (input: unknown, client?: TimestreamQueryClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelQuery",
    description: "Cancels a query that has been issued and has not yet completed.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.CancelQuery",
    inputSchema: z.object({ QueryId: queryIdSchema }),
    handler: (input, client) => client.cancelQuery(input),
  }),
  defineTool({
    name: "CreateScheduledQuery",
    description:
      "Creates a scheduled query that Timestream runs on your behalf at the configured schedule.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.CreateScheduledQuery",
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[a-zA-Z0-9_.-]+$/)
        .describe("Name of the scheduled query."),
      QueryString: queryStringSchema,
      ScheduleConfiguration: scheduleConfigurationSchema,
      NotificationConfiguration: notificationConfigurationSchema,
      ScheduledQueryExecutionRoleArn: arnSchema.describe(
        "IAM role that Timestream assumes when running the scheduled query."
      ),
      ErrorReportConfiguration: errorReportConfigurationSchema,
      TargetConfiguration: targetConfigurationSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
      Tags: tagsSchema.optional(),
      KmsKeyId: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("KMS key used to encrypt the scheduled query resource at rest."),
    }),
    handler: (input, client) => client.createScheduledQuery(input),
  }),
  defineTool({
    name: "DeleteScheduledQuery",
    description: "Deletes a scheduled query. This operation is irreversible.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.DeleteScheduledQuery",
    inputSchema: z.object({ ScheduledQueryArn: arnSchema.describe("ARN of the scheduled query.") }),
    handler: (input, client) => client.deleteScheduledQuery(input),
  }),
  defineTool({
    name: "DescribeEndpoints",
    description:
      "Returns the available endpoints to make Timestream API calls against, with cache TTLs.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.DescribeEndpoints",
    inputSchema: z.object({}),
    handler: (input, client) => client.describeEndpoints(input),
  }),
  defineTool({
    name: "DescribeScheduledQuery",
    description: "Provides detailed information about a scheduled query.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.DescribeScheduledQuery",
    inputSchema: z.object({ ScheduledQueryArn: arnSchema.describe("ARN of the scheduled query.") }),
    handler: (input, client) => client.describeScheduledQuery(input),
  }),
  defineTool({
    name: "ExecuteScheduledQuery",
    description: "Runs a scheduled query manually as if it was invoked at the given timestamp.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.ExecuteScheduledQuery",
    inputSchema: z.object({
      ScheduledQueryArn: arnSchema.describe("ARN of the scheduled query."),
      InvocationTime: timeSchema,
      ClientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.executeScheduledQuery(input),
  }),
  defineTool({
    name: "ListScheduledQueries",
    description: "Lists all scheduled queries in the caller's account and region.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.ListScheduledQueries",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listScheduledQueries(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on a Timestream query resource.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.ListTagsForResource",
    inputSchema: z.object({
      ResourceARN: arnSchema.describe("ARN of the Timestream resource whose tags are listed."),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(200)
        .optional()
        .describe("Maximum number of tags to return."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "PrepareQuery",
    description:
      "Validates a query string and returns the columns and named parameters it references.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.PrepareQuery",
    inputSchema: z.object({
      QueryString: queryStringSchema,
      ValidateOnly: z
        .boolean()
        .optional()
        .describe("When true, only validate the query string instead of storing it."),
    }),
    handler: (input, client) => client.prepareQuery(input),
  }),
  defineTool({
    name: "Query",
    description:
      "Runs a query against Timestream data and returns rows, column metadata and a pagination token.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.Query",
    inputSchema: z.object({
      QueryString: queryStringSchema,
      ClientToken: clientTokenSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxRows: z
        .number()
        .int()
        .min(1)
        .max(1000)
        .optional()
        .describe("Maximum number of rows returned by this invocation."),
    }),
    handler: (input, client) => client.query(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a set of tags with a Timestream resource.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.TagResource",
    inputSchema: z.object({
      ResourceARN: arnSchema.describe("ARN of the Timestream resource to tag."),
      Tags: tagsSchema,
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the association of tags from a Timestream query resource.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.UntagResource",
    inputSchema: z.object({
      ResourceARN: arnSchema.describe("ARN of the Timestream resource to untag."),
      TagKeys: tagKeysSchema,
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateScheduledQuery",
    description: "Enables or disables an existing scheduled query.",
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.UpdateScheduledQuery",
    inputSchema: z.object({
      ScheduledQueryArn: arnSchema.describe("ARN of the scheduled query."),
      State: scheduledQueryStateSchema,
    }),
    handler: (input, client) => client.updateScheduledQuery(input),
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
  client?: TimestreamQueryClient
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
