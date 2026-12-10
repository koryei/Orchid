/**
 * Semantic MCP server for Amazon DynamoDB Streams (API version 2012-08-10).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DynamoDbStreamsClient,
  TARGET_PATH,
  type DescribeStreamInput,
  type GetRecordsInput,
  type GetShardIteratorInput,
  type ListStreamsInput,
  type OperationId,
  type OperationInputs,
  type OperationOutputs,
} from "./client";

const streamArnSchema = z
  .string()
  .min(37)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) for the stream.");

const shardIdSchema = z
  .string()
  .min(28)
  .max(65)
  .describe("The system-generated identifier for a shard.");

const shardIteratorSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("A shard iterator retrieved from a previous GetShardIterator operation.");

const sequenceNumberSchema = z
  .string()
  .min(21)
  .max(40)
  .describe("The sequence number of a stream record in the shard.");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .describe("The maximum number of results to return.");

const tableNameSchema = z
  .string()
  .min(3)
  .max(255)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("The name of the DynamoDB table associated with the stream.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DynamoDbStreamsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DynamoDbStreamsClient) => Promise<unknown>;
}

let sharedClient: DynamoDbStreamsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DynamoDbStreamsClient {
  if (sharedClient === null) {
    sharedClient = new DynamoDbStreamsClient();
  }
  return sharedClient;
}

function defineTool<Id extends OperationId>(spec: {
  name: Id;
  description: string;
  inputSchema: z.ZodTypeAny;
}): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET_PATH}${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: DynamoDbStreamsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as OperationInputs[Id];
      const active = client ?? getSharedClient();
      const result: OperationOutputs[Id] = await active.call(spec.name, parsed);
      return result;
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeStream",
    description:
      "Returns information about a stream: its status, ARN, shards, sequence number ranges and the DynamoDB table it belongs to.",
    inputSchema: z.object({
      StreamArn: streamArnSchema,
      Limit: limitSchema
        .max(100)
        .describe("The maximum number of shard objects to return. The upper limit is 100.")
        .optional(),
      ExclusiveStartShardId: shardIdSchema
        .describe("The shard ID of the first item that this operation will evaluate.")
        .optional(),
    }),
  }),
  defineTool({
    name: "GetRecords",
    description:
      "Retrieves up to 1 MB or 1000 stream records from a shard starting at the given shard iterator, and returns the next iterator.",
    inputSchema: z.object({
      ShardIterator: shardIteratorSchema,
      Limit: limitSchema
        .max(1000)
        .describe("The maximum number of records to return from the shard. The upper limit is 1000.")
        .optional(),
    }),
  }),
  defineTool({
    name: "GetShardIterator",
    description:
      "Returns a shard iterator, positioned by sequence number or by TRIM_HORIZON/LATEST, used to read stream records from a shard.",
    inputSchema: z.object({
      StreamArn: streamArnSchema,
      ShardId: shardIdSchema.describe("The identifier of the shard the iterator is for."),
      ShardIteratorType: z
        .enum(["TRIM_HORIZON", "LATEST", "AT_SEQUENCE_NUMBER", "AFTER_SEQUENCE_NUMBER"])
        .describe(
          "Determines how the shard iterator starts reading: TRIM_HORIZON reads the oldest untrimmed record, LATEST reads just after the most recent record, AT_SEQUENCE_NUMBER starts exactly at a sequence number and AFTER_SEQUENCE_NUMBER starts right after one."
        ),
      SequenceNumber: sequenceNumberSchema
        .describe("The sequence number to start reading from, when a sequence-based type is used.")
        .optional(),
    }),
  }),
  defineTool({
    name: "ListStreams",
    description:
      "Returns an array of stream ARNs associated with the account and endpoint, optionally restricted to one table.",
    inputSchema: z.object({
      TableName: tableNameSchema
        .describe("If provided, only the streams associated with this table name are returned.")
        .optional(),
      Limit: limitSchema
        .max(100)
        .describe("The maximum number of streams to return. The upper limit is 100.")
        .optional(),
      ExclusiveStartStreamArn: streamArnSchema
        .describe("The ARN of the first item that this operation will evaluate.")
        .optional(),
    }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: DynamoDbStreamsClient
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

export type {
  DescribeStreamInput,
  GetRecordsInput,
  GetShardIteratorInput,
  ListStreamsInput,
};
