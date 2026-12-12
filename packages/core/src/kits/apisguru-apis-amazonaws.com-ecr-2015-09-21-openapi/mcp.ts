/**
 * Semantic MCP server for Amazon Elastic Container Registry (2015-09-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { JsonObject } from "./types";
import { operationPath, type OperationId } from "./operations";
import { EcrClient } from "./client";
import {
  arnSchema,
  encryptionConfigurationSchema,
  imageDigestSchema,
  imageFilterSchema,
  imageIdentifierListSchema,
  imageIdentifierSchema,
  imageScanningConfigurationSchema,
  imageTagSchema,
  layerDigestSchema,
  paginationShape,
  registryIdSchema,
  registryScanningRuleSchema,
  replicationConfigurationSchema,
  repositoryNameSchema,
  tagListSchema,
  uploadIdSchema,
} from "./schemas";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EcrClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EcrClient) => Promise<unknown>;
}

/** Declarative description of one tool: schema plus human summary. */
interface ToolRow {
  readonly operationId: OperationId;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

const registryAndRepository = {
  registryId: registryIdSchema.optional(),
  repositoryName: repositoryNameSchema,
};

const repositoryPolicyShape = {
  ...registryAndRepository,
  policyText: z.string().max(10240),
};

/** One row per OpenAPI operation, in specification order. */
const TOOL_ROWS: readonly ToolRow[] = [
  {
    operationId: "BatchCheckLayerAvailability",
    description: "Checks the availability of one or more image layers in a repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      layerDigests: z.array(layerDigestSchema).min(1).max(100),
    }),
  },
  {
    operationId: "BatchDeleteImage",
    description: "Deletes a list of specified images within a repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageIds: imageIdentifierListSchema,
    }),
  },
  {
    operationId: "BatchGetImage",
    description: "Gets detailed information for images specified by tag or digest.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageIds: imageIdentifierListSchema,
      acceptedMediaTypes: z
        .array(z.string())
        .min(1)
        .max(100)
        .optional()
        .describe("Accepted manifest media types."),
    }),
  },
  {
    operationId: "BatchGetRepositoryScanningConfiguration",
    description: "Gets the scanning configuration for one or more repositories.",
    inputSchema: z.object({ repositoryNames: z.array(repositoryNameSchema).min(1).max(25) }),
  },
  {
    operationId: "CompleteLayerUpload",
    description: "Informs Amazon ECR that an image layer upload has completed.",
    inputSchema: z.object({
      ...registryAndRepository,
      uploadId: uploadIdSchema,
      layerDigests: z.array(layerDigestSchema).min(1).max(100),
    }),
  },
  {
    operationId: "CreatePullThroughCacheRule",
    description: "Creates a pull through cache rule for an upstream public registry.",
    inputSchema: z.object({
      ecrRepositoryPrefix: z.string().min(2).max(20),
      upstreamRegistryUrl: z.string().min(1),
      registryId: registryIdSchema.optional(),
    }),
  },
  {
    operationId: "CreateRepository",
    description: "Creates a repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      tags: tagListSchema.optional(),
      imageTagMutability: z.enum(["MUTABLE", "IMMUTABLE"]).optional(),
      imageScanningConfiguration: imageScanningConfigurationSchema.optional(),
      encryptionConfiguration: encryptionConfigurationSchema.optional(),
    }),
  },
  {
    operationId: "DeleteLifecyclePolicy",
    description: "Deletes the lifecycle policy associated with the specified repository.",
    inputSchema: z.object({ ...registryAndRepository }),
  },
  {
    operationId: "DeletePullThroughCacheRule",
    description: "Deletes a pull through cache rule.",
    inputSchema: z.object({
      ecrRepositoryPrefix: z.string().min(2).max(20),
      registryId: registryIdSchema.optional(),
    }),
  },
  {
    operationId: "DeleteRegistryPolicy",
    description: "Deletes the registry permissions policy.",
    inputSchema: emptyInputSchema,
  },
  {
    operationId: "DeleteRepository",
    description: "Deletes a repository, optionally forcing deletion of its images.",
    inputSchema: z.object({
      ...registryAndRepository,
      force: z.boolean().optional().describe("Delete the repository even if it contains images."),
    }),
  },
  {
    operationId: "DeleteRepositoryPolicy",
    description: "Deletes the repository policy associated with the specified repository.",
    inputSchema: z.object({ ...registryAndRepository }),
  },
  {
    operationId: "DescribeImageReplicationStatus",
    description: "Returns the replication status for a specified image.",
    inputSchema: z.object({
      repositoryName: repositoryNameSchema,
      imageId: imageIdentifierSchema,
      registryId: registryIdSchema.optional(),
    }),
  },
  {
    operationId: "DescribeImageScanFindings",
    description: "Returns the scan findings for the specified image.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageId: imageIdentifierSchema,
      ...paginationShape,
    }),
  },
  {
    operationId: "DescribeImages",
    description: "Returns metadata about the images in a repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageIds: imageIdentifierListSchema.optional(),
      filter: imageFilterSchema.optional(),
      ...paginationShape,
    }),
  },
  {
    operationId: "DescribePullThroughCacheRules",
    description: "Returns the pull through cache rules for a registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      ecrRepositoryPrefixes: z.array(z.string()).min(1).max(100).optional(),
      ...paginationShape,
    }),
  },
  {
    operationId: "DescribeRegistry",
    description: "Describes the settings for a registry, including replication.",
    inputSchema: emptyInputSchema,
  },
  {
    operationId: "DescribeRepositories",
    description: "Describes image repositories in a registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryNames: z.array(repositoryNameSchema).min(1).max(100).optional(),
      ...paginationShape,
    }),
  },
  {
    operationId: "GetAuthorizationToken",
    description: "Retrieves an authorization token usable against any ECR registry.",
    inputSchema: z.object({
      registryIds: z.array(registryIdSchema).min(1).max(10).optional(),
    }),
  },
  {
    operationId: "GetDownloadUrlForLayer",
    description: "Retrieves the pre-signed Amazon S3 download URL of an image layer.",
    inputSchema: z.object({ ...registryAndRepository, layerDigest: layerDigestSchema }),
  },
  {
    operationId: "GetLifecyclePolicy",
    description: "Retrieves the lifecycle policy for the specified repository.",
    inputSchema: z.object({ ...registryAndRepository }),
  },
  {
    operationId: "GetLifecyclePolicyPreview",
    description: "Retrieves the results of the lifecycle policy preview request.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageIds: imageIdentifierListSchema.optional(),
      filter: imageFilterSchema.optional(),
      ...paginationShape,
    }),
  },
  {
    operationId: "GetRegistryPolicy",
    description: "Retrieves the permissions policy for a registry.",
    inputSchema: emptyInputSchema,
  },
  {
    operationId: "GetRegistryScanningConfiguration",
    description: "Retrieves the scanning configuration for a registry.",
    inputSchema: emptyInputSchema,
  },
  {
    operationId: "GetRepositoryPolicy",
    description: "Retrieves the repository policy for the specified repository.",
    inputSchema: z.object({ ...registryAndRepository }),
  },
  {
    operationId: "InitiateLayerUpload",
    description: "Notifies Amazon ECR that you intend to upload an image layer.",
    inputSchema: z.object({ ...registryAndRepository }),
  },
  {
    operationId: "ListImages",
    description: "Lists all the image IDs for the specified repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      filter: imageFilterSchema.optional(),
      ...paginationShape,
    }),
  },
  {
    operationId: "ListTagsForResource",
    description: "Lists the tags for an Amazon ECR resource.",
    inputSchema: z.object({ resourceArn: arnSchema }),
  },
  {
    operationId: "PutImage",
    description: "Creates or updates the image manifest and tags associated with an image.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageManifest: z.string().min(1).max(4194304),
      imageManifestMediaType: z.string().optional(),
      imageTag: imageTagSchema.optional(),
      imageDigest: imageDigestSchema.optional(),
    }),
  },
  {
    operationId: "PutImageScanningConfiguration",
    description: "Updates the image scanning configuration for the specified repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageScanningConfiguration: imageScanningConfigurationSchema,
    }),
  },
  {
    operationId: "PutImageTagMutability",
    description: "Updates the image tag mutability settings for the specified repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      imageTagMutability: z.enum(["MUTABLE", "IMMUTABLE"]),
    }),
  },
  {
    operationId: "PutLifecyclePolicy",
    description: "Creates or updates the lifecycle policy for the specified repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      lifecyclePolicyText: z.string().min(100).max(30720),
    }),
  },
  {
    operationId: "PutRegistryPolicy",
    description: "Creates or updates the permissions policy for your registry.",
    inputSchema: z.object({ policyText: z.string().max(10240) }),
  },
  {
    operationId: "PutRegistryScanningConfiguration",
    description: "Creates or updates the scanning configuration for your private registry.",
    inputSchema: z.object({
      scanType: z.enum(["BASIC", "ENHANCED"]).optional(),
      rules: z.array(registryScanningRuleSchema).max(2).optional(),
    }),
  },
  {
    operationId: "PutReplicationConfiguration",
    description: "Creates or updates the replication configuration for a registry.",
    inputSchema: z.object({ replicationConfiguration: replicationConfigurationSchema }),
  },
  {
    operationId: "SetRepositoryPolicy",
    description: "Applies a repository policy to the specified repository.",
    inputSchema: z.object({ ...repositoryPolicyShape, force: z.boolean().optional() }),
  },
  {
    operationId: "StartImageScan",
    description: "Starts an image vulnerability scan.",
    inputSchema: z.object({ ...registryAndRepository, imageId: imageIdentifierSchema }),
  },
  {
    operationId: "StartLifecyclePolicyPreview",
    description: "Starts a preview of a lifecycle policy for the specified repository.",
    inputSchema: z.object({
      ...registryAndRepository,
      lifecyclePolicyText: z.string().min(100).max(30720).optional(),
    }),
  },
  {
    operationId: "TagResource",
    description: "Adds specified tags to a resource with the specified ARN.",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagListSchema }),
  },
  {
    operationId: "UntagResource",
    description: "Deletes specified tags from a resource.",
    inputSchema: z.object({ resourceArn: arnSchema, tagKeys: z.array(z.string()) }),
  },
  {
    operationId: "UploadLayerPart",
    description: "Uploads an image layer part to Amazon ECR.",
    inputSchema: z.object({
      ...registryAndRepository,
      uploadId: uploadIdSchema,
      partFirstByte: z.number().int().min(0),
      partLastByte: z.number().int().min(0),
      layerPartBlob: z.string().min(0).max(20971520),
    }),
  },
];

let sharedClient: EcrClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EcrClient {
  if (sharedClient === null) {
    sharedClient = new EcrClient();
  }
  return sharedClient;
}

function defineTool(row: ToolRow): McpTool {
  const path = operationPath(row.operationId);
  return {
    name: row.operationId,
    description: row.description,
    method: "POST",
    path,
    inputSchema: row.inputSchema,
    handler: (input: unknown, client?: EcrClient): Promise<unknown> => {
      const parsed = row.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(row.operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_ROWS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: EcrClient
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
