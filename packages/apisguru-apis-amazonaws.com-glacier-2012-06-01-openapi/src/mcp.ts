/**
 * Semantic MCP server for Amazon S3 Glacier (2012-06-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. Tool `method`/`path` pairs mirror the specification verbatim so
 * endpoint parity is verifiable mechanically.
 */
import { z } from "zod";
import { GlacierClient, PATHS, type JsonObject } from "./client";

const accountIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^-$|^\d{1,64}$/)
  .describe(
    "AWS account ID owning the vault, or a single hyphen to use the account ID of the signing credentials."
  );

const vaultNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9_.-]+$/)
  .describe("Name of the vault: 1-255 characters of a-z, A-Z, 0-9, underscore, hyphen or period.");

const uploadIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque multipart upload ID returned by InitiateMultipartPart.");

const archiveIdSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque archive ID returned when the archive was uploaded.");

const jobIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque job ID returned by InitiateJob.");

const lockIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Vault lock ID returned by InitiateVaultLock.");

const markerSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Opaque pagination marker from a previous response.");

const limitSchema = z
  .union([z.string(), z.number()])
  .optional()
  .describe("Maximum number of items to return in one page.");

const tagMapSchema = z
  .record(z.string(), z.string())
  .describe("Tags as a map of key to value; a value may be an empty string.");

const tagKeysSchema = z
  .array(z.string().min(1))
  .describe("Tag keys whose tags are removed from the vault.");

const policyStringSchema = z
  .string()
  .min(1)
  .describe("Policy document as a JSON string.");

const vaultLockPolicySchema = z
  .object({ Policy: policyStringSchema.optional() })
  .describe("Vault lock policy wrapper.");

const vaultAccessPolicySchema = z
  .object({ Policy: policyStringSchema.optional() })
  .describe("Vault access policy wrapper.");

const vaultNotificationConfigSchema = z
  .object({
    SNSTopic: z.string().min(1).optional().describe("Amazon SNS topic ARN to notify."),
    Events: z
      .array(z.string().min(1))
      .optional()
      .describe("Events such as ArchiveRetrievalCompleted or InventoryRetrievalCompleted."),
  })
  .describe("Vault notification configuration.");

const dataRetrievalPolicySchema = z
  .object({
    Rules: z
      .array(
        z.object({
          Strategy: z
            .string()
            .min(1)
            .optional()
            .describe("Retrieval strategy: BytesPerHour, FreeTier or None."),
          BytesPerHour: z
            .number()
            .int()
            .nonnegative()
            .optional()
            .describe("Maximum bytes retrievable per hour."),
        })
      )
      .optional()
      .describe("Policy rule list; currently at most one rule."),
  })
  .describe("Data retrieval policy.");

const jobParametersSchema = z
  .record(z.string(), z.unknown())
  .describe(
    "Job parameters such as { Type, ArchiveId, Format, Tier, Description, RetrievalByteRange }."
  );

const jobOutputBodySchema = z
  .record(z.string(), z.unknown())
  .describe("Arbitrary archive or inventory payload to upload.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: GlacierClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GlacierClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: GlacierClient) => Promise<unknown>;
}

