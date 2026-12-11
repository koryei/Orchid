/**
 * Semantic MCP server for Amazon Kinesis Data Firehose (2015-08-04).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FirehoseClient,
  SERVICE_TARGET_PREFIX,
  type CreateDeliveryStreamInput,
  type DeleteDeliveryStreamInput,
  type DescribeDeliveryStreamInput,
  type JsonObject,
  type ListDeliveryStreamsInput,
  type ListTagsForDeliveryStreamInput,
  type PutRecordBatchInput,
  type PutRecordInput,
  type StartDeliveryStreamEncryptionInput,
  type StopDeliveryStreamEncryptionInput,
  type TagDeliveryStreamInput,
  type UntagDeliveryStreamInput,
  type UpdateDestinationInput,
} from "./client";

const deliveryStreamNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Name of the delivery stream; unique per account and Region.");

const deliveryStreamArnSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^arn:.*$/)
  .describe("Amazon Resource Name of the delivery stream.");

const roleArnSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^arn:.*$/)
  .describe("ARN of the IAM role that Kinesis Data Firehose assumes.");

const bucketArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:.*$/)
  .describe("ARN of the destination Amazon S3 bucket.");

const kmsKeyArnSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^arn:.*$/)
  .describe("ARN of the customer managed KMS key.");

const destinationIdSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Identifier of a destination inside the delivery stream.");

const versionIdSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[0-9]+$/)
  .describe("Current version ID of the delivery stream configuration.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .describe('Tag key; the "aws:" prefix is reserved.');

const tagValueSchema = z.string().max(256).describe("Optional tag value.");

const tagSchema = z
  .object({ Key: tagKeySchema, Value: tagValueSchema.optional() })
  .describe("Key-value metadata assigned to the delivery stream.");

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("Tags to assign; at most 50 per delivery stream.");

const tagKeyListSchema = z
  .array(tagKeySchema)
  .min(1)
  .max(50)
  .describe("Keys of the tags to remove.");

const recordDataSchema = z
  .string()
  .min(0)
  .max(1024000)
  .describe("Base64-encoded record payload; at most 1,000 KiB before encoding.");

const recordSchema = z
  .object({ Data: recordDataSchema })
  .describe("One record written to the delivery stream.");

const deliveryStreamTypeSchema = z
  .enum(["DirectPut", "KinesisStreamAsSource"])
  .describe("Source type of the delivery stream.");

const compressionFormatSchema = z
  .enum(["UNCOMPRESSED", "GZIP", "ZIP", "Snappy", "HADOOP_SNAPPY"])
  .describe("Compression applied to delivered Amazon S3 objects.");

const bufferingHintsSchema = z
  .object({
    SizeInMBs: z
      .number()
      .int()
      .min(1)
      .max(128)
      .optional()
      .describe("Buffer size in MiB before delivery; default 5."),
    IntervalInSeconds: z
      .number()
      .int()
      .min(60)
      .max(900)
      .optional()
      .describe("Buffer interval in seconds before delivery; default 300."),
  })
  .describe("Buffering hints treated as guidance by the service.");

const cloudWatchLoggingOptionsSchema = z
  .object({
    Enabled: z.boolean().optional().describe("Enables or disables CloudWatch logging."),
    LogGroupName: z.string().max(512).optional().describe("CloudWatch log group name."),
    LogStreamName: z.string().max(512).optional().describe("CloudWatch log stream name."),
  })
  .describe("CloudWatch logging options of a destination.");

const encryptionConfigurationSchema = z
  .object({
    NoEncryptionConfig: z
      .enum(["NoEncryption"])
      .optional()
      .describe("Explicitly disables encryption."),
    KMSEncryptionConfig: z
      .object({ AWSKMSKeyARN: kmsKeyArnSchema })
      .optional()
      .describe("KMS key used to encrypt delivered objects."),
  })
  .describe("Encryption configuration of an Amazon S3 destination.");

const retryOptionsSchema = z
  .object({
    DurationInSeconds: z
      .number()
      .int()
      .min(0)
      .max(7200)
      .optional()
      .describe("Retry window in seconds; 0 disables retries."),
  })
  .describe("Retry behaviour after a failed delivery attempt.");

const processorSchema = z
  .object({
    Type: z
      .enum(["RecordDeAggregation", "Lambda", "MetadataExtraction", "AppendDelimiterToRecord"])
      .describe("Kind of the data processor."),
    Parameters: z
      .array(
        z.object({
          ParameterName: z
            .enum([
              "LambdaArn",
              "NumberOfRetries",
              "MetadataExtractionQuery",
              "JsonParsingEngine",
              "RoleArn",
              "BufferSizeInMBs",
              "BufferIntervalInSeconds",
              "SubRecordType",
              "Delimiter",
            ])
            .describe("Name of the processor parameter."),
          ParameterValue: z
            .string()
            .min(1)
            .max(5120)
            .describe("Value of the processor parameter."),
        })
      )
      .optional()
      .describe("Parameters handed to the processor."),
  })
  .describe("One data processor applied before delivery.");

const processingConfigurationSchema = z
  .object({
    Enabled: z.boolean().optional().describe("Enables or disables data processing."),
    Processors: z.array(processorSchema).optional().describe("Processors to apply in order."),
  })
  .describe("Data processing configuration of a destination.");

const dynamicPartitioningConfigurationSchema = z
  .object({
    RetryOptions: retryOptionsSchema.optional(),
    Enabled: z.boolean().optional().describe("Enables dynamic partitioning."),
  })
  .describe("Dynamic partitioning configuration of an Amazon S3 destination.");

const deserializerSchema = z
  .object({
    OpenXJsonSerDe: z
      .object({
        ConvertDotsInJsonKeysToUnderscores: z.boolean().optional(),
        CaseInsensitive: z.boolean().optional(),
        ColumnToJsonKeyMappings: z.record(z.string(), z.string()).optional(),
      })
      .optional()
      .describe("OpenX JSON SerDe options."),
    HiveJsonSerDe: z
      .object({ TimestampFormats: z.array(z.string()).optional() })
      .optional()
      .describe("Hive JSON SerDe options."),
  })
  .describe("Deserializer used to convert the input JSON.");

const serializerSchema = z
  .object({
    ParquetSerDe: z
      .object({
        BlockSizeBytes: z.number().int().min(67108864).optional(),
        PageSizeBytes: z.number().int().min(65536).optional(),
        Compression: z.enum(["UNCOMPRESSED", "GZIP", "SNAPPY"]).optional(),
        EnableDictionaryCompression: z.boolean().optional(),
        MaxPaddingBytes: z.number().int().min(0).optional(),
        WriterVersion: z.enum(["V1", "V2"]).optional(),
      })
      .optional()
      .describe("Parquet serializer options."),
    OrcSerDe: z
      .object({
        StripeSizeBytes: z.number().int().min(8388608).optional(),
        BlockSizeBytes: z.number().int().min(67108864).optional(),
        RowIndexStride: z.number().int().min(1000).optional(),
        EnablePadding: z.boolean().optional(),
        PaddingTolerance: z.number().min(0).max(1).optional(),
        Compression: z.enum(["NONE", "ZLIB", "SNAPPY"]).optional(),
        BloomFilterColumns: z.array(z.string()).optional(),
        BloomFilterFalsePositiveProbability: z.number().min(0).max(1).optional(),
        DictionaryKeyThreshold: z.number().min(0).max(1).optional(),
        FormatVersion: z.enum(["V0_11", "V0_12"]).optional(),
      })
      .optional()
      .describe("ORC serializer options."),
  })
  .describe("Serializer used to convert records to Parquet or ORC.");

const dataFormatConversionConfigurationSchema = z
  .object({
    SchemaConfiguration: z
      .object({
        RoleARN: z.string().min(1).max(1024).optional(),
        CatalogId: z.string().min(1).max(1024).optional(),
        DatabaseName: z.string().min(1).max(1024).optional(),
        TableName: z.string().min(1).max(1024).optional(),
        Region: z.string().min(1).max(1024).optional(),
        VersionId: z.string().min(1).max(1024).optional(),
      })
      .optional()
      .describe("Glue table holding the output schema."),
    InputFormatConfiguration: z
      .object({ Deserializer: deserializerSchema.optional() })
      .optional()
      .describe("Deserializer applied to the input data."),
    OutputFormatConfiguration: z
      .object({ Serializer: serializerSchema.optional() })
      .optional()
      .describe("Serializer applied to the output data."),
    Enabled: z.boolean().optional().describe("Enables record format conversion."),
  })
  .describe("Record format conversion from JSON to Parquet or ORC.");

const s3CommonShape = {
  Prefix: z
    .string()
    .max(1024)
    .optional()
    .describe("Key prefix appended to delivered objects."),
  ErrorOutputPrefix: z
    .string()
    .max(1024)
    .optional()
    .describe("Key prefix for failed records."),
  BufferingHints: bufferingHintsSchema.optional(),
  CompressionFormat: compressionFormatSchema.optional(),
  EncryptionConfiguration: encryptionConfigurationSchema.optional(),
  CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
};

const s3DestinationConfigurationSchema = z
  .object({
    RoleARN: roleArnSchema,
    BucketARN: bucketArnSchema,
    ...s3CommonShape,
  })
  .describe("Configuration of an Amazon S3 destination.");

const s3DestinationUpdateSchema = z
  .object({
    RoleARN: roleArnSchema.optional(),
    BucketARN: bucketArnSchema.optional(),
    ...s3CommonShape,
  })
  .describe("Update for an Amazon S3 destination.");

const extendedS3ConfigurationSchema = z
  .object({
    RoleARN: roleArnSchema,
    BucketARN: bucketArnSchema,
    ...s3CommonShape,
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    S3BackupMode: z
      .enum(["Disabled", "Enabled"])
      .optional()
      .describe("Backs up all records to Amazon S3."),
    S3BackupConfiguration: s3DestinationConfigurationSchema
      .optional()
      .describe("Backup configuration in Amazon S3."),
    DataFormatConversionConfiguration: dataFormatConversionConfigurationSchema.optional(),
    DynamicPartitioningConfiguration: dynamicPartitioningConfigurationSchema.optional(),
  })
  .describe("Configuration of an extended Amazon S3 destination.");

const extendedS3UpdateSchema = z
  .object({
    RoleARN: roleArnSchema.optional(),
    BucketARN: bucketArnSchema.optional(),
    ...s3CommonShape,
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    S3BackupMode: z.enum(["Disabled", "Enabled"]).optional(),
    S3BackupUpdate: s3DestinationUpdateSchema.optional(),
    DataFormatConversionConfiguration: dataFormatConversionConfigurationSchema.optional(),
    DynamicPartitioningConfiguration: dynamicPartitioningConfigurationSchema.optional(),
  })
  .describe("Update for an extended Amazon S3 destination.");

const copyCommandSchema = z
  .object({
    DataTableName: z
      .string()
      .min(1)
      .max(512)
      .describe("Target table; it must already exist in the database."),
    DataTableColumns: z.string().max(204800).optional().describe("Comma-separated column list."),
    CopyOptions: z
      .string()
      .max(204800)
      .optional()
      .describe("Optional parameters of the Amazon Redshift COPY command."),
  })
  .describe("The COPY command run against Amazon Redshift.");

const redshiftConfigurationSchema = z
  .object({
    RoleARN: roleArnSchema,
    ClusterJDBCURL: z
      .string()
      .min(1)
      .max(512)
      .describe("JDBC connection string of the Amazon Redshift cluster."),
    CopyCommand: copyCommandSchema,
    Username: z.string().min(1).max(512).describe("Name of the database user."),
    Password: z.string().min(6).max(512).describe("Password of the database user."),
    RetryOptions: retryOptionsSchema.optional(),
    S3Configuration: s3DestinationConfigurationSchema.describe(
      "Intermediate Amazon S3 location read by COPY."
    ),
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    S3BackupMode: z.enum(["Disabled", "Enabled"]).optional(),
    S3BackupConfiguration: s3DestinationConfigurationSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
  })
  .describe("Configuration of an Amazon Redshift destination.");

const redshiftUpdateSchema = z
  .object({
    RoleARN: roleArnSchema.optional(),
    ClusterJDBCURL: z.string().min(1).max(512).optional(),
    CopyCommand: copyCommandSchema.optional(),
    Username: z.string().min(1).max(512).optional(),
    Password: z.string().min(6).max(512).optional(),
    RetryOptions: retryOptionsSchema.optional(),
    S3Update: s3DestinationUpdateSchema.optional(),
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    S3BackupMode: z.enum(["Disabled", "Enabled"]).optional(),
    S3BackupUpdate: s3DestinationUpdateSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
  })
  .describe("Update for an Amazon Redshift destination.");

const indexRotationPeriodSchema = z
  .enum(["NoRotation", "OneHour", "OneDay", "OneWeek", "OneMonth"])
  .describe("Index rotation period; rotation appends a timestamp to the index name.");

const vpcConfigurationSchema = z
  .object({
    SubnetIds: z.array(z.string().min(1)).min(1).max(16).describe("Subnet IDs used for ENIs."),
    RoleARN: roleArnSchema,
    SecurityGroupIds: z
      .array(z.string().min(1))
      .min(1)
      .max(5)
      .describe("Security group IDs used for ENIs."),
  })
  .describe("VPC details of an OpenSearch destination.");

const openSearchConfigurationSchema = z
  .object({
    RoleARN: roleArnSchema,
    DomainARN: z.string().min(1).max(512).optional().describe("ARN of the OpenSearch domain."),
    ClusterEndpoint: z
      .string()
      .min(1)
      .max(512)
      .optional()
      .describe("Endpoint of the OpenSearch cluster."),
    IndexName: z.string().min(1).max(80).describe("Index that receives the documents."),
    TypeName: z.string().max(100).optional().describe("Document type; omit for version 7.x."),
    IndexRotationPeriod: indexRotationPeriodSchema.optional(),
    BufferingHints: bufferingHintsSchema.optional(),
    RetryOptions: retryOptionsSchema.optional(),
    S3BackupMode: z
      .enum(["FailedDocumentsOnly", "AllDocuments"])
      .optional()
      .describe("Which documents are backed up to Amazon S3."),
    S3Configuration: s3DestinationConfigurationSchema,
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
    VpcConfiguration: vpcConfigurationSchema.optional(),
  })
  .describe("Configuration of an Amazon OpenSearch Service destination.");

const openSearchUpdateSchema = z
  .object({
    RoleARN: roleArnSchema.optional(),
    DomainARN: z.string().min(1).max(512).optional(),
    ClusterEndpoint: z.string().min(1).max(512).optional(),
    IndexName: z.string().min(1).max(80).optional(),
    TypeName: z.string().max(100).optional(),
    IndexRotationPeriod: indexRotationPeriodSchema.optional(),
    BufferingHints: bufferingHintsSchema.optional(),
    RetryOptions: retryOptionsSchema.optional(),
    S3Update: s3DestinationUpdateSchema.optional(),
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
  })
  .describe("Update for an Amazon OpenSearch Service destination.");

const splunkConfigurationSchema = z
  .object({
    HECEndpoint: z.string().max(2048).describe("Splunk HTTP Event Collector endpoint."),
    HECEndpointType: z.enum(["Raw", "Event"]).describe("Payload format sent to Splunk."),
    HECToken: z.string().max(2048).describe("GUID identifying the HEC endpoint."),
    HECAcknowledgmentTimeoutInSeconds: z
      .number()
      .int()
      .min(180)
      .max(600)
      .optional()
      .describe("Seconds to wait for a Splunk acknowledgment."),
    RetryOptions: retryOptionsSchema.optional(),
    S3BackupMode: z
      .enum(["FailedEventsOnly", "AllEvents"])
      .optional()
      .describe("Which events are backed up to Amazon S3."),
    S3Configuration: s3DestinationConfigurationSchema,
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
  })
  .describe("Configuration of a Splunk destination.");

const splunkUpdateSchema = z
  .object({
    HECEndpoint: z.string().max(2048).optional(),
    HECEndpointType: z.enum(["Raw", "Event"]).optional(),
    HECToken: z.string().max(2048).optional(),
    HECAcknowledgmentTimeoutInSeconds: z.number().int().min(180).max(600).optional(),
    RetryOptions: retryOptionsSchema.optional(),
    S3BackupMode: z.enum(["FailedEventsOnly", "AllEvents"]).optional(),
    S3Update: s3DestinationUpdateSchema.optional(),
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
  })
  .describe("Update for a Splunk destination.");

const httpEndpointConfigurationSchema = z
  .object({
    Url: z
      .string()
      .min(1)
      .max(1000)
      .regex(/^https:\/\/.*/)
      .describe("HTTPS endpoint that receives the delivered data."),
    Name: z.string().min(1).max(256).optional().describe("Name of the HTTP endpoint."),
    AccessKey: z
      .string()
      .max(4096)
      .optional()
      .describe("Access key used to authenticate against the endpoint."),
  })
  .describe("Configuration of the HTTP endpoint receiving the data.");

