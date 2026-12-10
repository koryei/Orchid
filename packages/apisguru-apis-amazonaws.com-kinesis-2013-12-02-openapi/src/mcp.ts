/**
 * Semantic MCP server for Amazon Kinesis Data Streams (2013-12-02).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  KinesisClient,
  SERVICE_TARGET_PREFIX,
  type AddTagsToStreamInput,
  type CreateStreamInput,
  type DecreaseStreamRetentionPeriodInput,
  type DeleteStreamInput,
  type DeregisterStreamConsumerInput,
  type DescribeLimitsInput,
  type DescribeStreamConsumerInput,
  type DescribeStreamInput,
  type DescribeStreamSummaryInput,
  type EnhancedMonitoringInput,
  type GetRecordsInput,
  type GetShardIteratorInput,
  type IncreaseStreamRetentionPeriodInput,
  type JsonObject,
  type ListShardsInput,
  type ListStreamConsumersInput,
  type ListStreamsInput,
  type ListTagsForStreamInput,
  type MergeShardsInput,
  type PutRecordInput,
  type PutRecordsInput,
  type RegisterStreamConsumerInput,
  type RemoveTagsFromStreamInput,
  type SplitShardInput,
  type StartStreamEncryptionInput,
  type StopStreamEncryptionInput,
  type UpdateShardCountInput,
  type UpdateStreamModeInput,
} from "./client";

const streamNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Name of the Kinesis data stream.");

const streamArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:aws.*:kinesis:.*:\d{12}:stream\/\S+$/)
  .describe(
    "Amazon Resource Name of the stream, e.g. arn:aws:kinesis:us-east-1:123456789012:stream/my-stream."
  );

const shardIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe('Shard identifier, e.g. "shardId-000000000000".');

const shardIteratorSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Opaque shard iterator returned by GetShardIterator or GetRecords.");

const sequenceNumberSchema = z
  .string()
  .regex(/^0$|^[1-9]\d{0,128}$/)
  .describe("Monotonically increasing record sequence number.");

const hashKeySchema = z
  .string()
  .regex(/^0$|^[1-9]\d{0,38}$/)
  .describe("Hash key value expressed as a decimal string.");

const dataSchema = z
  .string()
  .max(1048576)
  .describe("Record payload, base64-encoded when the blob is serialized.");

const partitionKeySchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Partition key used to map the record to a shard via an MD5 hash.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1048576)
  .describe("Opaque pagination token returned by a previous call.");

const timestampSchema = z
  .string()
  .describe("ISO-8601 timestamp, e.g. 2016-04-04T19:58:46.480-00:00.");

const tagKeySchema = z.string().min(1).max(128).describe("Key of a stream tag.");
const tagValueSchema = z.string().max(256).describe("Value of a stream tag.");

const tagMapSchema = z
  .record(tagKeySchema, tagValueSchema)
  .describe("Up to 10 key-value pairs used to create the tags.");

const tagKeyListSchema = z
  .array(tagKeySchema)
  .min(1)
  .max(50)
  .describe("Keys of the tags to remove from the stream.");

const metricsNameSchema = z
  .enum([
    "IncomingBytes",
    "IncomingRecords",
    "OutgoingBytes",
    "OutgoingRecords",
    "WriteProvisionedThroughputExceeded",
    "ReadProvisionedThroughputExceeded",
    "IteratorAgeMilliseconds",
    "ALL",
  ])
  .describe("Shard-level CloudWatch metric; ALL covers every metric.");

const metricsNameListSchema = z
  .array(metricsNameSchema)
  .min(1)
  .max(7)
  .describe("Shard-level metrics to enable or disable.");

const streamModeSchema = z
  .enum(["PROVISIONED", "ON_DEMAND"])
  .describe("Capacity mode of the data stream.");

const streamModeDetailsSchema = z
  .object({ StreamMode: streamModeSchema })
  .describe("Capacity mode configuration of a data stream.");

const encryptionTypeSchema = z
  .enum(["NONE", "KMS"])
  .describe("Server-side encryption type; KMS is the only encrypting option.");

const keyIdSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe('KMS key id, ARN or alias, e.g. "alias/aws/kinesis".');

const shardIteratorTypeSchema = z
  .enum(["AT_SEQUENCE_NUMBER", "AFTER_SEQUENCE_NUMBER", "TRIM_HORIZON", "LATEST", "AT_TIMESTAMP"])
  .describe("How the shard iterator positions itself in the shard.");

const shardFilterSchema = z
  .object({
    Type: z
      .enum([
        "AFTER_SHARD_ID",
        "AT_TRIM_HORIZON",
        "FROM_TRIM_HORIZON",
        "AT_LATEST",
        "AT_TIMESTAMP",
        "FROM_TIMESTAMP",
      ])
      .describe("Shard filter type."),
    ShardId: shardIdSchema.optional().describe("Exclusive start shard id for AFTER_SHARD_ID."),
    Timestamp: timestampSchema
      .optional()
      .describe("Timestamp used by AT_TIMESTAMP and FROM_TIMESTAMP."),
  })
  .describe("Filter applied to the ListShards response.");

const streamNameOrArnShape = {
  StreamName: streamNameSchema.optional().describe("Name of the stream."),
  StreamARN: streamArnSchema.optional().describe("ARN of the stream."),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KinesisClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KinesisClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: KinesisClient) => Promise<unknown>;
}

let sharedClient: KinesisClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KinesisClient {
  if (sharedClient === null) {
    sharedClient = new KinesisClient();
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
    handler: (input: unknown, client?: KinesisClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddTagsToStream",
    description: "Adds or updates tags for the specified Kinesis data stream.",
    method: "POST",
    path: targetPath("AddTagsToStream"),
    inputSchema: z.object({ Tags: tagMapSchema, ...streamNameOrArnShape }),
    handler: (input, client) => client.addTagsToStream(input as AddTagsToStreamInput),
  }),
  defineTool({
    name: "CreateStream",
    description: "Creates a Kinesis data stream in provisioned or on-demand mode.",
    method: "POST",
    path: targetPath("CreateStream"),
    inputSchema: z.object({
      StreamName: streamNameSchema,
      ShardCount: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Number of shards for the stream in provisioned mode."),
      StreamModeDetails: streamModeDetailsSchema.optional(),
    }),
    handler: (input, client) => client.createStream(input as CreateStreamInput),
  }),
  defineTool({
    name: "DecreaseStreamRetentionPeriod",
    description: "Decreases the stream retention period; the minimum is 24 hours.",
    method: "POST",
    path: targetPath("DecreaseStreamRetentionPeriod"),
    inputSchema: z.object({
      RetentionPeriodHours: z
        .number()
        .int()
        .min(24)
        .describe("New retention period in hours; must be less than the current one."),
      ...streamNameOrArnShape,
    }),
    handler: (input, client) =>
      client.decreaseStreamRetentionPeriod(input as DecreaseStreamRetentionPeriodInput),
  }),
  defineTool({
    name: "DeleteStream",
    description: "Deletes a Kinesis data stream and all its shards and data.",
    method: "POST",
    path: targetPath("DeleteStream"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      EnforceConsumerDeletion: z
        .boolean()
        .optional()
        .describe("Delete registered consumers together with the stream."),
    }),
    handler: (input, client) => client.deleteStream(input as DeleteStreamInput),
  }),
  defineTool({
    name: "DeregisterStreamConsumer",
    description: "Deregisters an enhanced fan-out consumer from a data stream.",
    method: "POST",
    path: targetPath("DeregisterStreamConsumer"),
    inputSchema: z.object({
      StreamARN: streamArnSchema.optional(),
      ConsumerName: z.string().min(1).max(128).optional().describe("Name given to the consumer."),
      ConsumerARN: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("ARN returned when the consumer was registered."),
    }),
    handler: (input, client) =>
      client.deregisterStreamConsumer(input as DeregisterStreamConsumerInput),
  }),
  defineTool({
    name: "DescribeLimits",
    description: "Describes the shard limits and usage for the account.",
    method: "POST",
    path: targetPath("DescribeLimits"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.describeLimits({} as DescribeLimitsInput),
  }),
  defineTool({
    name: "DescribeStream",
    description: "Describes the specified Kinesis data stream including its shard map.",
    method: "POST",
    path: targetPath("DescribeStream"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      Limit: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of shards to return; defaults to 100."),
      ExclusiveStartShardId: shardIdSchema.optional().describe("Shard ID to start with."),
    }),
    handler: (input, client) => client.describeStream(input as DescribeStreamInput),
  }),
  defineTool({
    name: "DescribeStreamConsumer",
    description: "Describes a registered enhanced fan-out consumer.",
    method: "POST",
    path: targetPath("DescribeStreamConsumer"),
    inputSchema: z.object({
      StreamARN: streamArnSchema.optional(),
      ConsumerName: z.string().min(1).max(128).optional().describe("Name given to the consumer."),
      ConsumerARN: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("ARN returned when the consumer was registered."),
    }),
    handler: (input, client) =>
      client.describeStreamConsumer(input as DescribeStreamConsumerInput),
  }),
  defineTool({
    name: "DescribeStreamSummary",
    description: "Summarizes a Kinesis data stream without the shard list.",
    method: "POST",
    path: targetPath("DescribeStreamSummary"),
    inputSchema: z.object(streamNameOrArnShape),
    handler: (input, client) =>
      client.describeStreamSummary(input as DescribeStreamSummaryInput),
  }),
  defineTool({
    name: "DisableEnhancedMonitoring",
    description: "Disables enhanced shard-level monitoring metrics for the stream.",
    method: "POST",
    path: targetPath("DisableEnhancedMonitoring"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      ShardLevelMetrics: metricsNameListSchema,
    }),
    handler: (input, client) =>
      client.disableEnhancedMonitoring(input as EnhancedMonitoringInput),
  }),
  defineTool({
    name: "EnableEnhancedMonitoring",
    description: "Enables enhanced shard-level monitoring metrics for the stream.",
    method: "POST",
    path: targetPath("EnableEnhancedMonitoring"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      ShardLevelMetrics: metricsNameListSchema,
    }),
    handler: (input, client) =>
      client.enableEnhancedMonitoring(input as EnhancedMonitoringInput),
  }),
  defineTool({
    name: "GetRecords",
    description: "Gets data records from a Kinesis data stream shard.",
    method: "POST",
    path: targetPath("GetRecords"),
    inputSchema: z.object({
      ShardIterator: shardIteratorSchema,
      Limit: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of records to return; defaults to 10000."),
      StreamARN: streamArnSchema.optional(),
    }),
    handler: (input, client) => client.getRecords(input as GetRecordsInput),
  }),
  defineTool({
    name: "GetShardIterator",
    description: "Gets a shard iterator positioned according to the requested type.",
    method: "POST",
    path: targetPath("GetShardIterator"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      ShardId: shardIdSchema,
      ShardIteratorType: shardIteratorTypeSchema,
      StartingSequenceNumber: sequenceNumberSchema
        .optional()
        .describe("Sequence number used by AT_SEQUENCE_NUMBER and AFTER_SEQUENCE_NUMBER."),
      Timestamp: timestampSchema.optional().describe("Timestamp used by AT_TIMESTAMP."),
    }),
    handler: (input, client) => client.getShardIterator(input as GetShardIteratorInput),
  }),
  defineTool({
    name: "IncreaseStreamRetentionPeriod",
    description: "Increases the stream retention period; the maximum is 8760 hours.",
    method: "POST",
    path: targetPath("IncreaseStreamRetentionPeriod"),
    inputSchema: z.object({
      RetentionPeriodHours: z
        .number()
        .int()
        .min(24)
        .max(8760)
        .describe("New retention period in hours; must exceed the current one."),
      ...streamNameOrArnShape,
    }),
    handler: (input, client) =>
      client.increaseStreamRetentionPeriod(input as IncreaseStreamRetentionPeriodInput),
  }),
  defineTool({
    name: "ListShards",
    description: "Lists the shards in a stream with information about each shard.",
    method: "POST",
    path: targetPath("ListShards"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      NextToken: nextTokenSchema.optional(),
      ExclusiveStartShardId: shardIdSchema.optional(),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of shards to return; defaults to 1000."),
      StreamCreationTimestamp: timestampSchema
        .optional()
        .describe("Disambiguates streams sharing the same name."),
      ShardFilter: shardFilterSchema.optional(),
    }),
    handler: (input, client) => client.listShards(input as ListShardsInput),
  }),
  defineTool({
    name: "ListStreamConsumers",
    description: "Lists the enhanced fan-out consumers registered to a stream.",
    method: "POST",
    path: targetPath("ListStreamConsumers"),
    inputSchema: z.object({
      StreamARN: streamArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of consumers to return; defaults to 100."),
      StreamCreationTimestamp: timestampSchema.optional(),
    }),
    handler: (input, client) =>
      client.listStreamConsumers(input as ListStreamConsumersInput),
  }),
  defineTool({
    name: "ListStreams",
    description: "Lists the Kinesis data streams owned by the account.",
    method: "POST",
    path: targetPath("ListStreams"),
    inputSchema: z.object({
      Limit: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .optional()
        .describe("Maximum number of streams to list; defaults to 100."),
      ExclusiveStartStreamName: streamNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listStreams(input as ListStreamsInput),
  }),
  defineTool({
    name: "ListTagsForStream",
    description: "Lists the tags associated with a Kinesis data stream.",
    method: "POST",
    path: targetPath("ListTagsForStream"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      ExclusiveStartTagKey: tagKeySchema
        .optional()
        .describe("Lists tags that occur after this key."),
      Limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("Maximum number of tags to return."),
    }),
    handler: (input, client) => client.listTagsForStream(input as ListTagsForStreamInput),
  }),
  defineTool({
    name: "MergeShards",
    description: "Merges two adjacent shards in a Kinesis data stream.",
    method: "POST",
    path: targetPath("MergeShards"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      ShardToMerge: shardIdSchema.describe("Shard to combine with the adjacent shard."),
      AdjacentShardToMerge: shardIdSchema.describe("Adjacent shard to merge with."),
    }),
    handler: (input, client) => client.mergeShards(input as MergeShardsInput),
  }),
  defineTool({
    name: "PutRecord",
    description: "Writes a single data record into a Kinesis data stream.",
    method: "POST",
    path: targetPath("PutRecord"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      Data: dataSchema,
      PartitionKey: partitionKeySchema,
      ExplicitHashKey: hashKeySchema
        .optional()
        .describe("Overrides the partition key hash to target a shard."),
      SequenceNumberForOrdering: sequenceNumberSchema
        .optional()
        .describe("Guarantees strictly increasing sequence numbers for serial writes."),
    }),
    handler: (input, client) => client.putRecord(input as PutRecordInput),
  }),
  defineTool({
    name: "PutRecords",
    description: "Writes multiple data records into a Kinesis data stream in one call.",
    method: "POST",
    path: targetPath("PutRecords"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      Records: z
        .array(
          z.object({
            Data: dataSchema,
            ExplicitHashKey: hashKeySchema.optional(),
            PartitionKey: partitionKeySchema,
          })
        )
        .min(1)
        .max(500)
        .describe("Records associated with the request; at most 500 entries."),
    }),
    handler: (input, client) => client.putRecords(input as PutRecordsInput),
  }),
  defineTool({
    name: "RegisterStreamConsumer",
    description: "Registers an enhanced fan-out consumer with a Kinesis data stream.",
    method: "POST",
    path: targetPath("RegisterStreamConsumer"),
    inputSchema: z.object({
      StreamARN: streamArnSchema,
      ConsumerName: z
        .string()
        .min(1)
        .max(128)
        .regex(/^[a-zA-Z0-9_.-]+$/)
        .describe("Unique name of the consumer within the stream."),
    }),
    handler: (input, client) =>
      client.registerStreamConsumer(input as RegisterStreamConsumerInput),
  }),
  defineTool({
    name: "RemoveTagsFromStream",
    description: "Removes tags from the specified Kinesis data stream.",
    method: "POST",
    path: targetPath("RemoveTagsFromStream"),
    inputSchema: z.object({ TagKeys: tagKeyListSchema, ...streamNameOrArnShape }),
    handler: (input, client) => client.removeTagsFromStream(input as RemoveTagsFromStreamInput),
  }),
  defineTool({
    name: "SplitShard",
    description: "Splits a shard into two new shards in the Kinesis data stream.",
    method: "POST",
    path: targetPath("SplitShard"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      ShardToSplit: shardIdSchema.describe("Shard to split."),
      NewStartingHashKey: hashKeySchema.describe(
        "Starting hash key of one of the child shards created by the split."
      ),
    }),
    handler: (input, client) => client.splitShard(input as SplitShardInput),
  }),
  defineTool({
    name: "StartStreamEncryption",
    description: "Enables or updates server-side encryption with a KMS key.",
    method: "POST",
    path: targetPath("StartStreamEncryption"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      EncryptionType: encryptionTypeSchema,
      KeyId: keyIdSchema,
    }),
    handler: (input, client) => client.startStreamEncryption(input as StartStreamEncryptionInput),
  }),
  defineTool({
    name: "StopStreamEncryption",
    description: "Disables server-side encryption for a Kinesis data stream.",
    method: "POST",
    path: targetPath("StopStreamEncryption"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      EncryptionType: encryptionTypeSchema,
      KeyId: keyIdSchema,
    }),
    handler: (input, client) => client.stopStreamEncryption(input as StopStreamEncryptionInput),
  }),
  defineTool({
    name: "UpdateShardCount",
    description: "Updates the shard count of a stream using uniform scaling.",
    method: "POST",
    path: targetPath("UpdateShardCount"),
    inputSchema: z.object({
      ...streamNameOrArnShape,
      TargetShardCount: z.number().int().min(1).describe("New number of shards."),
      ScalingType: z.enum(["UNIFORM_SCALING"]).describe("Scaling type; uniform creates equal shards."),
    }),
    handler: (input, client) => client.updateShardCount(input as UpdateShardCountInput),
  }),
  defineTool({
    name: "UpdateStreamMode",
    description: "Updates the capacity mode of a data stream.",
    method: "POST",
    path: targetPath("UpdateStreamMode"),
    inputSchema: z.object({
      StreamARN: streamArnSchema,
      StreamModeDetails: streamModeDetailsSchema,
    }),
    handler: (input, client) => client.updateStreamMode(input as UpdateStreamModeInput),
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
  client?: KinesisClient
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
