/**
 * Semantic MCP server for the AWS Backup Storage API (2018-04-10).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BackupStorageClient,
  type DeleteObjectInput,
  type GetChunkInput,
  type GetObjectMetadataInput,
  type JsonObject,
  type ListChunksInput,
  type ListObjectsInput,
  type NotifyObjectCompleteInput,
  type PutChunkInput,
  type PutObjectInput,
  type StartObjectInput,
} from "./client";

const jobIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Backup or restore job identifier.");

const objectNameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Name of the object inside the backup.");

const objectTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque object token returned by the service.");

const chunkTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque chunk token returned by the service.");

const uploadIdSchema = z.string().min(1).max(1024).describe("Upload identifier for this upload.");

const payloadBlobSchema = z
  .string()
  .describe("Base64 encoded blob payload.");

const checksumSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Base64 encoded checksum of the uploaded content.");

const summaryAlgorithmSchema = z
  .literal("SUMMARY")
  .describe("Summary checksum algorithm; only SUMMARY is supported.");

const dataAlgorithmSchema = z
  .literal("SHA256")
  .describe("Data checksum algorithm; only SHA256 is supported.");

const maxResultsNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of items to return.");

const maxResultsStringSchema = z
  .string()
  .max(64)
  .optional()
  .describe("Pagination limit expressed as a string.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .optional()
  .describe("Opaque pagination token returned by a previous call.");

const metadataStringSchema = z
  .string()
  .regex(/^.{1,256}$/s)
  .optional()
  .describe("Optional metadata associated with an object; at most 256 bytes.");

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .optional()
  .describe("ISO-8601 date-time filter value.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BackupStorageClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: BackupStorageClient) => Promise<unknown>;
}

let sharedClient: BackupStorageClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BackupStorageClient {
  if (sharedClient === null) {
    sharedClient = new BackupStorageClient();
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
    handler: (input: unknown, client?: BackupStorageClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteObject",
    description: "Delete an object from the incremental base backup.",
    method: "DELETE",
    path: "/backup-jobs/{jobId}/object/{objectName}",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Backup job id for the in-progress backup."),
      objectName: objectNameSchema.describe("The name of the object to delete."),
    }),
    handler: (input, client) => client.deleteObject(input as DeleteObjectInput),
  }),
  defineTool({
    name: "StartObject",
    description: "Start an upload containing one or many chunks.",
    method: "PUT",
    path: "/backup-jobs/{jobId}/object/{objectName}",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Backup job id for the in-progress backup."),
      objectName: objectNameSchema.describe("Name for the object."),
      ThrowOnDuplicate: z
        .boolean()
        .optional()
        .describe("Throw an exception if the object name already exists."),
    }),
    handler: (input, client) => client.startObject(input as StartObjectInput),
  }),
  defineTool({
    name: "GetChunk",
    description: "Gets the specified object's chunk.",
    method: "GET",
    path: "/restore-jobs/{jobId}/chunk/{chunkToken}",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Storage job id."),
      chunkToken: chunkTokenSchema.describe("Chunk token."),
    }),
    handler: (input, client) => client.getChunk(input as GetChunkInput),
  }),
  defineTool({
    name: "GetObjectMetadata",
    description: "Get metadata associated with an object.",
    method: "GET",
    path: "/restore-jobs/{jobId}/object/{objectToken}/metadata",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Backup job id for the in-progress backup."),
      objectToken: objectTokenSchema.describe("Object token."),
    }),
    handler: (input, client) =>
      client.getObjectMetadata(input as GetObjectMetadataInput),
  }),
  defineTool({
    name: "ListChunks",
    description: "List chunks in a given object.",
    method: "GET",
    path: "/restore-jobs/{jobId}/chunks/{objectToken}/list",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Storage job id."),
      objectToken: objectTokenSchema.describe("Object token."),
      maxResults: maxResultsNumberSchema,
      nextToken: nextTokenSchema,
      MaxResults: maxResultsStringSchema,
      NextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.listChunks(input as ListChunksInput),
  }),
  defineTool({
    name: "ListObjects",
    description: "List all objects in a given backup.",
    method: "GET",
    path: "/restore-jobs/{jobId}/objects/list",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Storage job id."),
      startingObjectName: z
        .string()
        .max(1024)
        .optional()
        .describe("Starting object name; ignored when NextToken is set."),
      startingObjectPrefix: z
        .string()
        .max(1024)
        .optional()
        .describe("Starting object prefix; ignored when NextToken is set."),
      maxResults: maxResultsNumberSchema,
      nextToken: nextTokenSchema,
      createdBefore: timestampSchema.describe("Only objects created before this time."),
      createdAfter: timestampSchema.describe("Only objects created after this time."),
      MaxResults: maxResultsStringSchema,
      NextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.listObjects(input as ListObjectsInput),
  }),
  defineTool({
    name: "NotifyObjectComplete",
    description: "Complete an object upload with checksum verification.",
    method: "PUT",
    path: "/backup-jobs/{jobId}/object/{uploadId}/complete#checksum&checksum-algorithm",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Backup job id for the in-progress backup."),
      uploadId: uploadIdSchema.describe("Upload id for the in-progress upload."),
      checksum: checksumSchema.describe("Object checksum."),
      checksumAlgorithm: summaryAlgorithmSchema.describe("Checksum algorithm."),
      metadataString: metadataStringSchema,
      metadataBlobLength: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("The size of the metadata blob."),
      metadataChecksum: z
        .string()
        .max(256)
        .optional()
        .describe("Checksum of the metadata blob."),
      metadataChecksumAlgorithm: dataAlgorithmSchema
        .optional()
        .describe("Checksum algorithm of the metadata blob."),
      MetadataBlob: payloadBlobSchema
        .optional()
        .describe("Optional metadata associated with an object; maximum length is 4MB."),
    }),
    handler: (input, client) =>
      client.notifyObjectComplete(input as NotifyObjectCompleteInput),
  }),
  defineTool({
    name: "PutChunk",
    description: "Upload one chunk of an object.",
    method: "PUT",
    path: "/backup-jobs/{jobId}/chunk/{uploadId}/{chunkIndex}#length&checksum&checksum-algorithm",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Backup job id for the in-progress backup."),
      uploadId: uploadIdSchema.describe("Upload id for the in-progress upload."),
      chunkIndex: z
        .number()
        .int()
        .min(0)
        .describe("Describes this chunk's position relative to the other chunks."),
      length: z.number().int().min(0).describe("Data length."),
      checksum: checksumSchema.describe("Data checksum."),
      checksumAlgorithm: dataAlgorithmSchema.describe("Checksum algorithm."),
      Data: payloadBlobSchema.describe("Data to be uploaded."),
    }),
    handler: (input, client) => client.putChunk(input as PutChunkInput),
  }),
  defineTool({
    name: "PutObject",
    description:
      "Upload an object storing metadata string and inline chunk data in a single call.",
    method: "PUT",
    path: "/backup-jobs/{jobId}/object/{objectName}/put-object",
    inputSchema: z.object({
      jobId: jobIdSchema.describe("Backup job id for the in-progress backup."),
      objectName: objectNameSchema.describe("The name of the object to be uploaded."),
      metadataString: metadataStringSchema,
      length: z.number().int().min(0).optional().describe("Length of the inline chunk data."),
      checksum: z.string().max(256).optional().describe("Inline chunk checksum."),
      checksumAlgorithm: z
        .string()
        .max(64)
        .optional()
        .describe("Inline chunk checksum algorithm."),
      objectChecksum: z.string().max(256).optional().describe("Object checksum."),
      objectChecksumAlgorithm: summaryAlgorithmSchema
        .optional()
        .describe("Object checksum algorithm."),
      throwOnDuplicate: z
        .boolean()
        .optional()
        .describe("Throw an exception if the object name already exists."),
      InlineChunk: payloadBlobSchema
        .optional()
        .describe("Inline chunk data to be uploaded."),
    }),
    handler: (input, client) => client.putObject(input as PutObjectInput),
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
  client?: BackupStorageClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
