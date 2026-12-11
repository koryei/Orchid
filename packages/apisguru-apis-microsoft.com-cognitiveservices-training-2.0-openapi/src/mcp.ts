/**
 * Semantic MCP server for the Microsoft Custom Vision Training API (v2.0).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link TrainingClient}.
 *
 * All schemas are bounded (string length, array length) and every input passes
 * through {@link assertSafePayload} before Zod sees it, so oversized or
 * prototype-polluting payloads are refused before they can allocate memory.
 */
import { z } from "zod";
import {
  TrainingClient,
  type ClientConfig,
  type ImageFileCreateBatch,
  type ImageIdCreateBatch,
  type ImageRegionCreateBatch,
  type ImageTagCreateBatch,
  type ImageUrl,
  type ImageUrlCreateBatch,
  type Iteration,
  type IterationImageQuery,
  type PredictionQueryToken,
  type Project,
  type Tag,
} from "./client.js";
import { MAX_STRING_LENGTH, assertSafePayload, redactSecrets } from "./security.js";

const MAX_ID = 128;

const uuid = z.string().min(1).max(MAX_ID).describe("Resource identifier (GUID).");

const projectId = uuid.describe("The project id.");
const iterationId = uuid.describe("The iteration id.");
const tagId = uuid.describe("The tag id.");
const imageId = uuid.describe("The image id.");
const domainId = uuid.describe("The domain id.");
const idList = z.array(z.string().min(1).max(MAX_ID)).min(1).max(256).describe("Non-empty list of resource ids.");

const label = z.string().min(1).max(256);
const freeText = z.string().max(MAX_STRING_LENGTH);
const base64Data = z.string().min(1).max(MAX_STRING_LENGTH).describe("Base64 encoded bytes.");

const orderBy = z.enum(["Newest", "Oldest"]).optional().describe("The ordering. Defaults to newest.");
const take = z.number().int().positive().max(256).optional().describe("Maximum number of images to return. Defaults to 50, limited to 256.");
const skip = z.number().int().nonnegative().optional().describe("Number of images to skip. Defaults to 0.");

const boundingBoxSchema = z
  .object({
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  })
  .strict();

const regionSchema = z
  .object({
    tagId: uuid.optional(),
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  })
  .strict();

const imageTagSchema = z
  .object({
    tagId: uuid.optional(),
    tagName: freeText.nullable().optional(),
    created: freeText.optional(),
  })
  .strict();

const imageRegionSchema = z
  .object({
    regionId: uuid.optional(),
    tagId: uuid.optional(),
    tagName: freeText.nullable().optional(),
    created: freeText.optional(),
    left: z.number().optional(),
    top: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
  })
  .strict();

const projectSchema = z
  .object({
    id: uuid.optional(),
    name: label.nullable().optional(),
    description: freeText.nullable().optional(),
    created: freeText.optional(),
    lastModified: freeText.optional(),
    thumbnailUri: freeText.nullable().optional(),
    settings: z.object({ domainId: uuid.optional() }).strict().nullable().optional(),
  })
  .strict();

const iterationSchema = z
  .object({
    id: uuid.optional(),
    name: label.nullable().optional(),
    projectId: uuid.optional(),
    domainId: uuid.nullable().optional(),
    status: freeText.nullable().optional(),
    created: freeText.optional(),
    lastModified: freeText.optional(),
    trainedAt: freeText.nullable().optional(),
    isDefault: z.boolean().optional(),
    exportable: z.boolean().optional(),
  })
  .strict();

const tagSchema = z
  .object({
    id: uuid.optional(),
    name: label.nullable().optional(),
    description: freeText.nullable().optional(),
    imageCount: z.number().int().optional(),
  })
  .strict();

const imageFileCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            name: label.nullable().optional(),
            contents: base64Data.nullable().optional().describe("Base64 encoded file contents."),
            tagIds: z.array(uuid).max(20).nullable().optional(),
            regions: z.array(regionSchema).max(64).nullable().optional(),
          })
          .strict()
      )
      .max(64)
      .nullable()
      .optional(),
    tagIds: z.array(uuid).max(20).nullable().optional(),
  })
  .strict();

const imageIdCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            id: uuid.optional(),
            tagIds: z.array(uuid).max(20).nullable().optional(),
            regions: z.array(regionSchema).max(64).nullable().optional(),
          })
          .strict()
      )
      .max(64)
      .nullable()
      .optional(),
    tagIds: z.array(uuid).max(20).nullable().optional(),
  })
  .strict();

const imageUrlCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            url: freeText.nullable().optional(),
            tagIds: z.array(uuid).max(20).nullable().optional(),
            regions: z.array(regionSchema).max(64).nullable().optional(),
          })
          .strict()
      )
      .max(64)
      .nullable()
      .optional(),
    tagIds: z.array(uuid).max(20).nullable().optional(),
  })
  .strict();

const imageRegionCreateBatchSchema = z
  .object({
    regions: z
      .array(
        z
          .object({
            imageId: uuid.optional(),
            tagId: uuid.optional(),
            left: z.number(),
            top: z.number(),
            width: z.number(),
            height: z.number(),
          })
          .strict()
      )
      .max(64)
      .nullable()
      .optional(),
  })
  .strict();

const imageTagCreateBatchSchema = z
  .object({
    tags: z
      .array(z.object({ imageId: uuid.optional(), tagId: uuid.optional() }).strict())
      .max(128)
      .nullable()
      .optional(),
  })
  .strict();

const predictionQueryTokenSchema = z
  .object({
    application: freeText.nullable().optional(),
    continuation: freeText.nullable().optional(),
    endTime: freeText.nullable().optional(),
    iterationId: uuid.nullable().optional(),
    maxCount: z.number().int().nonnegative().max(256),
    orderBy: z.enum(["Newest", "Oldest", "Suggested"]),
    session: freeText.nullable().optional(),
    startTime: freeText.nullable().optional(),
    tags: z
      .array(
        z
          .object({ id: uuid.optional(), minThreshold: z.number().optional(), maxThreshold: z.number().optional() })
          .strict()
      )
      .max(64)
      .nullable()
      .optional(),
  })
  .strict();

const imageUrlSchema = z.object({ url: freeText.nullable().optional() }).strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TrainingClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(assertSafePayload(input));
      try {
        return await definition.handler(parsed, context);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Tool execution failed";
        throw new Error(redactSecrets(message));
      }
    },
  };
}

interface EmptyInput {
  readonly [key: string]: never;
}

const emptySchema = z.object({}).strict() as z.ZodType<EmptyInput, z.ZodTypeDef, unknown>;

interface ImagesQueryInput {
  readonly iterationId?: string;
  readonly tagIds?: string[];
  readonly orderBy?: "Newest" | "Oldest";
  readonly take?: number;
  readonly skip?: number;
}

