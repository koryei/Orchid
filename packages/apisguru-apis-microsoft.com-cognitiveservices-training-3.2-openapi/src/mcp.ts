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

/** Summary row returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Training API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi";
const SERVER_VERSION = "3.2.0";

const id = (description: string): z.ZodString => z.string().min(1).describe(description);
const idList = (description: string): z.ZodArray<z.ZodString> =>
  z.array(z.string().min(1)).describe(description);
const flag = (description: string): z.ZodOptional<z.ZodBoolean> =>
  z.boolean().optional().describe(description);
const count = (description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(0).optional().describe(description);

const projectId = id("The project id (UUID).");
const iterationId = id("The iteration id (UUID).");

const projectPath = z.object({ projectId }).strict();
const iterationPath = z.object({ projectId, iterationId }).strict();

const boundingBoxSchema = z
  .object({
    left: z.number().describe("Coordinate of the left boundary."),
    top: z.number().describe("Coordinate of the top boundary."),
    width: z.number().describe("Width."),
    height: z.number().describe("Height."),
  })
  .strict();

const predictionSchema = z
  .object({
    tagId: id("Id of the predicted tag.").optional(),
    tagName: z.string().nullable().optional(),
    probability: z.number().optional(),
    boundingBox: boundingBoxSchema.optional(),
  })
  .strict();

const regionSchema = z
  .object({
    tagId: id("Id of the tag associated with this region."),
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  })
  .strict();

const projectSettingsSchema = z
  .object({
    domainId: id("The id of the Domain to use with this project."),
    classificationType: z.enum(["Multiclass", "Multilabel"]).nullable().optional(),
    targetExportPlatforms: z.array(z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"])).optional(),
    detectionParameters: z.string().optional(),
    useNegativeSet: z.boolean().nullable().optional(),
    imageProcessingSettings: z
      .object({ augmentationMethods: z.record(z.boolean()).nullable().optional() })
      .strict()
      .optional(),
  })
  .strict();

const projectSchema = z
  .object({
    id: id("The project id.").optional(),
    name: z.string().min(1).describe("The name of the project."),
    description: z.string().nullable().describe("The description of the project."),
    settings: projectSettingsSchema,
    created: z.string().optional(),
    lastModified: z.string().optional(),
    thumbnailUri: z.string().optional(),
    drModeEnabled: z.boolean().nullable().optional(),
    status: z.enum(["Succeeded", "Importing", "Failed"]).optional(),
  })
  .strict();

const tagSchema = z
  .object({
    id: id("The Tag ID.").optional(),
    name: z.string().min(1).describe("The name of the tag."),
    description: z.string().nullable().describe("The description of the tag."),
    type: z.enum(["Regular", "Negative"]).describe("The type of the tag."),
    imageCount: z.number().int().optional(),
  })
  .strict();

const iterationSchema = z
  .object({
    id: id("The iteration id.").optional(),
    name: z.string().min(1).describe("The name of the iteration."),
    status: z.string().optional(),
    created: z.string().optional(),
    lastModified: z.string().optional(),
    trainedAt: z.string().nullable().optional(),
    projectId: id("The project id of the iteration.").optional(),
    exportable: z.boolean().optional(),
    exportableTo: z.array(z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"])).optional(),
    domainId: id("The domain the iteration was trained on.").nullable().optional(),
    classificationType: z.enum(["Multiclass", "Multilabel"]).nullable().optional(),
    trainingType: z.enum(["Regular", "Advanced"]).optional(),
    reservedBudgetInHours: z.number().int().optional(),
    publishName: z.string().optional(),
    originalPublishResourceId: z.string().optional(),
    trainingTimeInMinutes: z.number().int().optional(),
  })
  .strict();

const imageTagCreateBatchSchema = z
  .object({
    tags: z
      .array(
        z
          .object({
            imageId: id("Id of the image.").optional(),
            tagId: id("Id of the tag.").optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const imageRegionCreateBatchSchema = z
  .object({
    regions: z.array(regionSchema.extend({ imageId: id("Id of the image.") }).strict()).optional(),
  })
  .strict();

const suggestedQueryTokenSchema = z
  .object({
    tagIds: idList("Existing TagIds in project to filter suggested tags on.").optional(),
    threshold: z.number().optional().describe("Confidence threshold to filter suggested tags on."),
    session: z.string().optional().describe("SessionId for database query."),
    continuation: z.string().optional().describe("Continuation Id for database pagination."),
    maxCount: count("Maximum number of results to return."),
    sortBy: z.enum(["UncertaintyAscending", "UncertaintyDescending"]).optional(),
  })
  .strict();

const tagFilterSchema = z
  .object({
    tagIds: idList("Existing TagIds in project to get suggested tags count for.").optional(),
    threshold: z.number().optional().describe("Confidence threshold to filter suggested tags on."),
  })
  .strict();

const predictionQueryTokenSchema = z
  .object({
    session: z.string().optional(),
    continuation: z.string().optional(),
    maxCount: count("Maximum number of results."),
    orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
    tags: z
      .array(
        z
          .object({
            id: id("Tag id.").optional(),
            minThreshold: z.number().optional(),
            maxThreshold: z.number().optional(),
          })
          .strict()
      )
      .optional(),
    iterationId: id("Iteration id.").nullable().optional(),
    startTime: z.string().nullable().optional(),
    endTime: z.string().nullable().optional(),
    application: z.string().optional(),
  })
  .strict();

const imageUrlSchema = z.object({ url: z.string().url().describe("Url of the image.") }).strict();

const imageFileCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            name: z.string().optional(),
            contents: z.string().optional().describe("Base64 encoded file contents."),
            tagIds: idList("Tag ids applied to this image.").optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: idList("Tag ids applied to every image of the batch.").optional(),
  })
  .strict();

const imageIdCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            id: id("Id of the image.").optional(),
            tagIds: idList("Tag ids applied to this image.").optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: idList("Tag ids applied to every image of the batch.").optional(),
  })
  .strict();

const imageUrlCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            url: z.string().url().describe("Url of the image."),
            tagIds: idList("Tag ids applied to this image.").optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: idList("Tag ids applied to every image of the batch.").optional(),
  })
  .strict();

const imageListSchema = z
  .object({
    projectId,
    iterationId: id("The iteration id. Defaults to workspace.").optional(),
    tagIds: idList("Tag ids used to filter the images.").optional(),
    orderBy: z.enum(["Newest", "Oldest"]).optional().describe("The ordering. Defaults to newest."),
    take: count("Maximum number of images to return (default 50, max 256)."),
    skip: count("Number of images to skip before beginning the batch."),
  })
  .strict();

const iterationListSchema = z
  .object({
    projectId,
    iterationId,
    tagIds: idList("Tag ids used to filter the images.").optional(),
    orderBy: z.enum(["Newest", "Oldest"]).optional(),
    take: count("Maximum number of images to return (default 50, max 256)."),
    skip: count("Number of images to skip before beginning the batch."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

async function runTool<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema,
    handler: (input: unknown) => runTool(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "get_domains",
        description: "Get a list of the available domains.",
        method: "GET",
        path: "/domains",
        operationId: "GetDomains",
      },
      z.object({}).strict(),
      () => client.getDomains()
    ),
    tool(
      {
        name: "get_domain",
        description: "Get information about a specific domain.",
        method: "GET",
        path: "/domains/{domainId}",
        operationId: "GetDomain",
      },
      z.object({ domainId: id("The id of the domain to get information about.") }).strict(),
      (parsed) => client.getDomain(parsed.domainId)
    ),
    tool(
      {
        name: "get_projects",
        description: "Get your projects.",
        method: "GET",
        path: "/projects",
        operationId: "GetProjects",
      },
      z.object({}).strict(),
      () => client.getProjects()
    ),
    tool(
      {
        name: "create_project",
        description: "Create a project.",
        method: "POST",
        path: "/projects",
        operationId: "CreateProject",
      },
      z
        .object({
          name: z.string().min(1).describe("Name of the project."),
          description: z.string().optional().describe("The description of the project."),
          domainId: id("The id of the domain to use for this project. Defaults to General.").optional(),
          classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
          targetExportPlatforms: z
            .array(z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]))
            .optional(),
        })
        .strict(),
      (parsed) => client.createProject(parsed)
    ),
    tool(
      {
        name: "import_project",
        description: "Imports a project from an export token.",
        method: "POST",
        path: "/projects/import",
        operationId: "ImportProject",
      },
      z.object({ token: id("Token generated from the export project call.") }).strict(),
      (parsed) => client.importProject(parsed.token)
    ),
    tool(
      {
        name: "delete_project",
        description: "Delete a specific project.",
        method: "DELETE",
        path: "/projects/{projectId}",
        operationId: "DeleteProject",
      },
      projectPath,
      (parsed) => client.deleteProject(parsed.projectId)
    ),
    tool(
      {
        name: "get_project",
        description: "Get a specific project.",
        method: "GET",
        path: "/projects/{projectId}",
        operationId: "GetProject",
      },
      projectPath,
      (parsed) => client.getProject(parsed.projectId)
    ),
    tool(
      {
        name: "update_project",
        description: "Update a specific project.",
        method: "PATCH",
        path: "/projects/{projectId}",
        operationId: "UpdateProject",
      },
      z.object({ projectId, project: projectSchema }).strict(),
      (parsed) => client.updateProject(parsed.projectId, parsed.project)
    ),
    tool(
      {
        name: "export_project",
        description: "Exports a project.",
        method: "GET",
        path: "/projects/{projectId}/export",
        operationId: "ExportProject",
      },
      projectPath,
      (parsed) => client.exportProject(parsed.projectId)
    ),
    tool(
      {
        name: "delete_images",
        description: "Delete images from the set of training images.",
        method: "DELETE",
        path: "/projects/{projectId}/images",
        operationId: "DeleteImages",
      },
      z
        .object({
          projectId,
          imageIds: idList("Ids of the images to be deleted. Limited to 256 images per batch.").optional(),
          allImages: flag("Delete all images."),
          allIterations: flag("Remove these images from all iterations."),
        })
        .strict(),
      (parsed) => client.deleteImages(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "create_images_from_data",
        description: "Add the provided images to the set of training images.",
        method: "POST",
        path: "/projects/{projectId}/images",
        operationId: "CreateImagesFromData",
      },
      z
        .object({
          projectId,
          imageData: id("Binary image data (JPEG, GIF, PNG or BMP), up to 6MB."),
          tagIds: idList("The tag ids with which to tag each image. Limited to 20.").optional(),
        })
        .strict(),
      (parsed) => client.createImagesFromData(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "create_images_from_files",
        description: "Add the provided batch of images to the set of training images.",
        method: "POST",
        path: "/projects/{projectId}/images/files",
        operationId: "CreateImagesFromFiles",
      },
      z.object({ projectId, batch: imageFileCreateBatchSchema }).strict(),
      (parsed) => client.createImagesFromFiles(parsed.projectId, parsed.batch)
    ),
    tool(
      {
        name: "get_images_by_ids",
        description: "Get images by id for a given project iteration.",
        method: "GET",
        path: "/projects/{projectId}/images/id",
        operationId: "GetImagesByIds",
      },
      z
        .object({
          projectId,
          imageIds: idList("The list of image ids to retrieve. Limited to 256.").optional(),
          iterationId: id("The iteration id. Defaults to workspace.").optional(),
        })
        .strict(),
      (parsed) => client.getImagesByIds(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "create_images_from_predictions",
        description: "Add the specified predicted images to the set of training images.",
        method: "POST",
        path: "/projects/{projectId}/images/predictions",
        operationId: "CreateImagesFromPredictions",
      },
      z.object({ projectId, batch: imageIdCreateBatchSchema }).strict(),
      (parsed) => client.createImagesFromPredictions(parsed.projectId, parsed.batch)
    ),
    tool(
      {
        name: "delete_image_regions",
        description: "Delete a set of image regions.",
        method: "DELETE",
        path: "/projects/{projectId}/images/regions",
        operationId: "DeleteImageRegions",
      },
      z
        .object({
          projectId,
          regionIds: idList("Regions to delete. Limited to 64."),
        })
        .strict(),
      (parsed) => client.deleteImageRegions(parsed.projectId, parsed.regionIds)
    ),
    tool(
      {
        name: "create_image_regions",
        description: "Create a set of image regions.",
        method: "POST",
        path: "/projects/{projectId}/images/regions",
        operationId: "CreateImageRegions",
      },
      z.object({ projectId, batch: imageRegionCreateBatchSchema }).strict(),
      (parsed) => client.createImageRegions(parsed.projectId, parsed.batch)
    ),
    tool(
      {
        name: "query_suggested_images",
        description:
          "Get untagged images whose suggested tags match given tags. Returns an empty array if no images are found.",
        method: "POST",
        path: "/projects/{projectId}/images/suggested",
        operationId: "QuerySuggestedImages",
      },
      z
        .object({
          projectId,
          iterationId,
          token: suggestedQueryTokenSchema,
        })
        .strict(),
      (parsed) => client.querySuggestedImages(parsed.projectId, parsed.iterationId, parsed.token)
    ),
    tool(
      {
        name: "query_suggested_image_count",
        description:
          "Get count of images whose suggested tags match given tags and their probabilities are above the threshold.",
        method: "POST",
        path: "/projects/{projectId}/images/suggested/count",
        operationId: "QuerySuggestedImageCount",
      },
      z.object({ projectId, iterationId, filter: tagFilterSchema }).strict(),
      (parsed) => client.querySuggestedImageCount(parsed.projectId, parsed.iterationId, parsed.filter)
    ),
    tool(
      {
        name: "get_tagged_images",
        description: "Get tagged images for a given project iteration.",
        method: "GET",
        path: "/projects/{projectId}/images/tagged",
        operationId: "GetTaggedImages",
      },
      imageListSchema,
      (parsed) => client.getTaggedImages(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "get_tagged_image_count",
        description: "Gets the number of images tagged with the provided tag ids.",
        method: "GET",
        path: "/projects/{projectId}/images/tagged/count",
        operationId: "GetTaggedImageCount",
      },
      z
        .object({
          projectId,
          iterationId: id("The iteration id. Defaults to workspace.").optional(),
          tagIds: idList("A list of tag ids to filter the images to count.").optional(),
        })
        .strict(),
      (parsed) => client.getTaggedImageCount(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "delete_image_tags",
        description: "Remove a set of tags from a set of images.",
        method: "DELETE",
        path: "/projects/{projectId}/images/tags",
        operationId: "DeleteImageTags",
      },
      z
        .object({
          projectId,
          imageIds: idList("Image ids. Limited to 64 images."),
          tagIds: idList("Tags to be deleted from the specified images. Limited to 20 tags."),
        })
        .strict(),
      (parsed) => client.deleteImageTags(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "create_image_tags",
        description: "Associate a set of images with a set of tags.",
        method: "POST",
        path: "/projects/{projectId}/images/tags",
        operationId: "CreateImageTags",
      },
      z.object({ projectId, batch: imageTagCreateBatchSchema }).strict(),
      (parsed) => client.createImageTags(parsed.projectId, parsed.batch)
    ),
    tool(
      {
        name: "get_untagged_images",
        description: "Get untagged images for a given project iteration.",
        method: "GET",
        path: "/projects/{projectId}/images/untagged",
        operationId: "GetUntaggedImages",
      },
      z
        .object({
          projectId,
          iterationId: id("The iteration id. Defaults to workspace.").optional(),
          orderBy: z.enum(["Newest", "Oldest"]).optional().describe("The ordering. Defaults to newest."),
          take: count("Maximum number of images to return (default 50, max 256)."),
          skip: count("Number of images to skip before beginning the batch."),
        })
        .strict(),
      (parsed) => client.getUntaggedImages(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "get_untagged_image_count",
        description: "Gets the number of untagged images.",
        method: "GET",
        path: "/projects/{projectId}/images/untagged/count",
        operationId: "GetUntaggedImageCount",
      },
      z
        .object({
          projectId,
          iterationId: id("The iteration id. Defaults to workspace.").optional(),
        })
        .strict(),
      (parsed) => client.getUntaggedImageCount(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "create_images_from_urls",
        description: "Add the provided image urls to the set of training images.",
        method: "POST",
        path: "/projects/{projectId}/images/urls",
        operationId: "CreateImagesFromUrls",
      },
      z.object({ projectId, batch: imageUrlCreateBatchSchema }).strict(),
      (parsed) => client.createImagesFromUrls(parsed.projectId, parsed.batch)
    ),
    tool(
      {
        name: "get_image_region_proposals",
        description: "Get region proposals for an image. Returns empty array if no proposals are found.",
        method: "POST",
        path: "/projects/{projectId}/images/{imageId}/regionproposals",
        operationId: "GetImageRegionProposals",
      },
      z.object({ projectId, imageId: id("The image id (UUID).") }).strict(),
      (parsed) => client.getImageRegionProposals(parsed.projectId, parsed.imageId)
    ),
    tool(
      {
        name: "get_iterations",
        description: "Get iterations for the project.",
        method: "GET",
        path: "/projects/{projectId}/iterations",
        operationId: "GetIterations",
      },
      projectPath,
      (parsed) => client.getIterations(parsed.projectId)
    ),
    tool(
      {
        name: "delete_iteration",
        description: "Delete a specific iteration of a project.",
        method: "DELETE",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "DeleteIteration",
      },
      iterationPath,
      (parsed) => client.deleteIteration(parsed.projectId, parsed.iterationId)
    ),
    tool(
      {
        name: "get_iteration",
        description: "Get a specific iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "GetIteration",
      },
      iterationPath,
      (parsed) => client.getIteration(parsed.projectId, parsed.iterationId)
    ),
    tool(
      {
        name: "update_iteration",
        description: "Update a specific iteration.",
        method: "PATCH",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "UpdateIteration",
      },
      z.object({ projectId, iterationId, iteration: iterationSchema }).strict(),
      (parsed) => client.updateIteration(parsed.projectId, parsed.iterationId, parsed.iteration)
    ),
    tool(
      {
        name: "get_exports",
        description: "Get the list of exports for a specific iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/export",
        operationId: "GetExports",
      },
      iterationPath,
      (parsed) => client.getExports(parsed.projectId, parsed.iterationId)
    ),
    tool(
      {
        name: "export_iteration",
        description: "Export a trained iteration.",
        method: "POST",
        path: "/projects/{projectId}/iterations/{iterationId}/export",
        operationId: "ExportIteration",
      },
      z
        .object({
          projectId,
          iterationId,
          platform: z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]),
          flavor: z
            .enum(["Linux", "Windows", "ONNX10", "ONNX12", "ARM", "TensorFlowNormal", "TensorFlowLite"])
            .optional(),
        })
        .strict(),
      (parsed) => client.exportIteration(parsed.projectId, parsed.iterationId, parsed)
    ),
    tool(
      {
        name: "get_iteration_performance",
        description: "Get detailed performance information about an iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/performance",
        operationId: "GetIterationPerformance",
      },
      z
        .object({
          projectId,
          iterationId,
          threshold: z.number().optional().describe("Threshold used to determine true predictions."),
          overlapThreshold: z
            .number()
            .optional()
            .describe("Bounding box overlap threshold used to determine true predictions."),
        })
        .strict(),
      (parsed) => client.getIterationPerformance(parsed.projectId, parsed.iterationId, parsed)
    ),
    tool(
      {
        name: "get_image_performances",
        description: "Get image with its prediction for a given project iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
        operationId: "GetImagePerformances",
      },
      iterationListSchema,
      (parsed) => client.getImagePerformances(parsed.projectId, parsed.iterationId, parsed)
    ),
    tool(
      {
        name: "get_image_performance_count",
        description: "Gets the number of images tagged with the provided tag ids that have prediction results.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
        operationId: "GetImagePerformanceCount",
      },
      z
        .object({
          projectId,
          iterationId,
          tagIds: idList("A list of tag ids to filter the images to count.").optional(),
        })
        .strict(),
      (parsed) => client.getImagePerformanceCount(parsed.projectId, parsed.iterationId, parsed)
    ),
    tool(
      {
        name: "unpublish_iteration",
        description: "Unpublish a specific iteration.",
        method: "DELETE",
        path: "/projects/{projectId}/iterations/{iterationId}/publish",
        operationId: "UnpublishIteration",
      },
      iterationPath,
      (parsed) => client.unpublishIteration(parsed.projectId, parsed.iterationId)
    ),
    tool(
      {
        name: "publish_iteration",
        description: "Publish a specific iteration.",
        method: "POST",
        path: "/projects/{projectId}/iterations/{iterationId}/publish",
        operationId: "PublishIteration",
      },
      z
        .object({
          projectId,
          iterationId,
          publishName: id("The name to give the published iteration."),
          predictionId: id("The id of the prediction resource to publish to."),
        })
        .strict(),
      (parsed) => client.publishIteration(parsed.projectId, parsed.iterationId, parsed)
    ),
    tool(
      {
        name: "delete_prediction",
        description: "Delete a set of predicted images and their associated prediction results.",
        method: "DELETE",
        path: "/projects/{projectId}/predictions",
        operationId: "DeletePrediction",
      },
      z.object({ projectId, ids: idList("The prediction ids. Limited to 64.") }).strict(),
      (parsed) => client.deletePrediction(parsed.projectId, parsed.ids)
    ),
    tool(
      {
        name: "query_predictions",
        description: "Get images that were sent to your prediction endpoint.",
        method: "POST",
        path: "/projects/{projectId}/predictions/query",
        operationId: "QueryPredictions",
      },
      z.object({ projectId, token: predictionQueryTokenSchema }).strict(),
      (parsed) => client.queryPredictions(parsed.projectId, parsed.token)
    ),
    tool(
      {
        name: "quick_test_image",
        description: "Quick test an image.",
        method: "POST",
        path: "/projects/{projectId}/quicktest/image",
        operationId: "QuickTestImage",
      },
      z
        .object({
          projectId,
          imageData: id("Binary image data (JPEG, GIF, PNG or BMP), up to 6MB."),
          iterationId: id("Optional iteration id to evaluate against.").optional(),
          store: flag("Store the result of this prediction. Defaults to true."),
        })
        .strict(),
      (parsed) => client.quickTestImage(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "quick_test_image_url",
        description: "Quick test an image url.",
        method: "POST",
        path: "/projects/{projectId}/quicktest/url",
        operationId: "QuickTestImageUrl",
      },
      z
        .object({
          projectId,
          url: z.string().url().describe("Url of the image to be evaluated."),
          iterationId: id("Optional iteration id to evaluate against.").optional(),
          store: flag("Store the result of this prediction. Defaults to true."),
        })
        .strict(),
      (parsed) =>
        client.quickTestImageUrl(parsed.projectId, { url: parsed.url }, {
          iterationId: parsed.iterationId,
          store: parsed.store,
        })
    ),
    tool(
      {
        name: "get_tags",
        description: "Get the tags for a given project and iteration.",
        method: "GET",
        path: "/projects/{projectId}/tags",
        operationId: "GetTags",
      },
      z
        .object({
          projectId,
          iterationId: id("The iteration id. Defaults to workspace.").optional(),
        })
        .strict(),
      (parsed) => client.getTags(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "create_tag",
        description: "Create a tag for the project.",
        method: "POST",
        path: "/projects/{projectId}/tags",
        operationId: "CreateTag",
      },
      z
        .object({
          projectId,
          name: z.string().min(1).describe("The tag name."),
          description: z.string().optional().describe("Optional description for the tag."),
          type: z.enum(["Regular", "Negative"]).optional().describe("Optional type for the tag."),
        })
        .strict(),
      (parsed) => client.createTag(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "delete_tag",
        description: "Delete a tag from the project.",
        method: "DELETE",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "DeleteTag",
      },
      z.object({ projectId, tagId: id("Id of the tag to be deleted.") }).strict(),
      (parsed) => client.deleteTag(parsed.projectId, parsed.tagId)
    ),
    tool(
      {
        name: "get_tag",
        description: "Get information about a specific tag.",
        method: "GET",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "GetTag",
      },
      z
        .object({
          projectId,
          tagId: id("The tag id."),
          iterationId: id("The iteration to retrieve this tag from. Optional.").optional(),
        })
        .strict(),
      (parsed) => client.getTag(parsed.projectId, parsed.tagId, parsed)
    ),
    tool(
      {
        name: "update_tag",
        description: "Update a tag.",
        method: "PATCH",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "UpdateTag",
      },
      z.object({ projectId, tagId: id("The id of the target tag."), tag: tagSchema }).strict(),
      (parsed) => client.updateTag(parsed.projectId, parsed.tagId, parsed.tag)
    ),
    tool(
      {
        name: "suggest_tags_and_regions",
        description:
          "Suggest tags and regions for an array/batch of untagged images. Returns empty array if no tags are found.",
        method: "POST",
        path: "/projects/{projectId}/tagsandregions/suggestions",
        operationId: "SuggestTagsAndRegions",
      },
      z
        .object({
          projectId,
          iterationId,
          imageIds: idList("Array of image ids tag suggestion is needed for. Limited to 64."),
        })
        .strict(),
      (parsed) => client.suggestTagsAndRegions(parsed.projectId, parsed)
    ),
    tool(
      {
        name: "train_project",
        description: "Queues project for training.",
        method: "POST",
        path: "/projects/{projectId}/train",
        operationId: "TrainProject",
      },
      z
        .object({
          projectId,
          trainingType: z.enum(["Regular", "Advanced"]).optional(),
          reservedBudgetInHours: count("The number of hours reserved as budget for training."),
          forceTrain: flag("Force train even if dataset and configuration did not change."),
          notificationEmailAddress: z
            .string()
            .email()
            .optional()
            .describe("Email address notified when training finishes."),
          trainingParameters: z
            .object({ selectedTags: idList("Tags selected for this training session.").optional() })
            .strict()
            .optional(),
        })
        .strict(),
      (parsed) => client.trainProject(parsed.projectId, parsed)
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
