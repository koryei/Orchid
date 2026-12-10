/**
 * Semantic MCP server for Amazon Elastic Container Registry (2015-09-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EcrClient,
  SERVICE_TARGET_PREFIX,
  type BatchCheckLayerAvailabilityRequest,
  type BatchDeleteImageRequest,
  type BatchGetImageRequest,
  type BatchGetRepositoryScanningConfigurationRequest,
  type CompleteLayerUploadRequest,
  type CreatePullThroughCacheRuleRequest,
  type CreateRepositoryRequest,
  type DeleteLifecyclePolicyRequest,
  type DeletePullThroughCacheRuleRequest,
  type DeleteRepositoryPolicyRequest,
  type DeleteRepositoryRequest,
  type DescribeImageReplicationStatusRequest,
  type DescribeImageScanFindingsRequest,
  type DescribeImagesRequest,
  type DescribePullThroughCacheRulesRequest,
  type DescribeRepositoriesRequest,
  type GetAuthorizationTokenRequest,
  type GetDownloadUrlForLayerRequest,
  type GetLifecyclePolicyPreviewRequest,
  type GetLifecyclePolicyRequest,
  type GetRepositoryPolicyRequest,
  type InitiateLayerUploadRequest,
  type JsonObject,
  type ListImagesRequest,
  type ListTagsForResourceRequest,
  type PutImageRequest,
  type PutImageScanningConfigurationRequest,
  type PutImageTagMutabilityRequest,
  type PutLifecyclePolicyRequest,
  type PutRegistryPolicyRequest,
  type PutRegistryScanningConfigurationRequest,
  type PutReplicationConfigurationRequest,
  type SetRepositoryPolicyRequest,
  type StartImageScanRequest,
  type StartLifecyclePolicyPreviewRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UploadLayerPartRequest,
} from "./client";

const registryIdSchema = z
  .string()
  .regex(/^[0-9]{12}$/)
  .describe("AWS account ID of the registry; the default registry is used when omitted.");

const repositoryNameSchema = z
  .string()
  .min(2)
  .max(256)
  .regex(/^(?:[a-z0-9]+(?:[._-][a-z0-9]+)*\/)*[a-z0-9]+(?:[._-][a-z0-9]+)*$/)
  .describe("Name of the repository, optionally namespaced, e.g. project-a/nginx-web-app.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe(
    "Amazon Resource Name, e.g. arn:aws:ecr:us-east-1:123456789012:repository/ubuntu."
  );

const imageDigestSchema = z
  .string()
  .describe("sha256 digest of an image manifest, e.g. sha256:abc123.");

const imageTagSchema = z.string().min(1).max(300).describe("Docker image tag.");

const layerDigestSchema = z
  .string()
  .regex(/^[a-zA-Z0-9-_+.]+:[a-fA-F0-9]+$/)
  .describe("Digest of an image layer, e.g. sha256:abc123.");

const uploadIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("Upload ID returned by InitiateLayerUpload (a UUID).");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in one page.");

const tagStatusSchema = z
  .enum(["TAGGED", "UNTAGGED", "ANY"])
  .describe("Filter images by whether they carry tags.");

const imageIdentifierSchema = z
  .object({
    imageDigest: imageDigestSchema.optional(),
    imageTag: imageTagSchema.optional(),
  })
  .describe("Identifies an image by tag and/or digest.");

const imageIdentifierListSchema = z
  .array(imageIdentifierSchema)
  .min(1)
  .max(100)
  .describe("One or more image identifiers.");

const tagSchema = z
  .object({ Key: z.string().max(128).optional(), Value: z.string().max(256).optional() })
  .describe("A key-value tag.");

const tagListSchema = z.array(tagSchema).describe("Tags applied to a resource.");

const imageScanningConfigurationSchema = z
  .object({ scanOnPush: z.boolean().optional() })
  .describe("Scanning configuration of a repository.");

const encryptionConfigurationSchema = z
  .object({
    encryptionType: z.enum(["AES256", "KMS"]),
    kmsKey: z.string().min(1).max(2048).optional(),
  })
  .describe("Encryption configuration of a repository.");

const scanningRepositoryFilterSchema = z
  .object({
    filter: z.string().min(1).max(255),
    filterType: z.enum(["WILDCARD"]),
  })
  .describe("A repository filter for registry scanning.");

const registryScanningRuleSchema = z
  .object({
    scanFrequency: z.enum(["SCAN_ON_PUSH", "CONTINUOUS_SCAN", "MANUAL"]),
    repositoryFilters: z.array(scanningRepositoryFilterSchema).max(100),
  })
  .describe("A scanning rule for a private registry.");

const replicationDestinationSchema = z
  .object({ region: z.string().min(2).max(25), registryId: registryIdSchema })
  .describe("A replication destination.");

const replicationConfigurationSchema = z
  .object({
    rules: z
      .array(
        z.object({
          destinations: z.array(replicationDestinationSchema).max(25),
          repositoryFilters: z
            .array(
              z.object({ filter: z.string().min(2).max(256), filterType: z.enum(["PREFIX_MATCH"]) })
            )
            .max(100)
            .optional(),
        })
      )
      .max(10),
  })
  .describe("The replication configuration of a registry.");

const paginationShape = {
  nextToken: nextTokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
};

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

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EcrClient) => Promise<unknown>;
}

let sharedClient: EcrClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EcrClient {
  if (sharedClient === null) {
    sharedClient = new EcrClient();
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
    handler: (input: unknown, client?: EcrClient): Promise<unknown> => {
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
    name: "BatchCheckLayerAvailability",
    description: "Checks the availability of one or more image layers in a repository.",
    method: "POST",
    path: targetPath("BatchCheckLayerAvailability"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      layerDigests: z.array(layerDigestSchema).min(1).max(100),
    }),
    handler: (input, client) =>
      client.batchCheckLayerAvailability(input as BatchCheckLayerAvailabilityRequest),
  }),
  defineTool({
    name: "BatchDeleteImage",
    description: "Deletes a list of specified images within a repository.",
    method: "POST",
    path: targetPath("BatchDeleteImage"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageIds: imageIdentifierListSchema,
    }),
    handler: (input, client) => client.batchDeleteImage(input as BatchDeleteImageRequest),
  }),
  defineTool({
    name: "BatchGetImage",
    description: "Gets detailed information for images specified by tag or digest.",
    method: "POST",
    path: targetPath("BatchGetImage"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageIds: imageIdentifierListSchema,
      acceptedMediaTypes: z
        .array(z.string())
        .min(1)
        .max(100)
        .optional()
        .describe("Accepted manifest media types."),
    }),
    handler: (input, client) => client.batchGetImage(input as BatchGetImageRequest),
  }),
  defineTool({
    name: "BatchGetRepositoryScanningConfiguration",
    description: "Gets the scanning configuration for one or more repositories.",
    method: "POST",
    path: targetPath("BatchGetRepositoryScanningConfiguration"),
    inputSchema: z.object({
      repositoryNames: z.array(repositoryNameSchema).min(1).max(25),
    }),
    handler: (input, client) =>
      client.batchGetRepositoryScanningConfiguration(
        input as BatchGetRepositoryScanningConfigurationRequest
      ),
  }),
  defineTool({
    name: "CompleteLayerUpload",
    description: "Informs Amazon ECR that an image layer upload has completed.",
    method: "POST",
    path: targetPath("CompleteLayerUpload"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      uploadId: uploadIdSchema,
      layerDigests: z.array(layerDigestSchema).min(1).max(100),
    }),
    handler: (input, client) => client.completeLayerUpload(input as CompleteLayerUploadRequest),
  }),
  defineTool({
    name: "CreatePullThroughCacheRule",
    description: "Creates a pull through cache rule for an upstream public registry.",
    method: "POST",
    path: targetPath("CreatePullThroughCacheRule"),
    inputSchema: z.object({
      ecrRepositoryPrefix: z.string().min(2).max(20),
      upstreamRegistryUrl: z.string().min(1),
      registryId: registryIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.createPullThroughCacheRule(input as CreatePullThroughCacheRuleRequest),
  }),
  defineTool({
    name: "CreateRepository",
    description: "Creates a repository.",
    method: "POST",
    path: targetPath("CreateRepository"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      tags: tagListSchema.optional(),
      imageTagMutability: z.enum(["MUTABLE", "IMMUTABLE"]).optional(),
      imageScanningConfiguration: imageScanningConfigurationSchema.optional(),
      encryptionConfiguration: encryptionConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.createRepository(input as CreateRepositoryRequest),
  }),
  defineTool({
    name: "DeleteLifecyclePolicy",
    description: "Deletes the lifecycle policy associated with the specified repository.",
    method: "POST",
    path: targetPath("DeleteLifecyclePolicy"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) => client.deleteLifecyclePolicy(input as DeleteLifecyclePolicyRequest),
  }),
  defineTool({
    name: "DeletePullThroughCacheRule",
    description: "Deletes a pull through cache rule.",
    method: "POST",
    path: targetPath("DeletePullThroughCacheRule"),
    inputSchema: z.object({
      ecrRepositoryPrefix: z.string().min(2).max(20),
      registryId: registryIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.deletePullThroughCacheRule(input as DeletePullThroughCacheRuleRequest),
  }),
  defineTool({
    name: "DeleteRegistryPolicy",
    description: "Deletes the registry permissions policy.",
    method: "POST",
    path: targetPath("DeleteRegistryPolicy"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.deleteRegistryPolicy(),
  }),
  defineTool({
    name: "DeleteRepository",
    description: "Deletes a repository, optionally forcing deletion of its images.",
    method: "POST",
    path: targetPath("DeleteRepository"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      force: z.boolean().optional().describe("Delete the repository even if it contains images."),
    }),
    handler: (input, client) => client.deleteRepository(input as DeleteRepositoryRequest),
  }),
  defineTool({
    name: "DeleteRepositoryPolicy",
    description: "Deletes the repository policy associated with the specified repository.",
    method: "POST",
    path: targetPath("DeleteRepositoryPolicy"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) =>
      client.deleteRepositoryPolicy(input as DeleteRepositoryPolicyRequest),
  }),
  defineTool({
    name: "DescribeImageReplicationStatus",
    description: "Returns the replication status for a specified image.",
    method: "POST",
    path: targetPath("DescribeImageReplicationStatus"),
    inputSchema: z.object({
      repositoryName: repositoryNameSchema,
      imageId: imageIdentifierSchema,
      registryId: registryIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeImageReplicationStatus(input as DescribeImageReplicationStatusRequest),
  }),
  defineTool({
    name: "DescribeImageScanFindings",
    description: "Returns the scan findings for the specified image.",
    method: "POST",
    path: targetPath("DescribeImageScanFindings"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageId: imageIdentifierSchema,
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.describeImageScanFindings(input as DescribeImageScanFindingsRequest),
  }),
  defineTool({
    name: "DescribeImages",
    description: "Returns metadata about the images in a repository.",
    method: "POST",
    path: targetPath("DescribeImages"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageIds: imageIdentifierListSchema.optional(),
      filter: z.object({ tagStatus: tagStatusSchema.optional() }).optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.describeImages(input as DescribeImagesRequest),
  }),
  defineTool({
    name: "DescribePullThroughCacheRules",
    description: "Returns the pull through cache rules for a registry.",
    method: "POST",
    path: targetPath("DescribePullThroughCacheRules"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      ecrRepositoryPrefixes: z.array(z.string()).min(1).max(100).optional(),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.describePullThroughCacheRules(input as DescribePullThroughCacheRulesRequest),
  }),
  defineTool({
    name: "DescribeRegistry",
    description: "Describes the settings for a registry, including replication.",
    method: "POST",
    path: targetPath("DescribeRegistry"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.describeRegistry(),
  }),
  defineTool({
    name: "DescribeRepositories",
    description: "Describes image repositories in a registry.",
    method: "POST",
    path: targetPath("DescribeRepositories"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryNames: z.array(repositoryNameSchema).min(1).max(100).optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.describeRepositories(input as DescribeRepositoriesRequest),
  }),
  defineTool({
    name: "GetAuthorizationToken",
    description: "Retrieves an authorization token usable against any ECR registry.",
    method: "POST",
    path: targetPath("GetAuthorizationToken"),
    inputSchema: z.object({
      registryIds: z.array(registryIdSchema).min(1).max(10).optional(),
    }),
    handler: (input, client) => client.getAuthorizationToken(input as GetAuthorizationTokenRequest),
  }),
  defineTool({
    name: "GetDownloadUrlForLayer",
    description: "Retrieves the pre-signed Amazon S3 download URL of an image layer.",
    method: "POST",
    path: targetPath("GetDownloadUrlForLayer"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      layerDigest: layerDigestSchema,
    }),
    handler: (input, client) => client.getDownloadUrlForLayer(input as GetDownloadUrlForLayerRequest),
  }),
  defineTool({
    name: "GetLifecyclePolicy",
    description: "Retrieves the lifecycle policy for the specified repository.",
    method: "POST",
    path: targetPath("GetLifecyclePolicy"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) => client.getLifecyclePolicy(input as GetLifecyclePolicyRequest),
  }),
  defineTool({
    name: "GetLifecyclePolicyPreview",
    description: "Retrieves the results of the lifecycle policy preview request.",
    method: "POST",
    path: targetPath("GetLifecyclePolicyPreview"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageIds: imageIdentifierListSchema.optional(),
      filter: z.object({ tagStatus: tagStatusSchema.optional() }).optional(),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.getLifecyclePolicyPreview(input as GetLifecyclePolicyPreviewRequest),
  }),
  defineTool({
    name: "GetRegistryPolicy",
    description: "Retrieves the permissions policy for a registry.",
    method: "POST",
    path: targetPath("GetRegistryPolicy"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getRegistryPolicy(),
  }),
  defineTool({
    name: "GetRegistryScanningConfiguration",
    description: "Retrieves the scanning configuration for a registry.",
    method: "POST",
    path: targetPath("GetRegistryScanningConfiguration"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getRegistryScanningConfiguration(),
  }),
  defineTool({
    name: "GetRepositoryPolicy",
    description: "Retrieves the repository policy for the specified repository.",
    method: "POST",
    path: targetPath("GetRepositoryPolicy"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) => client.getRepositoryPolicy(input as GetRepositoryPolicyRequest),
  }),
  defineTool({
    name: "InitiateLayerUpload",
    description: "Notifies Amazon ECR that you intend to upload an image layer.",
    method: "POST",
    path: targetPath("InitiateLayerUpload"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) => client.initiateLayerUpload(input as InitiateLayerUploadRequest),
  }),
  defineTool({
    name: "ListImages",
    description: "Lists all the image IDs for the specified repository.",
    method: "POST",
    path: targetPath("ListImages"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      filter: z.object({ tagStatus: tagStatusSchema.optional() }).optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listImages(input as ListImagesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for an Amazon ECR resource.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "PutImage",
    description: "Creates or updates the image manifest and tags associated with an image.",
    method: "POST",
    path: targetPath("PutImage"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageManifest: z.string().min(1).max(4194304),
      imageManifestMediaType: z.string().optional(),
      imageTag: imageTagSchema.optional(),
      imageDigest: imageDigestSchema.optional(),
    }),
    handler: (input, client) => client.putImage(input as PutImageRequest),
  }),
  defineTool({
    name: "PutImageScanningConfiguration",
    description: "Updates the image scanning configuration for the specified repository.",
    method: "POST",
    path: targetPath("PutImageScanningConfiguration"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageScanningConfiguration: imageScanningConfigurationSchema,
    }),
    handler: (input, client) =>
      client.putImageScanningConfiguration(input as PutImageScanningConfigurationRequest),
  }),
  defineTool({
    name: "PutImageTagMutability",
    description: "Updates the image tag mutability settings for the specified repository.",
    method: "POST",
    path: targetPath("PutImageTagMutability"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageTagMutability: z.enum(["MUTABLE", "IMMUTABLE"]),
    }),
    handler: (input, client) => client.putImageTagMutability(input as PutImageTagMutabilityRequest),
  }),
  defineTool({
    name: "PutLifecyclePolicy",
    description: "Creates or updates the lifecycle policy for the specified repository.",
    method: "POST",
    path: targetPath("PutLifecyclePolicy"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      lifecyclePolicyText: z.string().min(100).max(30720),
    }),
    handler: (input, client) => client.putLifecyclePolicy(input as PutLifecyclePolicyRequest),
  }),
  defineTool({
    name: "PutRegistryPolicy",
    description: "Creates or updates the permissions policy for your registry.",
    method: "POST",
    path: targetPath("PutRegistryPolicy"),
    inputSchema: z.object({ policyText: z.string().max(10240) }),
    handler: (input, client) => client.putRegistryPolicy(input as PutRegistryPolicyRequest),
  }),
  defineTool({
    name: "PutRegistryScanningConfiguration",
    description: "Creates or updates the scanning configuration for your private registry.",
    method: "POST",
    path: targetPath("PutRegistryScanningConfiguration"),
    inputSchema: z.object({
      scanType: z.enum(["BASIC", "ENHANCED"]).optional(),
      rules: z.array(registryScanningRuleSchema).max(2).optional(),
    }),
    handler: (input, client) =>
      client.putRegistryScanningConfiguration(input as PutRegistryScanningConfigurationRequest),
  }),
  defineTool({
    name: "PutReplicationConfiguration",
    description: "Creates or updates the replication configuration for a registry.",
    method: "POST",
    path: targetPath("PutReplicationConfiguration"),
    inputSchema: z.object({ replicationConfiguration: replicationConfigurationSchema }),
    handler: (input, client) =>
      client.putReplicationConfiguration(input as PutReplicationConfigurationRequest),
  }),
  defineTool({
    name: "SetRepositoryPolicy",
    description: "Applies a repository policy to the specified repository.",
    method: "POST",
    path: targetPath("SetRepositoryPolicy"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      policyText: z.string().max(10240),
      force: z.boolean().optional(),
    }),
    handler: (input, client) => client.setRepositoryPolicy(input as SetRepositoryPolicyRequest),
  }),
  defineTool({
    name: "StartImageScan",
    description: "Starts an image vulnerability scan.",
    method: "POST",
    path: targetPath("StartImageScan"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageId: imageIdentifierSchema,
    }),
    handler: (input, client) => client.startImageScan(input as StartImageScanRequest),
  }),
  defineTool({
    name: "StartLifecyclePolicyPreview",
    description: "Starts a preview of a lifecycle policy for the specified repository.",
    method: "POST",
    path: targetPath("StartLifecyclePolicyPreview"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      lifecyclePolicyText: z.string().min(100).max(30720).optional(),
    }),
    handler: (input, client) =>
      client.startLifecyclePolicyPreview(input as StartLifecyclePolicyPreviewRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds specified tags to a resource with the specified ARN.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes specified tags from a resource.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({ resourceArn: arnSchema, tagKeys: z.array(z.string()) }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UploadLayerPart",
    description: "Uploads an image layer part to Amazon ECR.",
    method: "POST",
    path: targetPath("UploadLayerPart"),
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      uploadId: uploadIdSchema,
      partFirstByte: z.number().int().min(0),
      partLastByte: z.number().int().min(0),
      layerPartBlob: z.string().min(0).max(20971520),
    }),
    handler: (input, client) => client.uploadLayerPart(input as UploadLayerPartRequest),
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
