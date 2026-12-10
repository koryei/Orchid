/**
 * Semantic MCP server for Amazon Timestream Write (2018-11-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TimestreamWriteClient,
  type CreateBatchLoadTaskRequest,
  type CreateDatabaseRequest,
  type CreateTableRequest,
  type DeleteDatabaseRequest,
  type DeleteTableRequest,
  type DescribeBatchLoadTaskRequest,
  type DescribeDatabaseRequest,
  type DescribeEndpointsRequest,
  type DescribeTableRequest,
  type JsonObject,
  type ListBatchLoadTasksRequest,
  type ListDatabasesRequest,
  type ListTablesRequest,
  type ListTagsForResourceRequest,
  type ResumeBatchLoadTaskRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateDatabaseRequest,
  type UpdateTableRequest,
  type WriteRecordsRequest,
} from "./client";

const SERVICE_TARGET = "Timestream_20181101";

const resourceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of a Timestream database or table.");

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of a Timestream resource.");

const batchLoadTaskIdSchema = z
  .string()
  .min(3)
  .max(32)
  .regex(/^[A-Z0-9]+$/)
  .describe("Identifier of a batch load task.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Pagination token from a previously truncated response.");

const pageLimitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of batch load tasks to return, between 1 and 100.");

const paginationLimitSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .describe("Maximum number of items to return, between 1 and 20.");

const kmsKeyIdSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("KMS key identifier, key ARN, alias name or alias ARN.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key, case sensitive."),
    Value: z.string().min(0).max(256).describe("Tag value, case sensitive."),
  })
  .describe("A key/value tag attached to a Timestream resource.");

const tagListSchema = z.array(tagSchema).max(200).describe("Up to 200 tags.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Tag keys to remove from the resource.");

const retentionPropertiesSchema = z
  .object({
    MemoryStoreRetentionPeriodInHours: z
      .number()
      .int()
      .min(1)
      .max(8766)
      .describe("Hours to keep data in the memory store."),
    MagneticStoreRetentionPeriodInDays: z
      .number()
      .int()
      .min(1)
      .max(73000)
      .describe("Days to keep data in the magnetic store."),
  })
  .describe("Retention durations for the memory and magnetic stores.");

const s3EncryptionOptionSchema = z
  .enum(["SSE_S3", "SSE_KMS"])
  .describe("S3 encryption option for the report location.");

const s3ConfigurationSchema = z
  .object({
    BucketName: z
      .string()
      .min(3)
      .max(63)
      .describe("Name of the customer S3 bucket.")
      .optional(),
    ObjectKeyPrefix: z.string().min(1).max(928).describe("S3 object key prefix.").optional(),
    EncryptionOption: s3EncryptionOptionSchema.optional(),
    KmsKeyId: kmsKeyIdSchema.optional(),
  })
  .describe("An S3 location configuration.");

const magneticStoreWritePropertiesSchema = z
  .object({
    EnableMagneticStoreWrites: z
      .boolean()
      .describe("Flag to enable magnetic store writes."),
    MagneticStoreRejectedDataLocation: z
      .object({ S3Configuration: s3ConfigurationSchema.optional() })
      .describe("Where rejected records are reported.")
      .optional(),
  })
  .describe("Magnetic store write settings of a table.");

const partitionKeySchema = z
  .object({
    Type: z.enum(["DIMENSION", "MEASURE"]).describe("Type of the partition key."),
    Name: z.string().min(1).describe("Attribute name used for a dimension key.").optional(),
    EnforcementInRecord: z
      .enum(["REQUIRED", "OPTIONAL"])
      .describe("Enforcement level of the key in ingested records.")
      .optional(),
  })
  .describe("An attribute used to partition table data.");

const schemaSchema = z
  .object({
    CompositePartitionKey: z
      .array(partitionKeySchema)
      .min(1)
      .describe("Ordered list of partition keys.")
      .optional(),
  })
  .describe("Expected data model of the table.");

const timeUnitSchema = z
  .enum(["MILLISECONDS", "SECONDS", "MICROSECONDS", "NANOSECONDS"])
  .describe("Granularity of a timestamp value.");

const measureValueTypeSchema = z
  .enum(["DOUBLE", "BIGINT", "VARCHAR", "BOOLEAN", "TIMESTAMP", "MULTI"])
  .describe("Data type of a measure value.");

const scalarMeasureValueTypeSchema = z
  .enum(["DOUBLE", "BIGINT", "BOOLEAN", "VARCHAR", "TIMESTAMP"])
  .describe("Data type of a scalar measure value.");

const dimensionSchema = z
  .object({
    Name: z.string().min(1).describe("Name of the dimension."),
    Value: z.string().describe("Value of the dimension."),
    DimensionValueType: z.enum(["VARCHAR"]).describe("Data type of the dimension.").optional(),
  })
  .describe("Metadata attribute of a time series.");

const measureValueSchema = z
  .object({
    Name: z.string().min(1).describe("Name of the measure value."),
    Value: z.string().max(2048).describe("Value of the measure."),
    Type: measureValueTypeSchema,
  })
  .describe("One measure value of a multi-measure record.");

const recordSchema = z
  .object({
    Dimensions: z.array(dimensionSchema).max(128).describe("Dimensions of the point.").optional(),
    MeasureName: z.string().min(1).describe("Name of the measure.").optional(),
    MeasureValue: z.string().max(2048).describe("Value of the measure.").optional(),
    MeasureValueType: measureValueTypeSchema.optional(),
    Time: z.string().max(256).describe("Timestamp of the data point.").optional(),
    TimeUnit: timeUnitSchema.optional(),
    Version: z.number().int().describe("Version used for record updates.").optional(),
    MeasureValues: z
      .array(measureValueSchema)
      .describe("Measure values for MULTI records.")
      .optional(),
  })
  .describe("A time-series data point.");

const csvConfigurationSchema = z
  .object({
    ColumnSeparator: z.string().length(1).describe("Column separator character.").optional(),
    EscapeChar: z.string().length(1).describe("Escape character.").optional(),
    QuoteChar: z.string().length(1).describe("Quote character.").optional(),
    NullValue: z.string().max(256).describe("Value treated as null.").optional(),
    TrimWhiteSpace: z.boolean().describe("Trim leading and trailing whitespace.").optional(),
  })
  .describe("CSV parsing options of the batch load source.");

const dataSourceConfigurationSchema = z
  .object({
    DataSourceS3Configuration: z
      .object({
        BucketName: z.string().min(3).max(63).describe("Customer S3 bucket name."),
        ObjectKeyPrefix: z.string().min(1).max(928).describe("S3 object key prefix.").optional(),
      })
      .describe("S3 location of the source data."),
    CsvConfiguration: csvConfigurationSchema.optional(),
    DataFormat: z.enum(["CSV"]).describe("Format of the source data; currently CSV."),
  })
  .describe("Data source configuration of a batch load task.");

const reportConfigurationSchema = z
  .object({
    ReportS3Configuration: z
      .object({
        BucketName: z.string().min(3).max(63).describe("Bucket receiving the report."),
        ObjectKeyPrefix: z.string().min(1).max(928).describe("Report key prefix.").optional(),
        EncryptionOption: s3EncryptionOptionSchema.optional(),
        KmsKeyId: kmsKeyIdSchema.optional(),
      })
      .describe("S3 location for reports and events.")
      .optional(),
  })
  .describe("Report configuration of a batch load task.");

const dimensionMappingSchema = z
  .object({
    SourceColumn: z.string().min(1).describe("Source column name.").optional(),
    DestinationColumn: z.string().min(1).describe("Target column name.").optional(),
  })
  .describe("Source to target mapping for a dimension.");

const multiMeasureAttributeMappingSchema = z
  .object({
    SourceColumn: z.string().min(1).describe("Source column name."),
    TargetMultiMeasureAttributeName: z
      .string()
      .min(1)
      .describe("Target attribute name.")
      .optional(),
    MeasureValueType: scalarMeasureValueTypeSchema.optional(),
  })
  .describe("Source to target mapping for one multi-measure attribute.");

const multiMeasureMappingsSchema = z
  .object({
    TargetMultiMeasureName: z.string().min(1).describe("Target measure name.").optional(),
    MultiMeasureAttributeMappings: z
      .array(multiMeasureAttributeMappingSchema)
      .min(1)
      .describe("Attribute mappings."),
  })
  .describe("Multi-measure mapping block of a data model.");

const mixedMeasureMappingSchema = z
  .object({
    MeasureName: z.string().min(1).describe("Source measure name.").optional(),
    SourceColumn: z.string().min(1).describe("Source column name.").optional(),
    TargetMeasureName: z.string().min(1).describe("Target measure name.").optional(),
    MeasureValueType: measureValueTypeSchema,
    MultiMeasureAttributeMappings: z
      .array(multiMeasureAttributeMappingSchema)
      .min(1)
      .describe("Attribute mappings.")
      .optional(),
  })
  .describe("Source to target mapping for a measure.");

const dataModelSchema = z
  .object({
    TimeColumn: z.string().max(256).describe("Source column mapped to time.").optional(),
    TimeUnit: timeUnitSchema.optional(),
    DimensionMappings: z
      .array(dimensionMappingSchema)
      .min(1)
      .describe("Dimension mappings."),
    MultiMeasureMappings: multiMeasureMappingsSchema.optional(),
    MixedMeasureMappings: z
      .array(mixedMeasureMappingSchema)
      .min(1)
      .describe("Measure mappings.")
      .optional(),
    MeasureNameColumn: z.string().max(256).describe("Column holding measure names.").optional(),
  })
  .describe("Data model of a batch load task.");

const dataModelConfigurationSchema = z
  .object({
    DataModel: dataModelSchema.optional(),
    DataModelS3Configuration: z
      .object({
        BucketName: z.string().min(3).max(63).describe("Bucket holding the data model.").optional(),
        ObjectKey: z.string().min(1).max(1024).describe("Object key of the data model.").optional(),
      })
      .describe("S3 location of the data model.")
      .optional(),
  })
  .describe("Data model configuration of a batch load task.");

const batchLoadStatusSchema = z
  .enum(["CREATED", "IN_PROGRESS", "FAILED", "SUCCEEDED", "PROGRESS_STOPPED", "PENDING_RESUME"])
  .describe("Lifecycle status of a batch load task.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TimestreamWriteClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TimestreamWriteClient;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: TimestreamWriteClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: TimestreamWriteClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TimestreamWriteClient {
  if (sharedClient === null) {
    sharedClient = new TimestreamWriteClient();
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
    handler: (input: unknown, client?: TimestreamWriteClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

function target(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET}.${operationId}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateBatchLoadTask",
    description:
      "Creates a Timestream batch load task that processes CSV data from S3 into a table.",
    method: "POST",
    path: target("CreateBatchLoadTask"),
    inputSchema: z.object({
      ClientToken: z
        .string()
        .min(1)
        .max(64)
        .describe("Idempotency token for the request.")
        .optional(),
      DataModelConfiguration: dataModelConfigurationSchema.optional(),
      DataSourceConfiguration: dataSourceConfigurationSchema,
      ReportConfiguration: reportConfigurationSchema,
      TargetDatabaseName: resourceNameSchema,
      TargetTableName: resourceNameSchema,
      RecordVersion: z.number().int().describe("Version of the record.").optional(),
    }),
    handler: (input, client) => client.createBatchLoadTask(input as CreateBatchLoadTaskRequest),
  }),
  defineTool({
    name: "CreateDatabase",
    description: "Creates a new Timestream database.",
    method: "POST",
    path: target("CreateDatabase"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      KmsKeyId: kmsKeyIdSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createDatabase(input as CreateDatabaseRequest),
  }),
  defineTool({
    name: "CreateTable",
    description: "Adds a new table to an existing database in your account.",
    method: "POST",
    path: target("CreateTable"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      TableName: resourceNameSchema,
      RetentionProperties: retentionPropertiesSchema.optional(),
      Tags: tagListSchema.optional(),
      MagneticStoreWriteProperties: magneticStoreWritePropertiesSchema.optional(),
      Schema: schemaSchema.optional(),
    }),
    handler: (input, client) => client.createTable(input as CreateTableRequest),
  }),
  defineTool({
    name: "DeleteDatabase",
    description: "Deletes a given Timestream database. All tables must be deleted first.",
    method: "POST",
    path: target("DeleteDatabase"),
    inputSchema: z.object({ DatabaseName: resourceNameSchema }),
    handler: (input, client) => client.deleteDatabase(input as DeleteDatabaseRequest),
  }),
  defineTool({
    name: "DeleteTable",
    description: "Deletes a given Timestream table. This is an irreversible operation.",
    method: "POST",
    path: target("DeleteTable"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      TableName: resourceNameSchema,
    }),
    handler: (input, client) => client.deleteTable(input as DeleteTableRequest),
  }),
  defineTool({
    name: "DescribeBatchLoadTask",
    description: "Returns information about a batch load task including progress and mappings.",
    method: "POST",
    path: target("DescribeBatchLoadTask"),
    inputSchema: z.object({ TaskId: batchLoadTaskIdSchema }),
    handler: (input, client) => client.describeBatchLoadTask(input as DescribeBatchLoadTaskRequest),
  }),
  defineTool({
    name: "DescribeDatabase",
    description: "Returns information about a database, including its tables count.",
    method: "POST",
    path: target("DescribeDatabase"),
    inputSchema: z.object({ DatabaseName: resourceNameSchema }),
    handler: (input, client) => client.describeDatabase(input as DescribeDatabaseRequest),
  }),
  defineTool({
    name: "DescribeEndpoints",
    description: "Returns a list of available endpoints to make Timestream API calls against.",
    method: "POST",
    path: target("DescribeEndpoints"),
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (input, client) => client.describeEndpoints(input as DescribeEndpointsRequest),
  }),
  defineTool({
    name: "DescribeTable",
    description: "Returns information about the table, including retention durations.",
    method: "POST",
    path: target("DescribeTable"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      TableName: resourceNameSchema,
    }),
    handler: (input, client) => client.describeTable(input as DescribeTableRequest),
  }),
  defineTool({
    name: "ListBatchLoadTasks",
    description: "Provides a list of batch load tasks along with their status and details.",
    method: "POST",
    path: target("ListBatchLoadTasks"),
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: pageLimitSchema.optional(),
      TaskStatus: batchLoadStatusSchema.optional(),
    }),
    handler: (input, client) => client.listBatchLoadTasks(input as ListBatchLoadTasksRequest),
  }),
  defineTool({
    name: "ListDatabases",
    description: "Returns a list of your Timestream databases.",
    method: "POST",
    path: target("ListDatabases"),
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: paginationLimitSchema.optional(),
    }),
    handler: (input, client) => client.listDatabases(input as ListDatabasesRequest),
  }),
  defineTool({
    name: "ListTables",
    description: "Provides a list of tables with their names, status and retention properties.",
    method: "POST",
    path: target("ListTables"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: paginationLimitSchema.optional(),
    }),
    handler: (input, client) => client.listTables(input as ListTablesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on a Timestream resource.",
    method: "POST",
    path: target("ListTagsForResource"),
    inputSchema: z.object({ ResourceARN: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ResumeBatchLoadTask",
    description: "Resumes a batch load task that is in a stopped state.",
    method: "POST",
    path: target("ResumeBatchLoadTask"),
    inputSchema: z.object({ TaskId: batchLoadTaskIdSchema }),
    handler: (input, client) => client.resumeBatchLoadTask(input as ResumeBatchLoadTaskRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a set of tags with a Timestream resource.",
    method: "POST",
    path: target("TagResource"),
    inputSchema: z.object({
      ResourceARN: arnSchema,
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the association of tags from a Timestream resource.",
    method: "POST",
    path: target("UntagResource"),
    inputSchema: z.object({
      ResourceARN: arnSchema,
      TagKeys: tagKeyListSchema,
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateDatabase",
    description: "Modifies the KMS key for an existing database.",
    method: "POST",
    path: target("UpdateDatabase"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      KmsKeyId: kmsKeyIdSchema,
    }),
    handler: (input, client) => client.updateDatabase(input as UpdateDatabaseRequest),
  }),
  defineTool({
    name: "UpdateTable",
    description: "Modifies the retention duration of the memory and magnetic store.",
    method: "POST",
    path: target("UpdateTable"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      TableName: resourceNameSchema,
      RetentionProperties: retentionPropertiesSchema.optional(),
      MagneticStoreWriteProperties: magneticStoreWritePropertiesSchema.optional(),
      Schema: schemaSchema.optional(),
    }),
    handler: (input, client) => client.updateTable(input as UpdateTableRequest),
  }),
  defineTool({
    name: "WriteRecords",
    description: "Writes time-series data points into a Timestream table.",
    method: "POST",
    path: target("WriteRecords"),
    inputSchema: z.object({
      DatabaseName: resourceNameSchema,
      TableName: resourceNameSchema,
      CommonAttributes: recordSchema.optional(),
      Records: z.array(recordSchema).min(1).max(100).describe("Records to write."),
    }),
    handler: (input, client) => client.writeRecords(input as WriteRecordsRequest),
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
  client?: TimestreamWriteClient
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