const httpEndpointDestinationConfigurationSchema = z
  .object({
    EndpointConfiguration: httpEndpointConfigurationSchema,
    BufferingHints: bufferingHintsSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
    RequestConfiguration: z
      .object({
        ContentEncoding: z
          .enum(["NONE", "GZIP"])
          .optional()
          .describe("Content encoding applied to the request body."),
        CommonAttributes: z
          .array(
            z.object({
              AttributeName: z.string().min(1).max(256).describe("Name of the attribute."),
              AttributeValue: z.string().max(1024).describe("Value of the attribute."),
            })
          )
          .max(50)
          .optional()
          .describe("Metadata sent with every request."),
      })
      .optional()
      .describe("Request configuration used when calling the HTTP endpoint."),
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    RoleARN: roleArnSchema.optional(),
    RetryOptions: retryOptionsSchema.optional(),
    S3BackupMode: z
      .enum(["FailedDataOnly", "AllData"])
      .optional()
      .describe("Which data is backed up to Amazon S3."),
    S3Configuration: s3DestinationConfigurationSchema,
  })
  .describe("Configuration of an HTTP endpoint destination.");

const httpEndpointDestinationUpdateSchema = z
  .object({
    EndpointConfiguration: httpEndpointConfigurationSchema.optional(),
    BufferingHints: bufferingHintsSchema.optional(),
    CloudWatchLoggingOptions: cloudWatchLoggingOptionsSchema.optional(),
    RequestConfiguration: z
      .object({
        ContentEncoding: z.enum(["NONE", "GZIP"]).optional(),
        CommonAttributes: z
          .array(
            z.object({
              AttributeName: z.string().min(1).max(256),
              AttributeValue: z.string().max(1024),
            })
          )
          .max(50)
          .optional(),
      })
      .optional(),
    ProcessingConfiguration: processingConfigurationSchema.optional(),
    RoleARN: roleArnSchema.optional(),
    RetryOptions: retryOptionsSchema.optional(),
    S3BackupMode: z.enum(["FailedDataOnly", "AllData"]).optional(),
    S3Update: s3DestinationUpdateSchema.optional(),
  })
  .describe("Update for an HTTP endpoint destination.");

