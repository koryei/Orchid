/**
 * Semantic MCP server for the Amazon Elastic Block Store (EBS) direct APIs
 * (2019-11-02).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  EbsClient,
  type ChecksumAlgorithm,
  type CompleteSnapshotResponse,
  type GetSnapshotBlockResponse,
  type JsonObject,
  type ListChangedBlocksResponse,
  type ListSnapshotBlocksResponse,
  type PutSnapshotBlockResponse,
  type StartSnapshotRequest,
  type StartSnapshotResponse,
} from "./client";

const snapshotIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^snap-[0-9a-f]+$/)
  .describe("ID of the snapshot, e.g. snap-0123456789abcdef0.");

const blockIndexSchema = z
  .number()
  .int()
  .min(0)
  .describe("Logical index of a 512 KiB block (logical offset / 524288).");

const blockTokenSchema = z
  .string()
  .max(256)
  .regex(/^[A-Za-z0-9+/=]+$/)
  .describe("Block token returned by ListChangedBlocks or ListSnapshotBlocks.");

const pageTokenSchema = z
  .string()
  .max(256)
  .regex(/^[A-Za-z0-9+/=]+$/)
  .optional()
  .describe("Pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(100)
  .max(10000)
  .optional()
  .describe("Maximum number of blocks to return (100-10000).");

const startingBlockIndexSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Block index the listing starts from; ignored when NextToken is given.");

const checksumSchema = z
  .string()
  .max(64)
  .regex(/^[A-Za-z0-9+/=]+$/)
  .describe("Base64 encoded SHA256 checksum.");

const checksumAlgorithmSchema = z
  .enum(["SHA256"])
  .optional()
  .describe("Checksum algorithm; only SHA256 is supported.");

const tagSchema = z
  .object({
    Key: z.string().optional().describe("Key of the tag."),
    Value: z.string().optional().describe("Value of the tag."),
  })
  .describe("One tag applied to a snapshot.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EbsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EbsClient) => Promise<unknown>;
}

let sharedClient: EbsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EbsClient {
  if (sharedClient === null) {
    sharedClient = new EbsClient();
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
    handler: (input: unknown, client?: EbsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CompleteSnapshot",
    description:
      "Seals and completes a snapshot after all required blocks have been written; the status becomes completed.",
    method: "POST",
    path: "/snapshots/completion/{snapshotId}#x-amz-ChangedBlocksCount",
    inputSchema: z.object({
      snapshotId: snapshotIdSchema,
      changedBlocksCount: z
        .number()
        .int()
        .min(0)
        .describe("Number of blocks written to the snapshot."),
      checksum: checksumSchema.optional().describe("Aggregated Base64 SHA256 checksum of written blocks."),
      checksumAlgorithm: checksumAlgorithmSchema,
      checksumAggregationMethod: z
        .enum(["LINEAR"])
        .optional()
        .describe("Method used to aggregate per-block checksums; only LINEAR is supported."),
    }),
    handler: (input, client): Promise<CompleteSnapshotResponse> => client.completeSnapshot(input),
  }),
  defineTool({
    name: "GetSnapshotBlock",
    description: "Returns the data stored in one block of an EBS snapshot.",
    method: "GET",
    path: "/snapshots/{snapshotId}/blocks/{blockIndex}#blockToken",
    inputSchema: z.object({
      snapshotId: snapshotIdSchema,
      blockIndex: blockIndexSchema,
      blockToken: blockTokenSchema,
    }),
    handler: (input, client): Promise<GetSnapshotBlockResponse> => client.getSnapshotBlock(input),
  }),
  defineTool({
    name: "ListChangedBlocks",
    description:
      "Returns information about the blocks that differ between two snapshots of the same volume/snapshot lineage.",
    method: "GET",
    path: "/snapshots/{secondSnapshotId}/changedblocks",
    inputSchema: z.object({
      secondSnapshotId: snapshotIdSchema.describe("ID of the second snapshot used for the comparison."),
      firstSnapshotId: snapshotIdSchema
        .optional()
        .describe("ID of the first snapshot; must be specified together with secondSnapshotId."),
      pageToken: pageTokenSchema,
      maxResults: maxResultsSchema,
      startingBlockIndex: startingBlockIndexSchema,
      MaxResults: z.string().optional().describe("Pagination limit as a string."),
      NextToken: z.string().optional().describe("Pagination token as a string."),
    }),
    handler: (input, client): Promise<ListChangedBlocksResponse> => client.listChangedBlocks(input),
  }),
  defineTool({
    name: "ListSnapshotBlocks",
    description: "Returns information about the blocks stored in an EBS snapshot.",
    method: "GET",
    path: "/snapshots/{snapshotId}/blocks",
    inputSchema: z.object({
      snapshotId: snapshotIdSchema,
      pageToken: pageTokenSchema,
      maxResults: maxResultsSchema,
      startingBlockIndex: startingBlockIndexSchema,
      MaxResults: z.string().optional().describe("Pagination limit as a string."),
      NextToken: z.string().optional().describe("Pagination token as a string."),
    }),
    handler: (input, client): Promise<ListSnapshotBlocksResponse> => client.listSnapshotBlocks(input),
  }),
  defineTool({
    name: "PutSnapshotBlock",
    description:
      "Writes one 512 KiB block of data to a pending snapshot, overwriting any existing data at that index.",
    method: "PUT",
    path: "/snapshots/{snapshotId}/blocks/{blockIndex}#x-amz-Data-Length&x-amz-Checksum&x-amz-Checksum-Algorithm",
    inputSchema: z.object({
      snapshotId: snapshotIdSchema,
      blockIndex: blockIndexSchema,
      dataLength: z.number().int().min(0).describe("Size of the block data in bytes (524288)."),
      checksum: checksumSchema.describe("Base64 SHA256 checksum of the block data."),
      checksumAlgorithm: checksumAlgorithmSchema,
      blockData: z.string().min(1).describe("Base64 encoded block data to write."),
      progress: z.number().int().min(0).max(100).optional().describe("Progress of the write, as a percentage."),
    }),
    handler: (input, client): Promise<PutSnapshotBlockResponse> => client.putSnapshotBlock(input),
  }),
  defineTool({
    name: "StartSnapshot",
    description: "Creates a new EBS snapshot that enters the pending state once the request completes.",
    method: "POST",
    path: "/snapshots",
    inputSchema: z.object({
      VolumeSize: z.number().int().min(1).describe("Size of the volume, in GiB (maximum 65536)."),
      ParentSnapshotId: snapshotIdSchema
        .optional()
        .describe("Parent snapshot ID; cannot be combined with Encrypted."),
      Tags: z.array(tagSchema).optional().describe("Tags to apply to the snapshot."),
      Description: z.string().max(255).optional().describe("Description for the snapshot."),
      ClientToken: z
        .string()
        .max(255)
        .regex(/^\S+$/)
        .optional()
        .describe("Idempotency token; retries with the same token return the original result."),
      Encrypted: z.boolean().optional().describe("Whether to encrypt the snapshot."),
      KmsKeyArn: z.string().max(2048).optional().describe("ARN of the KMS key used to encrypt the snapshot."),
      Timeout: z
        .number()
        .int()
        .min(10)
        .max(4320)
        .optional()
        .describe("Minutes before an inactive snapshot is cancelled (default 60)."),
    }),
    handler: (input, client): Promise<StartSnapshotResponse> =>
      client.startSnapshot(input as StartSnapshotRequest),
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
  client?: EbsClient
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

/** Checksum algorithm accepted by the block write tools. */
export type EbsChecksumAlgorithm = ChecksumAlgorithm;
