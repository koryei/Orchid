/**
 * Semantic MCP server for Amazon Elastic Container Registry Public
 * (2020-10-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EcrPublicClient,
  operationPath,
  type BatchCheckLayerAvailabilityRequest,
  type BatchDeleteImageRequest,
  type CompleteLayerUploadRequest,
  type CreateRepositoryRequest,
  type DeleteRepositoryPolicyRequest,
  type DeleteRepositoryRequest,
  type DescribeImageTagsRequest,
  type DescribeImagesRequest,
  type DescribeRegistriesRequest,
  type DescribeRepositoriesRequest,
  type GetRepositoryCatalogDataRequest,
  type GetRepositoryPolicyRequest,
  type InitiateLayerUploadRequest,
  type JsonObject,
  type ListTagsForResourceRequest,
  type PutImageRequest,
  type PutRegistryCatalogDataRequest,
  type PutRepositoryCatalogDataRequest,
  type SetRepositoryPolicyRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UploadLayerPartRequest,
} from "./client";

const registryIdSchema = z
  .string()
  .min(2)
  .max(50)
  .describe("AWS account ID or registry alias; the default registry is used when omitted.");

const repositoryNameSchema = z
  .string()
  .min(2)
  .max(205)
  .regex(/^(?:[a-z0-9]+(?:[._-][a-z0-9]+)*\/)*[a-z0-9]+(?:[._-][a-z0-9]+)*$/)
  .describe("Name of the repository, optionally namespaced, e.g. project-a/nginx-web-app.");

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe(
    "Amazon Resource Name, e.g. arn:aws:ecr-public::123456789012:repository/ubuntu."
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

const tagListSchema = z.array(tagSchema).max(200).describe("Tags applied to a resource.");

const catalogDataInputSchema = z
  .object({
    description: z.string().max(1024).optional(),
    architectures: z.array(z.string().min(1).max(50)).max(50).optional(),
    operatingSystems: z.array(z.string().min(1).max(50)).max(50).optional(),
    logoImageBlob: z.string().max(512000).optional(),
    aboutText: z.string().max(25600).optional(),
    usageText: z.string().max(25600).optional(),
  })
  .describe("Catalog data of a repository that is publicly visible in the Gallery.");

const paginationShape = {
  nextToken: nextTokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EcrPublicClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EcrPublicClient) => Promise<unknown>;
}

let sharedClient: EcrPublicClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EcrPublicClient {
  if (sharedClient === null) {
    sharedClient = new EcrPublicClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.name as Parameters<typeof operationPath>[0]),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: EcrPublicClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchCheckLayerAvailability",
    description: "Checks the availability of one or more image layers in a public repository.",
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
    description: "Deletes a list of specified images within a public repository.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageIds: imageIdentifierListSchema,
    }),
    handler: (input, client) => client.batchDeleteImage(input as BatchDeleteImageRequest),
  }),
  defineTool({
    name: "CompleteLayerUpload",
    description: "Informs Amazon ECR Public that an image layer upload has completed.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      uploadId: uploadIdSchema,
      layerDigests: z.array(layerDigestSchema).min(1).max(100),
    }),
    handler: (input, client) => client.completeLayerUpload(input as CompleteLayerUploadRequest),
  }),
  defineTool({
    name: "CreateRepository",
    description: "Creates a repository in a public registry.",
    inputSchema: z.object({
      repositoryName: repositoryNameSchema,
      catalogData: catalogDataInputSchema.optional(),
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createRepository(input as CreateRepositoryRequest),
  }),
  defineTool({
    name: "DeleteRepository",
    description: "Deletes a repository, optionally forcing deletion of its images.",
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
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) =>
      client.deleteRepositoryPolicy(input as DeleteRepositoryPolicyRequest),
  }),
  defineTool({
    name: "DescribeImageTags",
    description: "Returns the image tag details for a repository in a public registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.describeImageTags(input as DescribeImageTagsRequest),
  }),
  defineTool({
    name: "DescribeImages",
    description: "Returns metadata about the images in a repository in a public registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      imageIds: imageIdentifierListSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.describeImages(input as DescribeImagesRequest),
  }),
  defineTool({
    name: "DescribeRegistries",
    description: "Returns details for a public registry, including its aliases.",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) => client.describeRegistries(input as DescribeRegistriesRequest),
  }),
  defineTool({
    name: "DescribeRepositories",
    description: "Describes repositories that are in a public registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryNames: z.array(repositoryNameSchema).min(1).max(100).optional(),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.describeRepositories(input as DescribeRepositoriesRequest),
  }),
  defineTool({
    name: "GetAuthorizationToken",
    description: "Retrieves an authorization token for a public registry.",
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getAuthorizationToken(),
  }),
  defineTool({
    name: "GetRegistryCatalogData",
    description: "Retrieves catalog metadata for a public registry.",
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getRegistryCatalogData(),
  }),
  defineTool({
    name: "GetRepositoryCatalogData",
    description: "Retrieves catalog metadata for a repository in a public registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) =>
      client.getRepositoryCatalogData(input as GetRepositoryCatalogDataRequest),
  }),
  defineTool({
    name: "GetRepositoryPolicy",
    description: "Retrieves the repository policy for the specified repository.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) => client.getRepositoryPolicy(input as GetRepositoryPolicyRequest),
  }),
  defineTool({
    name: "InitiateLayerUpload",
    description: "Notifies Amazon ECR Public that you intend to upload an image layer.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
    }),
    handler: (input, client) => client.initiateLayerUpload(input as InitiateLayerUploadRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for an Amazon ECR Public resource.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "PutImage",
    description: "Creates or updates the image manifest and tags associated with an image.",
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
    name: "PutRegistryCatalogData",
    description: "Creates or updates the catalog data for a public registry.",
    inputSchema: z.object({ displayName: z.string().min(0).max(100).optional() }),
    handler: (input, client) =>
      client.putRegistryCatalogData(input as PutRegistryCatalogDataRequest),
  }),
  defineTool({
    name: "PutRepositoryCatalogData",
    description: "Creates or updates the catalog data for a repository in a public registry.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      catalogData: catalogDataInputSchema,
    }),
    handler: (input, client) =>
      client.putRepositoryCatalogData(input as PutRepositoryCatalogDataRequest),
  }),
  defineTool({
    name: "SetRepositoryPolicy",
    description: "Applies a repository policy to the specified public repository.",
    inputSchema: z.object({
      registryId: registryIdSchema.optional(),
      repositoryName: repositoryNameSchema,
      policyText: z.string().min(0).max(10240),
      force: z.boolean().optional(),
    }),
    handler: (input, client) => client.setRepositoryPolicy(input as SetRepositoryPolicyRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds specified tags to a resource with the specified ARN.",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes specified tags from a resource.",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).max(200),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UploadLayerPart",
    description: "Uploads an image layer part to Amazon ECR Public.",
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
  client?: EcrPublicClient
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