const imagesQueryShape = {
  iterationId: uuid.optional().describe("The iteration id. Defaults to workspace."),
  tagIds: z.array(uuid).max(20).optional().describe("A list of tags ids to filter the images. Limited to 20."),
  orderBy,
  take,
  skip,
};

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "customvision_getDomains",
    description: "Get a list of the available domains.",
    method: "GET",
    path: "/domains",
    operationId: "GetDomains",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getDomains(),
  }),
  defineTool({
    name: "customvision_getDomain",
    description: "Get information about a specific domain.",
    method: "GET",
    path: "/domains/{domainId}",
    operationId: "GetDomain",
    inputSchema: z.object({ domainId }).strict(),
    handler: (input: { domainId: string }, { client }) => client.getDomain(input.domainId),
  }),
  defineTool({
    name: "customvision_getProjects",
    description: "Get your projects.",
    method: "GET",
    path: "/projects",
    operationId: "GetProjects",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getProjects(),
  }),
  defineTool({
    name: "customvision_createProject",
    description: "Create a project.",
    method: "POST",
    path: "/projects",
    operationId: "CreateProject",
    inputSchema: z
      .object({
        name: label.describe("Name of the project."),
        description: freeText.optional().describe("The description of the project."),
        domainId: uuid.optional().describe("The id of the domain to use for this project. Defaults to General."),
      })
      .strict(),
    handler: (input: { name: string; description?: string; domainId?: string }, { client }) =>
      client.createProject(input),
  }),
  defineTool({
    name: "customvision_deleteProject",
    description: "Delete a specific project.",
    method: "DELETE",
    path: "/projects/{projectId}",
    operationId: "DeleteProject",
    inputSchema: z.object({ projectId }).strict(),
    handler: (input: { projectId: string }, { client }) => client.deleteProject(input.projectId),
  }),
  defineTool({
    name: "customvision_getProject",
    description: "Get a specific project.",
    method: "GET",
    path: "/projects/{projectId}",
    operationId: "GetProject",
    inputSchema: z.object({ projectId }).strict(),
    handler: (input: { projectId: string }, { client }) => client.getProject(input.projectId),
  }),
  defineTool({
    name: "customvision_updateProject",
    description: "Update a specific project.",
    method: "PATCH",
    path: "/projects/{projectId}",
    operationId: "UpdateProject",
    inputSchema: z.object({ projectId, project: projectSchema }).strict(),
    handler: (input: { projectId: string; project: Project }, { client }) =>
      client.updateProject(input.projectId, input.project),
  }),
  defineTool({
    name: "customvision_deleteImages",
    description: "Delete images from the set of training images.",
    method: "DELETE",
    path: "/projects/{projectId}/images",
    operationId: "DeleteImages",
    inputSchema: z.object({ projectId, imageIds: idList.describe("Ids of the images to be deleted. Limited to 256 images per batch.") }).strict(),
    handler: (input: { projectId: string; imageIds: string[] }, { client }) =>
      client.deleteImages(input.projectId, input.imageIds),
  }),
  defineTool({
    name: "customvision_createImagesFromData",
    description: "Add the provided images to the set of training images.",
    method: "POST",
    path: "/projects/{projectId}/images",
    operationId: "CreateImagesFromData",
    inputSchema: z
      .object({
        projectId,
        imageData: base64Data.describe("Base64 encoded image bytes sent as multipart form data."),
        tagIds: z.array(uuid).max(20).optional().describe("The tags ids with which to tag each image. Limited to 20."),
      })
      .strict(),
    handler: (input: { projectId: string; imageData: string; tagIds?: string[] }, { client }) =>
      client.createImagesFromData(input.projectId, input.imageData, input.tagIds),
  }),
  defineTool({
    name: "customvision_createImagesFromFiles",
    description: "Add the provided batch of images to the set of training images. Limited to 64 images and 20 tags.",
    method: "POST",
    path: "/projects/{projectId}/images/files",
    operationId: "CreateImagesFromFiles",
    inputSchema: z.object({ projectId, batch: imageFileCreateBatchSchema }).strict(),
    handler: (input: { projectId: string; batch: ImageFileCreateBatch }, { client }) =>
      client.createImagesFromFiles(input.projectId, input.batch),
  }),
  defineTool({
    name: "customvision_getImagesByIds",
    description: "Get images by id for a given project iteration.",
    method: "GET",
    path: "/projects/{projectId}/images/id",
    operationId: "GetImagesByIds",
    inputSchema: z
      .object({
        projectId,
        imageIds: z.array(uuid).max(256).optional().describe("The list of image ids to retrieve. Limited to 256."),
        iterationId: uuid.optional().describe("The iteration id. Defaults to workspace."),
      })
      .strict(),
    handler: (input: { projectId: string; imageIds?: string[]; iterationId?: string }, { client }) =>
      client.getImagesByIds(input.projectId, input.imageIds, input.iterationId),
  }),
  defineTool({
    name: "customvision_createImagesFromPredictions",
    description: "Add the specified predicted images to the set of training images. Limited to 64 images and 20 tags.",
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    operationId: "CreateImagesFromPredictions",
    inputSchema: z.object({ projectId, batch: imageIdCreateBatchSchema }).strict(),
    handler: (input: { projectId: string; batch: ImageIdCreateBatch }, { client }) =>
      client.createImagesFromPredictions(input.projectId, input.batch),
  }),
  defineTool({
    name: "customvision_deleteImageRegions",
    description: "Delete a set of image regions.",
    method: "DELETE",
    path: "/projects/{projectId}/images/regions",
    operationId: "DeleteImageRegions",
    inputSchema: z.object({ projectId, regionIds: idList.describe("Regions to delete. Limited to 64.") }).strict(),
    handler: (input: { projectId: string; regionIds: string[] }, { client }) =>
      client.deleteImageRegions(input.projectId, input.regionIds),
  }),
  defineTool({
    name: "customvision_createImageRegions",
    description: "Create a set of image regions. Limited to 64 entries in the batch.",
    method: "POST",
    path: "/projects/{projectId}/images/regions",
    operationId: "CreateImageRegions",
    inputSchema: z.object({ projectId, batch: imageRegionCreateBatchSchema }).strict(),
    handler: (input: { projectId: string; batch: ImageRegionCreateBatch }, { client }) =>
      client.createImageRegions(input.projectId, input.batch),
  }),
  defineTool({
    name: "customvision_getTaggedImages",
    description: "Get tagged images for a given project iteration.",
    method: "GET",
    path: "/projects/{projectId}/images/tagged",
    operationId: "GetTaggedImages",
    inputSchema: z.object({ projectId, ...imagesQueryShape }).strict(),
    handler: (input: { projectId: string } & ImagesQueryInput, { client }) =>
      client.getTaggedImages(input.projectId, input),
  }),
  defineTool({
    name: "customvision_getTaggedImageCount",
    description: "Gets the number of images tagged with the provided tag ids.",
    method: "GET",
    path: "/projects/{projectId}/images/tagged/count",
    operationId: "GetTaggedImageCount",
    inputSchema: z
      .object({
        projectId,
        iterationId: uuid.optional().describe("The iteration id. Defaults to workspace."),
        tagIds: z.array(uuid).max(20).optional().describe("A list of tags ids to filter the images to count."),
      })
      .strict(),
    handler: (input: { projectId: string; iterationId?: string; tagIds?: string[] }, { client }) =>
      client.getTaggedImageCount(input.projectId, input.iterationId, input.tagIds),
  }),
  defineTool({
    name: "customvision_deleteImageTags",
    description: "Remove a set of tags from a set of images.",
    method: "DELETE",
    path: "/projects/{projectId}/images/tags",
    operationId: "DeleteImageTags",
    inputSchema: z
      .object({
        projectId,
        imageIds: idList.describe("Image ids. Limited to 64 images."),
        tagIds: idList.describe("Tags to be deleted from the specified images. Limited to 20 tags."),
      })
      .strict(),
    handler: (input: { projectId: string; imageIds: string[]; tagIds: string[] }, { client }) =>
      client.deleteImageTags(input.projectId, input.imageIds, input.tagIds),
  }),
  defineTool({
    name: "customvision_createImageTags",
    description: "Associate a set of images with a set of tags. Limited to 128 tags per batch.",
    method: "POST",
    path: "/projects/{projectId}/images/tags",
    operationId: "CreateImageTags",
    inputSchema: z.object({ projectId, batch: imageTagCreateBatchSchema }).strict(),
    handler: (input: { projectId: string; batch: ImageTagCreateBatch }, { client }) =>
      client.createImageTags(input.projectId, input.batch),
  }),
  defineTool({
    name: "customvision_getUntaggedImages",
    description: "Get untagged images for a given project iteration.",
    method: "GET",
    path: "/projects/{projectId}/images/untagged",
    operationId: "GetUntaggedImages",
    inputSchema: z
      .object({
        projectId,
        iterationId: uuid.optional().describe("The iteration id. Defaults to workspace."),
        orderBy,
        take,
        skip,
      })
      .strict(),
    handler: (input: { projectId: string } & Omit<ImagesQueryInput, "tagIds">, { client }) =>
      client.getUntaggedImages(input.projectId, input),
  }),
  defineTool({
    name: "customvision_getUntaggedImageCount",
    description: "Gets the number of untagged images.",
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    operationId: "GetUntaggedImageCount",
    inputSchema: z
      .object({ projectId, iterationId: uuid.optional().describe("The iteration id. Defaults to workspace.") })
      .strict(),
    handler: (input: { projectId: string; iterationId?: string }, { client }) =>
      client.getUntaggedImageCount(input.projectId, input.iterationId),
  }),
  defineTool({
    name: "customvision_createImagesFromUrls",
    description: "Add the provided images urls to the set of training images. Limited to 64 images and 20 tags.",
    method: "POST",
    path: "/projects/{projectId}/images/urls",
    operationId: "CreateImagesFromUrls",
    inputSchema: z.object({ projectId, batch: imageUrlCreateBatchSchema }).strict(),
    handler: (input: { projectId: string; batch: ImageUrlCreateBatch }, { client }) =>
      client.createImagesFromUrls(input.projectId, input.batch),
  }),
  defineTool({
    name: "customvision_getIterations",
    description: "Get iterations for the project.",
    method: "GET",
    path: "/projects/{projectId}/iterations",
    operationId: "GetIterations",
    inputSchema: z.object({ projectId }).strict(),
    handler: (input: { projectId: string }, { client }) => client.getIterations(input.projectId),
  }),
  defineTool({
    name: "customvision_deleteIteration",
    description: "Delete a specific iteration of a project.",
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "DeleteIteration",
    inputSchema: z.object({ projectId, iterationId }).strict(),
    handler: (input: { projectId: string; iterationId: string }, { client }) =>
      client.deleteIteration(input.projectId, input.iterationId),
  }),
  defineTool({
    name: "customvision_getIteration",
    description: "Get a specific iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "GetIteration",
    inputSchema: z.object({ projectId, iterationId }).strict(),
    handler: (input: { projectId: string; iterationId: string }, { client }) =>
      client.getIteration(input.projectId, input.iterationId),
  }),
  defineTool({
    name: "customvision_updateIteration",
    description: "Update a specific iteration.",
    method: "PATCH",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "UpdateIteration",
    inputSchema: z.object({ projectId, iterationId, iteration: iterationSchema }).strict(),
    handler: (input: { projectId: string; iterationId: string; iteration: Iteration }, { client }) =>
      client.updateIteration(input.projectId, input.iterationId, input.iteration),
  }),
  defineTool({
    name: "customvision_getExports",
    description: "Get the list of exports for a specific iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "GetExports",
    inputSchema: z.object({ projectId, iterationId }).strict(),
    handler: (input: { projectId: string; iterationId: string }, { client }) =>
      client.getExports(input.projectId, input.iterationId),
  }),
  defineTool({
    name: "customvision_exportIteration",
    description: "Export a trained iteration.",
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "ExportIteration",
    inputSchema: z
      .object({
        projectId,
        iterationId,
        platform: label.describe("The target platform (coreml or tensorflow)."),
        flavor: label.optional().describe("The flavor of the target platform (Windows, Linux, ARM, or GPU)."),
      })
      .strict(),
    handler: (input: { projectId: string; iterationId: string; platform: string; flavor?: string }, { client }) =>
      client.exportIteration(input.projectId, input.iterationId, input.platform, input.flavor),
  }),
  defineTool({
    name: "customvision_getIterationPerformance",
    description: "Get detailed performance information about an iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance",
    operationId: "GetIterationPerformance",
    inputSchema: z
      .object({
        projectId,
        iterationId,
        threshold: z.number().min(0).max(1).optional().describe("The threshold used to determine true predictions."),
        overlapThreshold: z
          .number()
          .min(0)
          .max(1)
          .optional()
          .describe("If applicable, the bounding box overlap threshold used to determine true predictions."),
      })
      .strict(),
    handler: (
      input: { projectId: string; iterationId: string; threshold?: number; overlapThreshold?: number },
      { client }
    ) => client.getIterationPerformance(input.projectId, input.iterationId, input.threshold, input.overlapThreshold),
  }),
  defineTool({
    name: "customvision_getImagePerformances",
    description: "Get image with its prediction for a given project iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
    operationId: "GetImagePerformances",
    inputSchema: z
      .object({
        projectId,
        iterationId,
        tagIds: z.array(uuid).max(20).optional().describe("A list of tags ids to filter the images. Limited to 20."),
        orderBy,
        take,
        skip,
      })
      .strict(),
    handler: (
      input: { projectId: string; iterationId: string } & Omit<ImagesQueryInput, "iterationId">,
      { client }
    ) =>
      client.getImagePerformances(input.projectId, input.iterationId, {
        tagIds: input.tagIds,
        orderBy: input.orderBy,
        take: input.take,
        skip: input.skip,
      } satisfies IterationImageQuery),
  }),
  defineTool({
    name: "customvision_getImagePerformanceCount",
    description: "Gets the number of images tagged with the provided tag ids that have prediction results from training for the provided iteration.",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
    operationId: "GetImagePerformanceCount",
    inputSchema: z
      .object({
        projectId,
        iterationId,
        tagIds: z.array(uuid).max(20).optional().describe("A list of tags ids to filter the images to count."),
      })
      .strict(),
    handler: (input: { projectId: string; iterationId: string; tagIds?: string[] }, { client }) =>
      client.getImagePerformanceCount(input.projectId, input.iterationId, input.tagIds),
  }),
  defineTool({
    name: "customvision_deletePrediction",
    description: "Delete a set of predicted images and their associated prediction results.",
    method: "DELETE",
    path: "/projects/{projectId}/predictions",
    operationId: "DeletePrediction",
    inputSchema: z.object({ projectId, ids: idList.describe("The prediction ids. Limited to 64.") }).strict(),
    handler: (input: { projectId: string; ids: string[] }, { client }) =>
      client.deletePrediction(input.projectId, input.ids),
  }),
  defineTool({
    name: "customvision_queryPredictions",
    description: "Get images that were sent to your prediction endpoint.",
    method: "POST",
    path: "/projects/{projectId}/predictions/query",
    operationId: "QueryPredictions",
    inputSchema: z.object({ projectId, token: predictionQueryTokenSchema }).strict(),
    handler: (input: { projectId: string; token: PredictionQueryToken }, { client }) =>
      client.queryPredictions(input.projectId, input.token),
  }),
  defineTool({
    name: "customvision_quickTestImage",
    description: "Quick test an image.",
    method: "POST",
    path: "/projects/{projectId}/quicktest/image",
    operationId: "QuickTestImage",
    inputSchema: z
      .object({
        projectId,
        imageData: base64Data.describe("Base64 encoded image bytes sent as multipart form data."),
        iterationId: uuid.optional().describe("Optional iteration to evaluate against. Defaults to the project iteration."),
      })
      .strict(),
    handler: (input: { projectId: string; imageData: string; iterationId?: string }, { client }) =>
      client.quickTestImage(input.projectId, input.imageData, input.iterationId),
  }),
  defineTool({
    name: "customvision_quickTestImageUrl",
    description: "Quick test an image url.",
    method: "POST",
    path: "/projects/{projectId}/quicktest/url",
    operationId: "QuickTestImageUrl",
    inputSchema: z
      .object({
        projectId,
        imageUrl: imageUrlSchema,
        iterationId: uuid.optional().describe("Optional iteration to evaluate against. Defaults to the project iteration."),
      })
      .strict(),
    handler: (input: { projectId: string; imageUrl: ImageUrl; iterationId?: string }, { client }) =>
      client.quickTestImageUrl(input.projectId, input.imageUrl, input.iterationId),
  }),
  defineTool({
    name: "customvision_getTags",
    description: "Get the tags for a given project and iteration.",
    method: "GET",
    path: "/projects/{projectId}/tags",
    operationId: "GetTags",
    inputSchema: z
      .object({ projectId, iterationId: uuid.optional().describe("The iteration id. Defaults to workspace.") })
      .strict(),
    handler: (input: { projectId: string; iterationId?: string }, { client }) =>
      client.getTags(input.projectId, input.iterationId),
  }),
  defineTool({
    name: "customvision_createTag",
    description: "Create a tag for the project.",
    method: "POST",
    path: "/projects/{projectId}/tags",
    operationId: "CreateTag",
    inputSchema: z
      .object({
        projectId,
        name: label.describe("The tag name."),
        description: freeText.optional().describe("Optional description for the tag."),
      })
      .strict(),
    handler: (input: { projectId: string; name: string; description?: string }, { client }) =>
      client.createTag(input.projectId, input.name, input.description),
  }),
  defineTool({
    name: "customvision_deleteTag",
    description: "Delete a tag from the project.",
    method: "DELETE",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "DeleteTag",
    inputSchema: z.object({ projectId, tagId }).strict(),
    handler: (input: { projectId: string; tagId: string }, { client }) =>
      client.deleteTag(input.projectId, input.tagId),
  }),
  defineTool({
    name: "customvision_getTag",
    description: "Get information about a specific tag.",
    method: "GET",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "GetTag",
    inputSchema: z
      .object({
        projectId,
        tagId,
        iterationId: uuid.optional().describe("The iteration to retrieve this tag from. Optional, defaults to current training set."),
      })
      .strict(),
    handler: (input: { projectId: string; tagId: string; iterationId?: string }, { client }) =>
      client.getTag(input.projectId, input.tagId, input.iterationId),
  }),
  defineTool({
    name: "customvision_updateTag",
    description: "Update a tag.",
    method: "PATCH",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "UpdateTag",
    inputSchema: z.object({ projectId, tagId, tag: tagSchema }).strict(),
    handler: (input: { projectId: string; tagId: string; tag: Tag }, { client }) =>
      client.updateTag(input.projectId, input.tagId, input.tag),
  }),
  defineTool({
    name: "customvision_trainProject",
    description: "Queues project for training.",
    method: "POST",
    path: "/projects/{projectId}/train",
    operationId: "TrainProject",
    inputSchema: z.object({ projectId }).strict(),
    handler: (input: { projectId: string }, { client }) => client.trainProject(input.projectId),
  }),
  defineTool({
    name: "customvision_getImageRegionProposals",
    description: "Get region proposals for an image. Returns empty array if no proposals are found.",
    method: "POST",
    path: "/{projectId}/images/{imageId}/regionproposals",
    operationId: "GetImageRegionProposals",
    inputSchema: z.object({ projectId, imageId }).strict(),
    handler: (input: { projectId: string; imageId: string }, { client }) =>
      client.getImageRegionProposals(input.projectId, input.imageId),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TrainingClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