let sharedClient: GlacierClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): GlacierClient {
  if (sharedClient === null) {
    sharedClient = new GlacierClient();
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
    handler: (input: unknown, client?: GlacierClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.run(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AbortMultipartUpload",
    description: "Aborts a multipart upload identified by its upload ID.",
    method: "DELETE",
    path: PATHS.multipartUpload,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      uploadId: uploadIdSchema,
    }),
    run: (input, client) => client.abortMultipartUpload(input),
  }),
  defineTool({
    name: "CompleteMultipartUpload",
    description: "Completes a multipart upload and assembles the archive from its parts.",
    method: "POST",
    path: PATHS.multipartUpload,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      uploadId: uploadIdSchema,
      body: jobOutputBodySchema.optional(),
    }),
    run: (input, client) => client.completeMultipartUpload(input),
  }),
  defineTool({
    name: "ListParts",
    description: "Lists the parts of an archive uploaded in a specific multipart upload.",
    method: "GET",
    path: PATHS.multipartUpload,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      uploadId: uploadIdSchema,
      marker: markerSchema,
      limit: limitSchema,
    }),
    run: (input, client) => client.listParts(input),
  }),
  defineTool({
    name: "UploadMultipartPart",
    description: "Uploads one part of an archive in a multipart upload.",
    method: "PUT",
    path: PATHS.multipartUpload,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      uploadId: uploadIdSchema,
      body: jobOutputBodySchema,
    }),
    run: (input, client) => client.uploadMultipartPart(input),
  }),
  defineTool({
    name: "AbortVaultLock",
    description: "Aborts the vault locking process while the vault lock is not locked.",
    method: "DELETE",
    path: PATHS.lockPolicy,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.abortVaultLock(input),
  }),
  defineTool({
    name: "GetVaultLock",
    description: "Retrieves the vault lock policy, state and lock dates of a vault.",
    method: "GET",
    path: PATHS.lockPolicy,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.getVaultLock(input),
  }),
  defineTool({
    name: "InitiateVaultLock",
    description: "Initiates the vault locking process and returns a lock ID.",
    method: "POST",
    path: PATHS.lockPolicy,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      policy: vaultLockPolicySchema.optional(),
    }),
    run: (input, client) => client.initiateVaultLock(input),
  }),
  defineTool({
    name: "AddTagsToVault",
    description: "Adds one or more tags to a vault, overwriting existing keys.",
    method: "POST",
    path: PATHS.tagsAdd,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      Tags: tagMapSchema,
    }),
    run: (input, client) => client.addTagsToVault(input),
  }),
  defineTool({
    name: "CompleteVaultLock",
    description: "Completes the vault locking process using the lock ID from initiation.",
    method: "POST",
    path: PATHS.lockPolicyLockId,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      lockId: lockIdSchema,
    }),
    run: (input, client) => client.completeVaultLock(input),
  }),
  defineTool({
    name: "CreateVault",
    description: "Creates a vault with the given name in the configured region.",
    method: "PUT",
    path: PATHS.vault,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.createVault(input),
  }),
  defineTool({
    name: "DeleteVault",
    description: "Deletes an empty vault that has no archives and no pending writes.",
    method: "DELETE",
    path: PATHS.vault,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.deleteVault(input),
  }),
  defineTool({
    name: "DescribeVault",
    description: "Returns the ARN, creation date, archive count and total size of a vault.",
    method: "GET",
    path: PATHS.vault,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.describeVault(input),
  }),
  defineTool({
    name: "DeleteArchive",
    description: "Deletes an archive from a vault; the operation is idempotent.",
    method: "DELETE",
    path: PATHS.archive,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      archiveId: archiveIdSchema,
    }),
    run: (input, client) => client.deleteArchive(input),
  }),
  defineTool({
    name: "DeleteVaultAccessPolicy",
    description: "Deletes the access policy associated with a vault.",
    method: "DELETE",
    path: PATHS.accessPolicy,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.deleteVaultAccessPolicy(input),
  }),
  defineTool({
    name: "GetVaultAccessPolicy",
    description: "Retrieves the access policy configured on a vault.",
    method: "GET",
    path: PATHS.accessPolicy,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.getVaultAccessPolicy(input),
  }),
  defineTool({
    name: "SetVaultAccessPolicy",
    description: "Configures an access policy for a vault, replacing any existing policy.",
    method: "PUT",
    path: PATHS.accessPolicy,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      policy: vaultAccessPolicySchema.optional(),
    }),
    run: (input, client) => client.setVaultAccessPolicy(input),
  }),
  defineTool({
    name: "DeleteVaultNotifications",
    description: "Deletes the notification configuration set for a vault.",
    method: "DELETE",
    path: PATHS.notifications,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.deleteVaultNotifications(input),
  }),
  defineTool({
    name: "GetVaultNotifications",
    description: "Retrieves the notification configuration of a vault.",
    method: "GET",
    path: PATHS.notifications,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.getVaultNotifications(input),
  }),
  defineTool({
    name: "SetVaultNotifications",
    description: "Configures Amazon SNS notifications for events on a vault.",
    method: "PUT",
    path: PATHS.notifications,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      vaultNotificationConfig: vaultNotificationConfigSchema.optional(),
    }),
    run: (input, client) => client.setVaultNotifications(input),
  }),
  defineTool({
    name: "DescribeJob",
    description: "Returns the status and details of a previously initiated job.",
    method: "GET",
    path: PATHS.job,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      jobId: jobIdSchema,
    }),
    run: (input, client) => client.describeJob(input),
  }),
  defineTool({
    name: "GetDataRetrievalPolicy",
    description: "Returns the current data retrieval policy for the account and region.",
    method: "GET",
    path: PATHS.dataRetrieval,
    inputSchema: z.object({ accountId: accountIdSchema }),
    run: (input, client) => client.getDataRetrievalPolicy(input),
  }),
  defineTool({
    name: "SetDataRetrievalPolicy",
    description: "Sets and enacts a data retrieval policy for the account and region.",
    method: "PUT",
    path: PATHS.dataRetrieval,
    inputSchema: z.object({
      accountId: accountIdSchema,
      Policy: dataRetrievalPolicySchema.optional(),
    }),
    run: (input, client) => client.setDataRetrievalPolicy(input),
  }),
  defineTool({
    name: "GetJobOutput",
    description: "Downloads the output of a job, optionally restricted to a byte range.",
    method: "GET",
    path: PATHS.jobOutput,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      jobId: jobIdSchema,
      range: z
        .string()
        .regex(/^bytes=\d+-\d+$/)
        .optional()
        .describe("Byte range to retrieve, e.g. bytes=0-1048575."),
    }),
    run: (input, client) => client.getJobOutput(input),
  }),
  defineTool({
    name: "InitiateJob",
    description: "Initiates a select, archive retrieval or inventory retrieval job.",
    method: "POST",
    path: PATHS.jobs,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      jobParameters: jobParametersSchema.optional(),
    }),
    run: (input, client) => client.initiateJob(input),
  }),
  defineTool({
    name: "ListJobs",
    description: "Lists in-progress and recently completed jobs for a vault.",
    method: "GET",
    path: PATHS.jobs,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      limit: limitSchema,
      marker: markerSchema,
      statuscode: z
        .enum(["InProgress", "Succeeded", "Failed"])
        .optional()
        .describe("Only return jobs with this status."),
      completed: z
        .union([z.boolean(), z.string()])
        .optional()
        .describe("Only return jobs that are completed (true) or not (false)."),
    }),
    run: (input, client) => client.listJobs(input),
  }),
  defineTool({
    name: "InitiateMultipartUpload",
    description: "Initiates a multipart upload and returns its upload ID.",
    method: "POST",
    path: PATHS.multipartUploads,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      partSize: z
        .union([z.string(), z.number()])
        .optional()
        .describe("Size in bytes of each part except the last; a megabyte times a power of two."),
      archiveDescription: z
        .string()
        .max(1024)
        .optional()
        .describe("Description of the archive being uploaded."),
    }),
    run: (input, client) => client.initiateMultipartUpload(input),
  }),
  defineTool({
    name: "ListMultipartUploads",
    description: "Lists in-progress multipart uploads for a vault.",
    method: "GET",
    path: PATHS.multipartUploads,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      marker: markerSchema,
      limit: limitSchema,
    }),
    run: (input, client) => client.listMultipartUploads(input),
  }),
  defineTool({
    name: "ListProvisionedCapacity",
    description: "Lists the provisioned capacity units for the account.",
    method: "GET",
    path: PATHS.provisionedCapacity,
    inputSchema: z.object({ accountId: accountIdSchema }),
    run: (input, client) => client.listProvisionedCapacity(input),
  }),
  defineTool({
    name: "PurchaseProvisionedCapacity",
    description: "Purchases a provisioned capacity unit for the account.",
    method: "POST",
    path: PATHS.provisionedCapacity,
    inputSchema: z.object({ accountId: accountIdSchema }),
    run: (input, client) => client.purchaseProvisionedCapacity(input),
  }),
  defineTool({
    name: "ListTagsForVault",
    description: "Lists all tags attached to a vault, possibly an empty map.",
    method: "GET",
    path: PATHS.tags,
    inputSchema: z.object({ accountId: accountIdSchema, vaultName: vaultNameSchema }),
    run: (input, client) => client.listTagsForVault(input),
  }),
  defineTool({
    name: "ListVaults",
    description: "Lists all vaults owned by the account, ASCII-sorted by name.",
    method: "GET",
    path: PATHS.vaults,
    inputSchema: z.object({
      accountId: accountIdSchema,
      marker: markerSchema,
      limit: limitSchema,
    }),
    run: (input, client) => client.listVaults(input),
  }),
  defineTool({
    name: "RemoveTagsFromVault",
    description: "Removes one or more tags from a vault; the operation is idempotent.",
    method: "POST",
    path: PATHS.tagsRemove,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      TagKeys: tagKeysSchema.optional(),
    }),
    run: (input, client) => client.removeTagsFromVault(input),
  }),
  defineTool({
    name: "UploadArchive",
    description: "Uploads an archive to a vault and returns its archive ID.",
    method: "POST",
    path: PATHS.archives,
    inputSchema: z.object({
      accountId: accountIdSchema,
      vaultName: vaultNameSchema,
      body: jobOutputBodySchema,
      archiveDescription: z
        .string()
        .max(1024)
        .optional()
        .describe("Printable ASCII description of up to 1,024 characters."),
      treeHash: z
        .string()
        .regex(/^[0-9a-f]{64}$/)
        .optional()
        .describe("Hex SHA256 tree hash of the uploaded data."),
    }),
    run: (input, client) => client.uploadArchive(input),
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
  client?: GlacierClient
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