const keyTypeSchema = z
  .enum(["AWS_OWNED_CMK", "CUSTOMER_MANAGED_CMK"])
  .describe("Type of the customer master key used for encryption.");

const deliveryStreamEncryptionConfigurationInputSchema = z
  .object({
    KeyARN: kmsKeyArnSchema.optional(),
    KeyType: keyTypeSchema,
  })
  .describe("CMK type and ARN used for server-side encryption.");

const kinesisStreamSourceConfigurationSchema = z
  .object({
    KinesisStreamARN: z
      .string()
      .min(1)
      .max(512)
      .describe("ARN of the source Kinesis data stream."),
    RoleARN: roleArnSchema,
  })
  .describe("Kinesis data stream used as the source of the delivery stream.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: FirehoseClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FirehoseClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: FirehoseClient) => Promise<unknown>;
}

let sharedClient: FirehoseClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FirehoseClient {
  if (sharedClient === null) {
    sharedClient = new FirehoseClient();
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
    handler: (input: unknown, client?: FirehoseClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateDeliveryStream",
    description:
      "Creates a Kinesis Data Firehose delivery stream with exactly one destination configuration.",
    method: "POST",
    path: targetPath("CreateDeliveryStream"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      DeliveryStreamType: deliveryStreamTypeSchema.optional(),
      KinesisStreamSourceConfiguration: kinesisStreamSourceConfigurationSchema.optional(),
      DeliveryStreamEncryptionConfigurationInput:
        deliveryStreamEncryptionConfigurationInputSchema.optional(),
      S3DestinationConfiguration: s3DestinationConfigurationSchema.optional(),
      ExtendedS3DestinationConfiguration: extendedS3ConfigurationSchema.optional(),
      RedshiftDestinationConfiguration: redshiftConfigurationSchema.optional(),
      ElasticsearchDestinationConfiguration: openSearchConfigurationSchema.optional(),
      AmazonopensearchserviceDestinationConfiguration: openSearchConfigurationSchema.optional(),
      SplunkDestinationConfiguration: splunkConfigurationSchema.optional(),
      HttpEndpointDestinationConfiguration: httpEndpointDestinationConfigurationSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createDeliveryStream(input as CreateDeliveryStreamInput),
  }),
  defineTool({
    name: "DeleteDeliveryStream",
    description: "Deletes a delivery stream and its data.",
    method: "POST",
    path: targetPath("DeleteDeliveryStream"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      AllowForceDelete: z
        .boolean()
        .optional()
        .describe("Deletes the stream even when the KMS grant cannot be retired."),
    }),
    handler: (input, client) =>
      client.deleteDeliveryStream(input as DeleteDeliveryStreamInput),
  }),
  defineTool({
    name: "DescribeDeliveryStream",
    description: "Describes the specified delivery stream, its status and destinations.",
    method: "POST",
    path: targetPath("DescribeDeliveryStream"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      Limit: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of destinations to return."),
      ExclusiveStartDestinationId: destinationIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDeliveryStream(input as DescribeDeliveryStreamInput),
  }),
  defineTool({
    name: "ListDeliveryStreams",
    description: "Lists delivery streams in alphabetical order of their names.",
    method: "POST",
    path: targetPath("ListDeliveryStreams"),
    inputSchema: z.object({
      Limit: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of delivery streams to list; default 10."),
      DeliveryStreamType: deliveryStreamTypeSchema.optional(),
      ExclusiveStartDeliveryStreamName: deliveryStreamNameSchema.optional(),
    }),
    handler: (input, client) => client.listDeliveryStreams(input as ListDeliveryStreamsInput),
  }),
  defineTool({
    name: "ListTagsForDeliveryStream",
    description: "Lists the tags for the specified delivery stream.",
    method: "POST",
    path: targetPath("ListTagsForDeliveryStream"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      ExclusiveStartTagKey: tagKeySchema.optional(),
      Limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Maximum number of tags to return."),
    }),
    handler: (input, client) =>
      client.listTagsForDeliveryStream(input as ListTagsForDeliveryStreamInput),
  }),
  defineTool({
    name: "PutRecord",
    description: "Writes a single data record into a delivery stream.",
    method: "POST",
    path: targetPath("PutRecord"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      Record: recordSchema,
    }),
    handler: (input, client) => client.putRecord(input as PutRecordInput),
  }),
  defineTool({
    name: "PutRecordBatch",
    description: "Writes multiple data records into a delivery stream in a single call.",
    method: "POST",
    path: targetPath("PutRecordBatch"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      Records: z
        .array(recordSchema)
        .min(1)
        .max(500)
        .describe("Records to write; at most 500 entries and 4 MB in total."),
    }),
    handler: (input, client) => client.putRecordBatch(input as PutRecordBatchInput),
  }),
  defineTool({
    name: "StartDeliveryStreamEncryption",
    description: "Enables server-side encryption for the delivery stream.",
    method: "POST",
    path: targetPath("StartDeliveryStreamEncryption"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      DeliveryStreamEncryptionConfigurationInput:
        deliveryStreamEncryptionConfigurationInputSchema.optional(),
    }),
    handler: (input, client) =>
      client.startDeliveryStreamEncryption(input as StartDeliveryStreamEncryptionInput),
  }),
  defineTool({
    name: "StopDeliveryStreamEncryption",
    description: "Disables server-side encryption for the delivery stream.",
    method: "POST",
    path: targetPath("StopDeliveryStreamEncryption"),
    inputSchema: z.object({ DeliveryStreamName: deliveryStreamNameSchema }),
    handler: (input, client) =>
      client.stopDeliveryStreamEncryption(input as StopDeliveryStreamEncryptionInput),
  }),
  defineTool({
    name: "TagDeliveryStream",
    description: "Adds or updates tags for the specified delivery stream.",
    method: "POST",
    path: targetPath("TagDeliveryStream"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.tagDeliveryStream(input as TagDeliveryStreamInput),
  }),
  defineTool({
    name: "UntagDeliveryStream",
    description: "Removes tags from the specified delivery stream.",
    method: "POST",
    path: targetPath("UntagDeliveryStream"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      TagKeys: tagKeyListSchema,
    }),
    handler: (input, client) => client.untagDeliveryStream(input as UntagDeliveryStreamInput),
  }),
  defineTool({
    name: "UpdateDestination",
    description:
      "Updates the destination of a delivery stream, guarded by the current version ID.",
    method: "POST",
    path: targetPath("UpdateDestination"),
    inputSchema: z.object({
      DeliveryStreamName: deliveryStreamNameSchema,
      CurrentDeliveryStreamVersionId: versionIdSchema,
      DestinationId: destinationIdSchema,
      S3DestinationUpdate: s3DestinationUpdateSchema.optional(),
      ExtendedS3DestinationUpdate: extendedS3UpdateSchema.optional(),
      RedshiftDestinationUpdate: redshiftUpdateSchema.optional(),
      ElasticsearchDestinationUpdate: openSearchUpdateSchema.optional(),
      AmazonopensearchserviceDestinationUpdate: openSearchUpdateSchema.optional(),
      SplunkDestinationUpdate: splunkUpdateSchema.optional(),
      HttpEndpointDestinationUpdate: httpEndpointDestinationUpdateSchema.optional(),
    }),
    handler: (input, client) => client.updateDestination(input as UpdateDestinationInput),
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
  client?: FirehoseClient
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
