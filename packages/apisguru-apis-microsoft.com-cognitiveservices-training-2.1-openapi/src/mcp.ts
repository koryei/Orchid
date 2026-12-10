/**
 * Semantic MCP server for the Azure Custom Vision Training API (v2.1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TrainingApiClient,
  type ImageFileCreateBatch,
  type ImageIdCreateBatch,
  type ImageRegionCreateBatch,
  type ImageTagCreateBatch,
  type ImageUrl,
  type ImageUrlCreateBatch,
  type Iteration,
  type PredictionQueryToken,
  type Project,
  type Tag,
} from "./client";

const idSchema = z.string().min(1).describe("Resource identifier (GUID).");
const takeSchema = z.number().int().min(1).max(256).optional();
const skipSchema = z.number().int().min(0).optional();
const orderBySchema = z.enum(["Newest", "Oldest"]).optional();

const regionSchema = z.object({
  tagId: idSchema,
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

const projectSchema = z.object({
  created: z.string().optional(),
  description: z.string().optional(),
  id: z.string().optional(),
  lastModified: z.string().optional(),
  name: z.string().optional(),
  settings: z
    .object({
      classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
      domainId: z.string().optional(),
    })
    .optional(),
  thumbnailUri: z.string().optional(),
});

const iterationSchema = z.object({
  classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
  created: z.string().optional(),
  domainId: z.string().optional(),
  exportable: z.boolean().optional(),
  id: z.string().optional(),
  isDefault: z.boolean().optional(),
  lastModified: z.string().optional(),
  name: z.string().optional(),
  projectId: z.string().optional(),
  status: z.string().optional(),
  trainedAt: z.string().optional(),
});

const tagSchema = z.object({
  description: z.string().optional(),
  id: z.string().optional(),
  imageCount: z.number().int().optional(),
  name: z.string().optional(),
});

const imageFileCreateEntrySchema = z.object({
  contents: z.string().optional().describe("Base64-encoded image bytes."),
  name: z.string().optional(),
  regions: z.array(regionSchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageFileCreateBatchSchema = z.object({
  images: z.array(imageFileCreateEntrySchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageIdCreateEntrySchema = z.object({
  id: idSchema.optional(),
  regions: z.array(regionSchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageIdCreateBatchSchema = z.object({
  images: z.array(imageIdCreateEntrySchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageUrlCreateEntrySchema = z.object({
  regions: z.array(regionSchema).optional(),
  tagIds: z.array(idSchema).optional(),
  url: z.string().optional(),
});

const imageUrlCreateBatchSchema = z.object({
  images: z.array(imageUrlCreateEntrySchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageRegionCreateEntrySchema = z.object({
  imageId: idSchema,
  tagId: idSchema,
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

const imageRegionCreateBatchSchema = z.object({
  regions: z.array(imageRegionCreateEntrySchema).optional(),
});

const imageTagCreateEntrySchema = z.object({
  imageId: idSchema.optional(),
  tagId: idSchema.optional(),
});

const imageTagCreateBatchSchema = z.object({
  tags: z.array(imageTagCreateEntrySchema).optional(),
});

const imageUrlSchema = z.object({
  url: z.string().optional(),
});

const predictionQueryTokenSchema = z.object({
  application: z.string().optional(),
  continuation: z.string().optional(),
  endTime: z.string().optional(),
  iterationId: z.string().optional(),
  maxCount: z.number().int().optional(),
  orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
  session: z.string().optional(),
  startTime: z.string().optional(),
  tags: z
    .array(
      z.object({
        id: z.string().optional(),
        maxThreshold: z.number().optional(),
        minThreshold: z.number().optional(),
      })
    )
    .optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TrainingApiClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TrainingApiClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: TrainingApiClient) => Promise<unknown>;
}

let sharedClient: TrainingApiClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TrainingApiClient {
  if (sharedClient === null) {
    sharedClient = new TrainingApiClient();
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
    handler: (input: unknown, client?: TrainingApiClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "getDomains",
    description: "Get a list of the available Custom Vision domains.",
    method: "GET",
    path: "/domains",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getDomains(),
  }),
  defineTool({
    name: "getDomain",
    description: "Get information about a specific Custom Vision domain.",
    method: "GET",
    path: "/domains/{domainId}",
    inputSchema: z.object({ domainId: idSchema }),
    handler: (input, client) => client.getDomain(input),
  }),
  defineTool({
    name: "getProjects",
    description: "List every Custom Vision training project in the subscription.",
    method: "GET",
    path: "/projects",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getProjects(),
  }),
  defineTool({
    name: "createProject",
    description: "Create a new Custom Vision project with an optional domain and classifier.",
    method: "POST",
    path: "/projects",
    inputSchema: z.object({
      name: z.string().min(1),
      description: z.string().optional(),
      domainId: z.string().optional(),
      classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
    }),
    handler: (input, client) => client.createProject(input),
  }),
  defineTool({
    name: "deleteProject",
    description: "Delete a specific project and all of its iterations and images.",
    method: "DELETE",
    path: "/projects/{projectId}",
    inputSchema: z.object({ projectId: idSchema }),
    handler: (input, client) => client.deleteProject(input),
  }),
  defineTool({
    name: "getProject",
    description: "Get a specific project by its identifier.",
    method: "GET",
    path: "/projects/{projectId}",
    inputSchema: z.object({ projectId: idSchema }),
    handler: (input, client) => client.getProject(input),
  }),
  defineTool({
    name: "updateProject",
    description: "Update the name, description or settings of a specific project.",
    method: "PATCH",
    path: "/projects/{projectId}",
    inputSchema: z.object({ projectId: idSchema, project: projectSchema }),
    handler: (input, client) =>
      client.updateProject({ projectId: input.projectId, project: input.project as Project }),
  }),
  defineTool({
    name: "deleteImages",
    description: "Delete images from the set of training images of a project.",
    method: "DELETE",
    path: "/projects/{projectId}/images",
    inputSchema: z.object({ projectId: idSchema, imageIds: z.array(idSchema).min(1).max(256) }),
    handler: (input, client) => client.deleteImages(input),
  }),
  defineTool({
    name: "createImagesFromData",
    description:
      "Add images to the training set from binary or multipart data, optionally tagging them.",
    method: "POST",
    path: "/projects/{projectId}/images",
    inputSchema: z.object({
      projectId: idSchema,
      tagIds: z.array(idSchema).optional(),
      imageData: z.string().min(1).describe("Base64-encoded image bytes."),
    }),
    handler: (input, client) => client.createImagesFromData(input),
  }),
  defineTool({
    name: "createImagesFromFiles",
    description: "Add a batch of file-based images, with optional regions and tags, to a project.",
    method: "POST",
    path: "/projects/{projectId}/images/files",
    inputSchema: z.object({ projectId: idSchema, batch: imageFileCreateBatchSchema }),
    handler: (input, client) =>
      client.createImagesFromFiles({
        projectId: input.projectId,
        batch: input.batch as ImageFileCreateBatch,
      }),
  }),
  defineTool({
    name: "getImagesByIds",
    description: "Get images by id for a given project iteration.",
    method: "GET",
    path: "/projects/{projectId}/images/id",
    inputSchema: z.object({
      projectId: idSchema,
      imageIds: z.array(idSchema).optional(),
      iterationId: z.string().optional(),
    }),
    handler: (input, client) => client.getImagesByIds(input),
  }),
  defineTool({
    name: "createImagesFromPredictions",
    description: "Add a batch of images from prediction ids to the training set.",
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    inputSchema: z.object({ projectId: idSchema, batch: imageIdCreateBatchSchema }),
    handler: (input, client) =>
      client.createImagesFromPredictions({
        projectId: input.projectId,
        batch: input.batch as ImageIdCreateBatch,
      }),
  }),
  defineTool({
    name: "deleteImageRegions",
    description: "Delete a set of image regions from a project.",
    method: "DELETE",
    path: "/projects/{projectId}/images/regions",
    inputSchema: z.object({ projectId: idSchema, regionIds: z.array(idSchema).min(1) }),
    handler: (input, client) => client.deleteImageRegions(input),
  }),
  defineTool({
    name: "createImageRegions",
    description: "Create a batch of image regions with bounding boxes and tags.",
    method: "POST",
    path: "/projects/{projectId}/images/regions",
    inputSchema: z.object({ projectId: idSchema, batch: imageRegionCreateBatchSchema }),
    handler: (input, client) =>
      client.createImageRegions({
        projectId: input.projectId,
        batch: input.batch as ImageRegionCreateBatch,
      }),
  }),
  defineTool({
    name: "getTaggedImages",
    description: "Get tagged images for a given project iteration with paging and filtering.",
    method: "GET",
    path: "/projects/{projectId}/images/tagged",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: z.string().optional(),
      tagIds: z.array(idSchema).optional(),
      orderBy: orderBySchema,
      take: takeSchema,
      skip: skipSchema,
    }),
    handler: (input, client) => client.getTaggedImages(input),
  }),
  defineTool({
    name: "getTaggedImageCount",
    description: "Get the number of images tagged with the provided tag ids.",
    method: "GET",
    path: "/projects/{projectId}/images/tagged/count",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: z.string().optional(),
      tagIds: z.array(idSchema).optional(),
    }),
    handler: (input, client) => client.getTaggedImageCount(input),
  }),
  defineTool({
    name: "deleteImageTags",
    description: "Remove a set of tags from a set of images.",
    method: "DELETE",
    path: "/projects/{projectId}/images/tags",
    inputSchema: z.object({
      projectId: idSchema,
      imageIds: z.array(idSchema).min(1),
      tagIds: z.array(idSchema).min(1),
    }),
    handler: (input, client) => client.deleteImageTags(input),
  }),
  defineTool({
    name: "createImageTags",
    description: "Associate a batch of images with a batch of tags.",
    method: "POST",
    path: "/projects/{projectId}/images/tags",
    inputSchema: z.object({ projectId: idSchema, batch: imageTagCreateBatchSchema }),
    handler: (input, client) =>
      client.createImageTags({
        projectId: input.projectId,
        batch: input.batch as ImageTagCreateBatch,
      }),
  }),
  defineTool({
    name: "getUntaggedImages",
    description: "Get untagged images for a given project iteration with paging.",
    method: "GET",
    path: "/projects/{projectId}/images/untagged",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: z.string().optional(),
      orderBy: orderBySchema,
      take: takeSchema,
      skip: skipSchema,
    }),
    handler: (input, client) => client.getUntaggedImages(input),
  }),
  defineTool({
    name: "getUntaggedImageCount",
    description: "Get the number of untagged images in a project iteration.",
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    inputSchema: z.object({ projectId: idSchema, iterationId: z.string().optional() }),
    handler: (input, client) => client.getUntaggedImageCount(input),
  }),
  defineTool({
    name: "createImagesFromUrls",
    description: "Add a batch of image urls, with optional tags, to the training set.",
    method: "POST",
    path: "/projects/{projectId}/images/urls",
    inputSchema: z.object({ projectId: idSchema, batch: imageUrlCreateBatchSchema }),
    handler: (input, client) =>
      client.createImagesFromUrls({
        projectId: input.projectId,
        batch: input.batch as ImageUrlCreateBatch,
      }),
  }),
  defineTool({
    name: "getIterations",
    description: "Get every trained iteration for a project.",
    method: "GET",
    path: "/projects/{projectId}/iterations",
    inputSchema: z.object({ projectId: idSchema }),
    handler: (input, client) => client.getIterations(input),
  }),
  defineTool({
    name: "deleteIteration",
    description: "Delete a specific iteration of a project.",
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}",
    inputSchema: z.object({ projectId: idSchema, iterationId: idSchema }),
    handler: (input, client) => client.deleteIteration(input),
  }),
  defineTool({
    name: "getIteration",
    description: "Get a specific iteration of a project.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}",
    inputSchema: z.object({ projectId: idSchema, iterationId: idSchema }),
    handler: (input, client) => client.getIteration(input),
  }),
  defineTool({
    name: "updateIteration",
    description: "Update the name or default flag of a specific iteration.",
    method: "PATCH",
    path: "/projects/{projectId}/iterations/{iterationId}",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: idSchema,
      iteration: iterationSchema,
    }),
    handler: (input, client) =>
      client.updateIteration({
        projectId: input.projectId,
        iterationId: input.iterationId,
        iteration: input.iteration as Iteration,
      }),
  }),
  defineTool({
    name: "getExports",
    description: "Get the list of exports for a specific iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    inputSchema: z.object({ projectId: idSchema, iterationId: idSchema }),
    handler: (input, client) => client.getExports(input),
  }),
  defineTool({
    name: "exportIteration",
    description: "Export a trained iteration to a target platform and flavor.",
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: idSchema,
      platform: z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX"]),
      flavor: z.enum(["Linux", "Windows"]).optional(),
    }),
    handler: (input, client) => client.exportIteration(input),
  }),
  defineTool({
    name: "getIterationPerformance",
    description: "Get detailed precision, recall and per-tag performance for an iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: idSchema,
      threshold: z.number().optional(),
      overlapThreshold: z.number().optional(),
    }),
    handler: (input, client) => client.getIterationPerformance(input),
  }),
  defineTool({
    name: "getImagePerformances",
    description: "Get image predictions for a given project iteration with paging and filtering.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: idSchema,
      tagIds: z.array(idSchema).optional(),
      orderBy: orderBySchema,
      take: takeSchema,
      skip: skipSchema,
    }),
    handler: (input, client) => client.getImagePerformances(input),
  }),
  defineTool({
    name: "getImagePerformanceCount",
    description: "Get the number of images with prediction results for a given iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: idSchema,
      tagIds: z.array(idSchema).optional(),
    }),
    handler: (input, client) => client.getImagePerformanceCount(input),
  }),
  defineTool({
    name: "deletePrediction",
    description: "Delete a set of predicted images and their associated prediction results.",
    method: "DELETE",
    path: "/projects/{projectId}/predictions",
    inputSchema: z.object({ projectId: idSchema, ids: z.array(idSchema).min(1) }),
    handler: (input, client) => client.deletePrediction(input),
  }),
  defineTool({
    name: "queryPredictions",
    description: "Query stored predictions for a project using a prediction query token.",
    method: "POST",
    path: "/projects/{projectId}/predictions/query",
    inputSchema: z.object({ projectId: idSchema, token: predictionQueryTokenSchema }),
    handler: (input, client) =>
      client.queryPredictions({
        projectId: input.projectId,
        token: input.token as PredictionQueryToken,
      }),
  }),
  defineTool({
    name: "quickTestImage",
    description: "Quick test an image against the default or a specified iteration.",
    method: "POST",
    path: "/projects/{projectId}/quicktest/image",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: z.string().optional(),
      imageData: z.string().min(1).describe("Base64-encoded image bytes."),
    }),
    handler: (input, client) => client.quickTestImage(input),
  }),
  defineTool({
    name: "quickTestImageUrl",
    description: "Quick test an image url against the default or a specified iteration.",
    method: "POST",
    path: "/projects/{projectId}/quicktest/url",
    inputSchema: z.object({
      projectId: idSchema,
      iterationId: z.string().optional(),
      imageUrl: imageUrlSchema,
    }),
    handler: (input, client) =>
      client.quickTestImageUrl({
        projectId: input.projectId,
        iterationId: input.iterationId,
        imageUrl: input.imageUrl as ImageUrl,
      }),
  }),
  defineTool({
    name: "getTags",
    description: "Get the tags for a given project and iteration.",
    method: "GET",
    path: "/projects/{projectId}/tags",
    inputSchema: z.object({ projectId: idSchema, iterationId: z.string().optional() }),
    handler: (input, client) => client.getTags(input),
  }),
  defineTool({
    name: "createTag",
    description: "Create a tag for a project.",
    method: "POST",
    path: "/projects/{projectId}/tags",
    inputSchema: z.object({
      projectId: idSchema,
      name: z.string().min(1),
      description: z.string().optional(),
    }),
    handler: (input, client) => client.createTag(input),
  }),
  defineTool({
    name: "deleteTag",
    description: "Delete a tag from a project.",
    method: "DELETE",
    path: "/projects/{projectId}/tags/{tagId}",
    inputSchema: z.object({ projectId: idSchema, tagId: idSchema }),
    handler: (input, client) => client.deleteTag(input),
  }),
  defineTool({
    name: "getTag",
    description: "Get information about a specific tag of a project.",
    method: "GET",
    path: "/projects/{projectId}/tags/{tagId}",
    inputSchema: z.object({
      projectId: idSchema,
      tagId: idSchema,
      iterationId: z.string().optional(),
    }),
    handler: (input, client) => client.getTag(input),
  }),
  defineTool({
    name: "updateTag",
    description: "Update the name or description of a tag.",
    method: "PATCH",
    path: "/projects/{projectId}/tags/{tagId}",
    inputSchema: z.object({ projectId: idSchema, tagId: idSchema, tag: tagSchema }),
    handler: (input, client) =>
      client.updateTag({
        projectId: input.projectId,
        tagId: input.tagId,
        tag: input.tag as Tag,
      }),
  }),
  defineTool({
    name: "trainProject",
    description: "Queue a project for training and return the created iteration.",
    method: "POST",
    path: "/projects/{projectId}/train",
    inputSchema: z.object({ projectId: idSchema }),
    handler: (input, client) => client.trainProject(input),
  }),
  defineTool({
    name: "getImageRegionProposals",
    description: "Get region proposals for an image; returns an empty array when none are found.",
    method: "POST",
    path: "/{projectId}/images/{imageId}/regionproposals",
    inputSchema: z.object({ projectId: idSchema, imageId: idSchema }),
    handler: (input, client) => client.getImageRegionProposals(input),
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
  client?: TrainingApiClient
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
