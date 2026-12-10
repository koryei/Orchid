import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Custom Vision Training API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-training-3.0-openapi";
const SERVER_VERSION = "3.0";

const exportPlatform = z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]);
const exportFlavor = z.enum(["Linux", "Windows", "ONNX10", "ONNX12", "ARM"]);
const orderBy = z.enum(["Newest", "Oldest"]);
const projectId = z.string().min(1).describe("Project id (uuid).");
const iterationId = z.string().min(1).describe("Iteration id (uuid).");
const tagId = z.string().min(1).describe("Tag id (uuid).");
const optionalIterationId = z.string().min(1).optional().describe("Iteration id; defaults to the workspace.");
const tagIdList = z.array(z.string().min(1)).optional().describe("Tag ids filter (and/or relationship).");
const take = z.number().int().min(0).max(256).optional().describe("Maximum number of images to return.");
const skip = z.number().int().min(0).optional().describe("Number of images to skip.");
const emptySchema = z.object({}).strict();

const regionEntry = z
  .object({
    tagId: z.string().min(1),
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  })
  .strict();

const projectBody = z
  .object({
    name: z.string().optional().describe("Project name."),
    description: z.string().optional().describe("Project description."),
    settings: z
      .object({
        domainId: z.string().optional(),
        classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
        targetExportPlatforms: z.array(exportPlatform).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Project model to update.");

const iterationBody = z
  .object({
    name: z.string().optional().describe("Iteration name."),
  })
  .strict()
  .describe("Iteration model to update.");

const tagBody = z
  .object({
    name: z.string().optional().describe("Tag name."),
    description: z.string().optional().describe("Tag description."),
    type: z.enum(["Regular", "Negative"]).optional(),
  })
  .strict()
  .describe("Tag model to update.");

const imageIdBatch = z
  .object({
    images: z
      .array(
        z
          .object({
            id: z.string().min(1).describe("Image id (uuid)."),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionEntry).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict()
  .describe("Image and tag ids. Limited to 64 images and 20 tags per batch.");

const imageFileBatch = z
  .object({
    images: z
      .array(
        z
          .object({
            contents: z.string().min(1).describe("Base64-encoded file contents."),
            name: z.string().min(1).describe("File name."),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionEntry).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict()
  .describe("Batch of image files. Limited to 64 images and 20 tags per batch.");

const imageRegionBatch = z
  .object({
    regions: z
      .array(
        z
          .object({
            imageId: z.string().min(1),
            tagId: z.string().min(1),
            left: z.number(),
            top: z.number(),
            width: z.number(),
            height: z.number(),
          })
          .strict()
      )
      .optional(),
  })
  .strict()
  .describe("Batch of image regions with bounding boxes. Limited to 64 entries.");

const imageTagBatch = z
  .object({
    tags: z
      .array(
        z
          .object({
            imageId: z.string().min(1),
            tagId: z.string().min(1),
          })
          .strict()
      )
      .optional(),
  })
  .strict()
  .describe("Batch of image tag associations. Limited to 128 tags per batch.");

const imageUrlBatch = z
  .object({
    images: z
      .array(
        z
          .object({
            url: z.string().min(1),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionEntry).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict()
  .describe("Image urls and tag ids. Limited to 64 images and 20 tags per batch.");

const predictionQueryToken = z
  .object({
    application: z.string().optional(),
    continuation: z.string().optional(),
    endTime: z.string().optional().describe("ISO-8601 end time filter."),
    iterationId: z.string().optional(),
    maxCount: z.number().int().optional(),
    orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
    session: z.string().optional(),
    startTime: z.string().optional().describe("ISO-8601 start time filter."),
    tags: z
      .array(
        z
          .object({
            id: z.string().min(1),
            maxThreshold: z.number(),
            minThreshold: z.number(),
          })
          .strict()
      )
      .optional(),
  })
  .strict()
  .describe("Parameters used to query the predictions. Limited to combining 2 tags.");

const imageUrl = z
  .object({
    url: z.string().min(1).describe("Url of the image to evaluate."),
  })
  .strict();

/** Decode base64 into an ArrayBuffer suitable for `Blob` construction. */
export function decodeBase64(value: string): ArrayBuffer {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    view[index] = binary.charCodeAt(index);
  }
  return buffer;
}

interface ToolDefinition<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly execute: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? String(data));
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input (${detail})`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<S extends z.ZodTypeAny>(client: OrchidClient, def: ToolDefinition<S>): McpTool<S> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, (parsed) => def.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "get_domains",
      description: "Get a list of the available domains (GET /domains).",
      method: "GET",
      path: "/domains",
      operationId: "GetDomains",
      inputSchema: emptySchema,
      execute: async (c) => c.getDomains(),
    }),
    defineTool(client, {
      name: "get_domain",
      description: "Get information about a specific domain (GET /domains/{domainId}).",
      method: "GET",
      path: "/domains/{domainId}",
      operationId: "GetDomain",
      inputSchema: z.object({ domainId: z.string().min(1).describe("The id of the domain (uuid).") }).strict(),
      execute: async (c, input) => c.getDomain(input.domainId),
    }),
    defineTool(client, {
      name: "get_projects",
      description: "Get your projects (GET /projects).",
      method: "GET",
      path: "/projects",
      operationId: "GetProjects",
      inputSchema: emptySchema,
      execute: async (c) => c.getProjects(),
    }),
    defineTool(client, {
      name: "create_project",
      description: "Create a project (POST /projects).",
      method: "POST",
      path: "/projects",
      operationId: "CreateProject",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Name of the project."),
          description: z.string().optional().describe("The description of the project."),
          domainId: z.string().min(1).optional().describe("The id of the domain to use; defaults to General."),
          classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
          targetExportPlatforms: z.array(exportPlatform).optional(),
        })
        .strict(),
      execute: async (c, input) =>
        c.createProject({
          name: input.name,
          description: input.description,
          domainId: input.domainId,
          classificationType: input.classificationType,
          targetExportPlatforms: input.targetExportPlatforms,
        }),
    }),
    defineTool(client, {
      name: "delete_project",
      description: "Delete a specific project (DELETE /projects/{projectId}).",
      method: "DELETE",
      path: "/projects/{projectId}",
      operationId: "DeleteProject",
      inputSchema: z.object({ projectId }).strict(),
      execute: async (c, input) => c.deleteProject(input.projectId),
    }),
    defineTool(client, {
      name: "get_project",
      description: "Get a specific project (GET /projects/{projectId}).",
      method: "GET",
      path: "/projects/{projectId}",
      operationId: "GetProject",
      inputSchema: z.object({ projectId }).strict(),
      execute: async (c, input) => c.getProject(input.projectId),
    }),
    defineTool(client, {
      name: "update_project",
      description: "Update a specific project (PATCH /projects/{projectId}).",
      method: "PATCH",
      path: "/projects/{projectId}",
      operationId: "UpdateProject",
      inputSchema: z.object({ projectId, project: projectBody }).strict(),
      execute: async (c, input) => c.updateProject(input.projectId, input.project),
    }),
    defineTool(client, {
      name: "delete_images",
      description: "Delete images from the set of training images (DELETE /projects/{projectId}/images).",
      method: "DELETE",
      path: "/projects/{projectId}/images",
      operationId: "DeleteImages",
      inputSchema: z
        .object({
          projectId,
          imageIds: z.array(z.string().min(1)).max(256).describe("Ids of the images to be deleted."),
        })
        .strict(),
      execute: async (c, input) => c.deleteImages(input.projectId, input.imageIds),
    }),
    defineTool(client, {
      name: "create_images_from_data",
      description:
        "Add the provided images to the set of training images (POST /projects/{projectId}/images, multipart/form-data).",
      method: "POST",
      path: "/projects/{projectId}/images",
      operationId: "CreateImagesFromData",
      inputSchema: z
        .object({
          projectId,
          imageData: z.string().min(1).describe("Base64-encoded image bytes (JPEG, GIF, PNG or BMP, max 6MB)."),
          tagIds: z.array(z.string().min(1)).max(20).optional().describe("The tag ids with which to tag the image."),
        })
        .strict(),
      execute: async (c, input) =>
        c.createImagesFromData(input.projectId, new Blob([decodeBase64(input.imageData)]), { tagIds: input.tagIds }),
    }),
    defineTool(client, {
      name: "create_images_from_files",
      description:
        "Add the provided batch of images to the set of training images (POST /projects/{projectId}/images/files).",
      method: "POST",
      path: "/projects/{projectId}/images/files",
      operationId: "CreateImagesFromFiles",
      inputSchema: z.object({ projectId, batch: imageFileBatch }).strict(),
      execute: async (c, input) => c.createImagesFromFiles(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_images_by_ids",
      description: "Get images by id for a given project iteration (GET /projects/{projectId}/images/id).",
      method: "GET",
      path: "/projects/{projectId}/images/id",
      operationId: "GetImagesByIds",
      inputSchema: z
        .object({
          projectId,
          imageIds: z.array(z.string().min(1)).max(256).optional().describe("The list of image ids to retrieve."),
          iterationId: optionalIterationId,
        })
        .strict(),
      execute: async (c, input) =>
        c.getImagesByIds(input.projectId, { imageIds: input.imageIds, iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "create_images_from_predictions",
      description:
        "Add the specified predicted images to the set of training images (POST /projects/{projectId}/images/predictions).",
      method: "POST",
      path: "/projects/{projectId}/images/predictions",
      operationId: "CreateImagesFromPredictions",
      inputSchema: z.object({ projectId, batch: imageIdBatch }).strict(),
      execute: async (c, input) => c.createImagesFromPredictions(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "delete_image_regions",
      description: "Delete a set of image regions (DELETE /projects/{projectId}/images/regions).",
      method: "DELETE",
      path: "/projects/{projectId}/images/regions",
      operationId: "DeleteImageRegions",
      inputSchema: z
        .object({
          projectId,
          regionIds: z.array(z.string().min(1)).max(64).describe("Regions to delete. Limited to 64."),
        })
        .strict(),
      execute: async (c, input) => c.deleteImageRegions(input.projectId, input.regionIds),
    }),
    defineTool(client, {
      name: "create_image_regions",
      description: "Create a set of image regions (POST /projects/{projectId}/images/regions).",
      method: "POST",
      path: "/projects/{projectId}/images/regions",
      operationId: "CreateImageRegions",
      inputSchema: z.object({ projectId, batch: imageRegionBatch }).strict(),
      execute: async (c, input) => c.createImageRegions(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_tagged_images",
      description: "Get tagged images for a given project iteration (GET /projects/{projectId}/images/tagged).",
      method: "GET",
      path: "/projects/{projectId}/images/tagged",
      operationId: "GetTaggedImages",
      inputSchema: z
        .object({ projectId, iterationId: optionalIterationId, tagIds: tagIdList, orderBy: orderBy.optional(), take, skip })
        .strict(),
      execute: async (c, input) =>
        c.getTaggedImages(input.projectId, {
          iterationId: input.iterationId,
          tagIds: input.tagIds,
          orderBy: input.orderBy,
          take: input.take,
          skip: input.skip,
        }),
    }),
    defineTool(client, {
      name: "get_tagged_image_count",
      description:
        "Gets the number of images tagged with the provided tag ids (GET /projects/{projectId}/images/tagged/count).",
      method: "GET",
      path: "/projects/{projectId}/images/tagged/count",
      operationId: "GetTaggedImageCount",
      inputSchema: z.object({ projectId, iterationId: optionalIterationId, tagIds: tagIdList }).strict(),
      execute: async (c, input) =>
        c.getTaggedImageCount(input.projectId, { iterationId: input.iterationId, tagIds: input.tagIds }),
    }),
    defineTool(client, {
      name: "delete_image_tags",
      description: "Remove a set of tags from a set of images (DELETE /projects/{projectId}/images/tags).",
      method: "DELETE",
      path: "/projects/{projectId}/images/tags",
      operationId: "DeleteImageTags",
      inputSchema: z
        .object({
          projectId,
          imageIds: z.array(z.string().min(1)).max(64).describe("Image ids. Limited to 64 images."),
          tagIds: z.array(z.string().min(1)).max(20).describe("Tags to be deleted. Limited to 20 tags."),
        })
        .strict(),
      execute: async (c, input) => c.deleteImageTags(input.projectId, input.imageIds, input.tagIds),
    }),
    defineTool(client, {
      name: "create_image_tags",
      description: "Associate a set of images with a set of tags (POST /projects/{projectId}/images/tags).",
      method: "POST",
      path: "/projects/{projectId}/images/tags",
      operationId: "CreateImageTags",
      inputSchema: z.object({ projectId, batch: imageTagBatch }).strict(),
      execute: async (c, input) => c.createImageTags(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_untagged_images",
      description: "Get untagged images for a given project iteration (GET /projects/{projectId}/images/untagged).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged",
      operationId: "GetUntaggedImages",
      inputSchema: z
        .object({ projectId, iterationId: optionalIterationId, orderBy: orderBy.optional(), take, skip })
        .strict(),
      execute: async (c, input) =>
        c.getUntaggedImages(input.projectId, {
          iterationId: input.iterationId,
          orderBy: input.orderBy,
          take: input.take,
          skip: input.skip,
        }),
    }),
    defineTool(client, {
      name: "get_untagged_image_count",
      description: "Gets the number of untagged images (GET /projects/{projectId}/images/untagged/count).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged/count",
      operationId: "GetUntaggedImageCount",
      inputSchema: z.object({ projectId, iterationId: optionalIterationId }).strict(),
      execute: async (c, input) => c.getUntaggedImageCount(input.projectId, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "create_images_from_urls",
      description: "Add the provided image urls to the set of training images (POST /projects/{projectId}/images/urls).",
      method: "POST",
      path: "/projects/{projectId}/images/urls",
      operationId: "CreateImagesFromUrls",
      inputSchema: z.object({ projectId, batch: imageUrlBatch }).strict(),
      execute: async (c, input) => c.createImagesFromUrls(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_image_region_proposals",
      description:
        "Get region proposals for an image, with confidences (POST /projects/{projectId}/images/{imageId}/regionproposals).",
      method: "POST",
      path: "/projects/{projectId}/images/{imageId}/regionproposals",
      operationId: "GetImageRegionProposals",
      inputSchema: z.object({ projectId, imageId: z.string().min(1).describe("The image id (uuid).") }).strict(),
      execute: async (c, input) => c.getImageRegionProposals(input.projectId, input.imageId),
    }),
    defineTool(client, {
      name: "get_iterations",
      description: "Get iterations for the project (GET /projects/{projectId}/iterations).",
      method: "GET",
      path: "/projects/{projectId}/iterations",
      operationId: "GetIterations",
      inputSchema: z.object({ projectId }).strict(),
      execute: async (c, input) => c.getIterations(input.projectId),
    }),
    defineTool(client, {
      name: "delete_iteration",
      description: "Delete a specific iteration of a project (DELETE /projects/{projectId}/iterations/{iterationId}).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "DeleteIteration",
      inputSchema: z.object({ projectId, iterationId }).strict(),
      execute: async (c, input) => c.deleteIteration(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "get_iteration",
      description: "Get a specific iteration (GET /projects/{projectId}/iterations/{iterationId}).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "GetIteration",
      inputSchema: z.object({ projectId, iterationId }).strict(),
      execute: async (c, input) => c.getIteration(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "update_iteration",
      description: "Update a specific iteration (PATCH /projects/{projectId}/iterations/{iterationId}).",
      method: "PATCH",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "UpdateIteration",
      inputSchema: z.object({ projectId, iterationId, iteration: iterationBody }).strict(),
      execute: async (c, input) => c.updateIteration(input.projectId, input.iterationId, input.iteration),
    }),
    defineTool(client, {
      name: "get_exports",
      description:
        "Get the list of exports for a specific iteration (GET /projects/{projectId}/iterations/{iterationId}/export).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "GetExports",
      inputSchema: z.object({ projectId, iterationId }).strict(),
      execute: async (c, input) => c.getExports(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "export_iteration",
      description: "Export a trained iteration (POST /projects/{projectId}/iterations/{iterationId}/export).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "ExportIteration",
      inputSchema: z
        .object({ projectId, iterationId, platform: exportPlatform, flavor: exportFlavor.optional() })
        .strict(),
      execute: async (c, input) =>
        c.exportIteration(input.projectId, input.iterationId, input.platform, input.flavor),
    }),
    defineTool(client, {
      name: "get_iteration_performance",
      description:
        "Get detailed performance information about an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance",
      operationId: "GetIterationPerformance",
      inputSchema: z
        .object({
          projectId,
          iterationId,
          threshold: z.number().optional().describe("Threshold used to determine true predictions."),
          overlapThreshold: z.number().optional().describe("Bounding box overlap threshold."),
        })
        .strict(),
      execute: async (c, input) =>
        c.getIterationPerformance(input.projectId, input.iterationId, {
          threshold: input.threshold,
          overlapThreshold: input.overlapThreshold,
        }),
    }),
    defineTool(client, {
      name: "get_image_performances",
      description:
        "Get images with their predictions for a given project iteration (GET /projects/{projectId}/iterations/{iterationId}/performance/images).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
      operationId: "GetImagePerformances",
      inputSchema: z
        .object({ projectId, iterationId, tagIds: tagIdList, orderBy: orderBy.optional(), take, skip })
        .strict(),
      execute: async (c, input) =>
        c.getImagePerformances(input.projectId, input.iterationId, {
          tagIds: input.tagIds,
          orderBy: input.orderBy,
          take: input.take,
          skip: input.skip,
        }),
    }),
    defineTool(client, {
      name: "get_image_performance_count",
      description:
        "Gets the number of images tagged with the provided tag ids that have prediction results (GET /projects/{projectId}/iterations/{iterationId}/performance/images/count).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      operationId: "GetImagePerformanceCount",
      inputSchema: z.object({ projectId, iterationId, tagIds: tagIdList }).strict(),
      execute: async (c, input) => c.getImagePerformanceCount(input.projectId, input.iterationId, input.tagIds),
    }),
    defineTool(client, {
      name: "unpublish_iteration",
      description: "Unpublish a specific iteration (DELETE /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "UnpublishIteration",
      inputSchema: z.object({ projectId, iterationId }).strict(),
      execute: async (c, input) => c.unpublishIteration(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "publish_iteration",
      description: "Publish a specific iteration (POST /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "PublishIteration",
      inputSchema: z
        .object({
          projectId,
          iterationId,
          publishName: z.string().min(1).describe("The name to give the published iteration."),
          predictionId: z.string().min(1).describe("The id of the prediction resource to publish to."),
        })
        .strict(),
      execute: async (c, input) =>
        c.publishIteration(input.projectId, input.iterationId, input.publishName, input.predictionId),
    }),
    defineTool(client, {
      name: "delete_prediction",
      description:
        "Delete a set of predicted images and their prediction results (DELETE /projects/{projectId}/predictions).",
      method: "DELETE",
      path: "/projects/{projectId}/predictions",
      operationId: "DeletePrediction",
      inputSchema: z
        .object({
          projectId,
          ids: z.array(z.string().min(1)).max(64).describe("The prediction ids. Limited to 64."),
        })
        .strict(),
      execute: async (c, input) => c.deletePrediction(input.projectId, input.ids),
    }),
    defineTool(client, {
      name: "query_predictions",
      description: "Get images that were sent to your prediction endpoint (POST /projects/{projectId}/predictions/query).",
      method: "POST",
      path: "/projects/{projectId}/predictions/query",
      operationId: "QueryPredictions",
      inputSchema: z.object({ projectId, token: predictionQueryToken }).strict(),
      execute: async (c, input) => c.queryPredictions(input.projectId, input.token),
    }),
    defineTool(client, {
      name: "quick_test_image",
      description: "Quick test an image (POST /projects/{projectId}/quicktest/image).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/image",
      operationId: "QuickTestImage",
      inputSchema: z
        .object({
          projectId,
          imageData: z.string().min(1).describe("Base64-encoded image bytes (JPEG, GIF, PNG or BMP, max 6MB)."),
          iterationId: optionalIterationId,
        })
        .strict(),
      execute: async (c, input) =>
        c.quickTestImage(input.projectId, new Blob([decodeBase64(input.imageData)]), {
          iterationId: input.iterationId,
        }),
    }),
    defineTool(client, {
      name: "quick_test_image_url",
      description: "Quick test an image url (POST /projects/{projectId}/quicktest/url).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/url",
      operationId: "QuickTestImageUrl",
      inputSchema: z.object({ projectId, imageUrl, iterationId: optionalIterationId }).strict(),
      execute: async (c, input) => c.quickTestImageUrl(input.projectId, input.imageUrl, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "get_tags",
      description: "Get the tags for a given project and iteration (GET /projects/{projectId}/tags).",
      method: "GET",
      path: "/projects/{projectId}/tags",
      operationId: "GetTags",
      inputSchema: z.object({ projectId, iterationId: optionalIterationId }).strict(),
      execute: async (c, input) => c.getTags(input.projectId, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "create_tag",
      description: "Create a tag for the project (POST /projects/{projectId}/tags).",
      method: "POST",
      path: "/projects/{projectId}/tags",
      operationId: "CreateTag",
      inputSchema: z
        .object({
          projectId,
          name: z.string().min(1).describe("The tag name."),
          description: z.string().optional().describe("Optional description for the tag."),
          type: z.enum(["Regular", "Negative"]).optional().describe("Optional type for the tag."),
        })
        .strict(),
      execute: async (c, input) =>
        c.createTag(input.projectId, { name: input.name, description: input.description, type: input.type }),
    }),
    defineTool(client, {
      name: "delete_tag",
      description: "Delete a tag from the project (DELETE /projects/{projectId}/tags/{tagId}).",
      method: "DELETE",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "DeleteTag",
      inputSchema: z.object({ projectId, tagId }).strict(),
      execute: async (c, input) => c.deleteTag(input.projectId, input.tagId),
    }),
    defineTool(client, {
      name: "get_tag",
      description: "Get information about a specific tag (GET /projects/{projectId}/tags/{tagId}).",
      method: "GET",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "GetTag",
      inputSchema: z.object({ projectId, tagId, iterationId: optionalIterationId }).strict(),
      execute: async (c, input) => c.getTag(input.projectId, input.tagId, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "update_tag",
      description: "Update a tag (PATCH /projects/{projectId}/tags/{tagId}).",
      method: "PATCH",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "UpdateTag",
      inputSchema: z.object({ projectId, tagId, tag: tagBody }).strict(),
      execute: async (c, input) => c.updateTag(input.projectId, input.tagId, input.tag),
    }),
    defineTool(client, {
      name: "train_project",
      description: "Queues project for training (POST /projects/{projectId}/train).",
      method: "POST",
      path: "/projects/{projectId}/train",
      operationId: "TrainProject",
      inputSchema: z
        .object({
          projectId,
          trainingType: z.enum(["Regular", "Advanced"]).optional(),
          reservedBudgetInHours: z.number().int().optional(),
          forceTrain: z.boolean().optional(),
          notificationEmailAddress: z.string().optional(),
        })
        .strict(),
      execute: async (c, input) =>
        c.trainProject(input.projectId, {
          trainingType: input.trainingType,
          reservedBudgetInHours: input.reservedBudgetInHours,
          forceTrain: input.forceTrain,
          notificationEmailAddress: input.notificationEmailAddress,
        }),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
