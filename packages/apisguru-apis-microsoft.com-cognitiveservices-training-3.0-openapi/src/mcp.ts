import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { assertSafeJson, redactCredentials } from "./security";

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

/** Longest single string accepted from a tool caller. */
const MAX_STRING = 8_192;
/** Longest base64 image accepted from a tool caller. */
const MAX_BASE64 = 12_000_000;
/** Largest array accepted from a tool caller. */
const MAX_ARRAY = 256;
/** Maximum number of tags combined in one prediction query. */
const MAX_QUERY_TAGS = 2;
/** Pattern matching a string free of NUL bytes. */
const NO_NUL = /^[^\u0000]*$/;

/**
 * A bounded string. `max` caps the length so an oversized payload is refused
 * before it is stored, formatted or forwarded.
 */
const safeString = (max: number = MAX_STRING): z.ZodString =>
  z.string().min(1).max(max).regex(NO_NUL, "NUL characters are not allowed");

/**
 * A strict object: unknown keys are rejected, so `__proto__`,
 * `constructor` and `prototype` can never shade the prototype chain.
 */
const strictObject = <Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape, "strict"> =>
  z.object(shape).strict();

const boundedArray = <Item extends z.ZodTypeAny>(item: Item, max: number = MAX_ARRAY): z.ZodArray<Item> =>
  z.array(item).max(max);

const exportPlatform = z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]);
const exportFlavor = z.enum(["Linux", "Windows", "ONNX10", "ONNX12", "ARM"]);
const orderBy = z.enum(["Newest", "Oldest"]);
const projectId = safeString().describe("Project id (uuid).");
const iterationId = safeString().describe("Iteration id (uuid).");
const tagId = safeString().describe("Tag id (uuid).");
const optionalIterationId = safeString().optional().describe("Iteration id; defaults to the workspace.");
const tagIdList = boundedArray(safeString(), 20).optional().describe("Tag ids filter (and/or relationship).");
const take = z.number().int().min(0).max(256).optional().describe("Maximum number of images to return.");
const skip = z.number().int().min(0).optional().describe("Number of images to skip.");
const emptySchema = strictObject({});

const regionEntry = strictObject({
  tagId: safeString(),
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

const projectBody = strictObject({
  name: safeString().optional().describe("Project name."),
  description: safeString().optional().describe("Project description."),
  settings: strictObject({
    domainId: safeString().optional(),
    classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
    targetExportPlatforms: boundedArray(exportPlatform).optional(),
  })
    .optional()
    .describe("Project settings."),
}).describe("Project model to update.");

const iterationBody = strictObject({
  name: safeString().optional().describe("Iteration name."),
}).describe("Iteration model to update.");

const tagBody = strictObject({
  name: safeString().optional().describe("Tag name."),
  description: safeString().optional().describe("Tag description."),
  type: z.enum(["Regular", "Negative"]).optional(),
}).describe("Tag model to update.");

const imageIdBatch = strictObject({
  images: boundedArray(
    strictObject({
      id: safeString().describe("Image id (uuid)."),
      tagIds: boundedArray(safeString(), 20).optional(),
      regions: boundedArray(regionEntry, 64).optional(),
    }),
    64
  ).optional(),
  tagIds: boundedArray(safeString(), 20).optional(),
}).describe("Image and tag ids. Limited to 64 images and 20 tags per batch.");

const imageFileBatch = strictObject({
  images: boundedArray(
    strictObject({
      contents: safeString().describe("Base64-encoded file contents."),
      name: safeString().describe("File name."),
      tagIds: boundedArray(safeString(), 20).optional(),
      regions: boundedArray(regionEntry, 64).optional(),
    }),
    64
  ).optional(),
  tagIds: boundedArray(safeString(), 20).optional(),
}).describe("Batch of image files. Limited to 64 images and 20 tags per batch.");

const imageRegionBatch = strictObject({
  regions: boundedArray(
    strictObject({
      imageId: safeString(),
      tagId: safeString(),
      left: z.number(),
      top: z.number(),
      width: z.number(),
      height: z.number(),
    }),
    64
  ).optional(),
}).describe("Batch of image regions with bounding boxes. Limited to 64 entries.");

const imageTagBatch = strictObject({
  tags: boundedArray(
    strictObject({
      imageId: safeString(),
      tagId: safeString(),
    }),
    128
  ).optional(),
}).describe("Batch of image tag associations. Limited to 128 tags per batch.");

const imageUrlBatch = strictObject({
  images: boundedArray(
    strictObject({
      url: safeString().describe("Url of the image."),
      tagIds: boundedArray(safeString(), 20).optional(),
      regions: boundedArray(regionEntry, 64).optional(),
    }),
    64
  ).optional(),
  tagIds: boundedArray(safeString(), 20).optional(),
}).describe("Image urls and tag ids. Limited to 64 images and 20 tags per batch.");

const predictionQueryToken = strictObject({
  application: safeString().optional(),
  continuation: safeString().optional(),
  endTime: safeString().optional().describe("ISO-8601 end time filter."),
  iterationId: safeString().optional(),
  maxCount: z.number().int().min(0).max(256).optional(),
  orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
  session: safeString().optional(),
  startTime: safeString().optional().describe("ISO-8601 start time filter."),
  tags: boundedArray(
    strictObject({
      id: safeString(),
      maxThreshold: z.number(),
      minThreshold: z.number(),
    }),
    MAX_QUERY_TAGS
  ).optional(),
}).describe("Parameters used to query the predictions. Limited to combining 2 tags.");

const imageUrl = strictObject({
  url: safeString().describe("Url of the image to evaluate."),
});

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

/** Why a tool call failed, with every credential-shaped fragment masked. */
function describeError(error: unknown): { message: string; status: number } {
  const raw = error instanceof Error ? error.message : "Unknown error";
  return { message: redactCredentials(raw), status: error instanceof ApiError ? error.status : 0 };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? String(data));
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const { message, status } = describeError(error);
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
  try {
    assertSafeJson(input);
  } catch (error) {
    return errorResult(error);
  }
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

interface ToolDefinition<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly execute: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>;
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
      inputSchema: strictObject({ domainId: safeString().describe("The id of the domain (uuid).") }),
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
      inputSchema: strictObject({
        name: safeString().describe("Name of the project."),
        description: safeString().optional().describe("The description of the project."),
        domainId: safeString().optional().describe("The id of the domain to use; defaults to General."),
        classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
        targetExportPlatforms: boundedArray(exportPlatform).optional(),
      }),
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
      inputSchema: strictObject({ projectId }),
      execute: async (c, input) => c.deleteProject(input.projectId),
    }),
    defineTool(client, {
      name: "get_project",
      description: "Get a specific project (GET /projects/{projectId}).",
      method: "GET",
      path: "/projects/{projectId}",
      operationId: "GetProject",
      inputSchema: strictObject({ projectId }),
      execute: async (c, input) => c.getProject(input.projectId),
    }),
    defineTool(client, {
      name: "update_project",
      description: "Update a specific project (PATCH /projects/{projectId}).",
      method: "PATCH",
      path: "/projects/{projectId}",
      operationId: "UpdateProject",
      inputSchema: strictObject({ projectId, project: projectBody }),
      execute: async (c, input) => c.updateProject(input.projectId, input.project),
    }),
    defineTool(client, {
      name: "delete_images",
      description: "Delete images from the set of training images (DELETE /projects/{projectId}/images).",
      method: "DELETE",
      path: "/projects/{projectId}/images",
      operationId: "DeleteImages",
      inputSchema: strictObject({
        projectId,
        imageIds: boundedArray(safeString()).describe("Ids of the images to be deleted."),
      }),
      execute: async (c, input) => c.deleteImages(input.projectId, input.imageIds),
    }),
    defineTool(client, {
      name: "create_images_from_data",
      description:
        "Add the provided images to the set of training images (POST /projects/{projectId}/images, multipart/form-data).",
      method: "POST",
      path: "/projects/{projectId}/images",
      operationId: "CreateImagesFromData",
      inputSchema: strictObject({
        projectId,
        imageData: safeString(MAX_BASE64).describe("Base64-encoded image bytes (JPEG, GIF, PNG or BMP, max 6MB)."),
        tagIds: boundedArray(safeString(), 20).optional().describe("The tag ids with which to tag the image."),
      }),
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
      inputSchema: strictObject({ projectId, batch: imageFileBatch }),
      execute: async (c, input) => c.createImagesFromFiles(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_images_by_ids",
      description: "Get images by id for a given project iteration (GET /projects/{projectId}/images/id).",
      method: "GET",
      path: "/projects/{projectId}/images/id",
      operationId: "GetImagesByIds",
      inputSchema: strictObject({
        projectId,
        imageIds: boundedArray(safeString()).optional().describe("The list of image ids to retrieve."),
        iterationId: optionalIterationId,
      }),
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
      inputSchema: strictObject({ projectId, batch: imageIdBatch }),
      execute: async (c, input) => c.createImagesFromPredictions(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "delete_image_regions",
      description: "Delete a set of image regions (DELETE /projects/{projectId}/images/regions).",
      method: "DELETE",
      path: "/projects/{projectId}/images/regions",
      operationId: "DeleteImageRegions",
      inputSchema: strictObject({
        projectId,
        regionIds: boundedArray(safeString(), 64).describe("Regions to delete. Limited to 64."),
      }),
      execute: async (c, input) => c.deleteImageRegions(input.projectId, input.regionIds),
    }),
    defineTool(client, {
      name: "create_image_regions",
      description: "Create a set of image regions (POST /projects/{projectId}/images/regions).",
      method: "POST",
      path: "/projects/{projectId}/images/regions",
      operationId: "CreateImageRegions",
      inputSchema: strictObject({ projectId, batch: imageRegionBatch }),
      execute: async (c, input) => c.createImageRegions(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_tagged_images",
      description: "Get tagged images for a given project iteration (GET /projects/{projectId}/images/tagged).",
      method: "GET",
      path: "/projects/{projectId}/images/tagged",
      operationId: "GetTaggedImages",
      inputSchema: strictObject({
        projectId,
        iterationId: optionalIterationId,
        tagIds: tagIdList,
        orderBy: orderBy.optional(),
        take,
        skip,
      }),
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
      inputSchema: strictObject({ projectId, iterationId: optionalIterationId, tagIds: tagIdList }),
      execute: async (c, input) =>
        c.getTaggedImageCount(input.projectId, { iterationId: input.iterationId, tagIds: input.tagIds }),
    }),
    defineTool(client, {
      name: "delete_image_tags",
      description: "Remove a set of tags from a set of images (DELETE /projects/{projectId}/images/tags).",
      method: "DELETE",
      path: "/projects/{projectId}/images/tags",
      operationId: "DeleteImageTags",
      inputSchema: strictObject({
        projectId,
        imageIds: boundedArray(safeString(), 64).describe("Image ids. Limited to 64 images."),
        tagIds: boundedArray(safeString(), 20).describe("Tags to be deleted. Limited to 20 tags."),
      }),
      execute: async (c, input) => c.deleteImageTags(input.projectId, input.imageIds, input.tagIds),
    }),
    defineTool(client, {
      name: "create_image_tags",
      description: "Associate a set of images with a set of tags (POST /projects/{projectId}/images/tags).",
      method: "POST",
      path: "/projects/{projectId}/images/tags",
      operationId: "CreateImageTags",
      inputSchema: strictObject({ projectId, batch: imageTagBatch }),
      execute: async (c, input) => c.createImageTags(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_untagged_images",
      description: "Get untagged images for a given project iteration (GET /projects/{projectId}/images/untagged).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged",
      operationId: "GetUntaggedImages",
      inputSchema: strictObject({
        projectId,
        iterationId: optionalIterationId,
        orderBy: orderBy.optional(),
        take,
        skip,
      }),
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
      inputSchema: strictObject({ projectId, iterationId: optionalIterationId }),
      execute: async (c, input) => c.getUntaggedImageCount(input.projectId, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "create_images_from_urls",
      description: "Add the provided image urls to the set of training images (POST /projects/{projectId}/images/urls).",
      method: "POST",
      path: "/projects/{projectId}/images/urls",
      operationId: "CreateImagesFromUrls",
      inputSchema: strictObject({ projectId, batch: imageUrlBatch }),
      execute: async (c, input) => c.createImagesFromUrls(input.projectId, input.batch),
    }),
    defineTool(client, {
      name: "get_image_region_proposals",
      description:
        "Get region proposals for an image, with confidences (POST /projects/{projectId}/images/{imageId}/regionproposals).",
      method: "POST",
      path: "/projects/{projectId}/images/{imageId}/regionproposals",
      operationId: "GetImageRegionProposals",
      inputSchema: strictObject({ projectId, imageId: safeString().describe("The image id (uuid).") }),
      execute: async (c, input) => c.getImageRegionProposals(input.projectId, input.imageId),
    }),
    defineTool(client, {
      name: "get_iterations",
      description: "Get iterations for the project (GET /projects/{projectId}/iterations).",
      method: "GET",
      path: "/projects/{projectId}/iterations",
      operationId: "GetIterations",
      inputSchema: strictObject({ projectId }),
      execute: async (c, input) => c.getIterations(input.projectId),
    }),
    defineTool(client, {
      name: "delete_iteration",
      description: "Delete a specific iteration of a project (DELETE /projects/{projectId}/iterations/{iterationId}).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "DeleteIteration",
      inputSchema: strictObject({ projectId, iterationId }),
      execute: async (c, input) => c.deleteIteration(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "get_iteration",
      description: "Get a specific iteration (GET /projects/{projectId}/iterations/{iterationId}).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "GetIteration",
      inputSchema: strictObject({ projectId, iterationId }),
      execute: async (c, input) => c.getIteration(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "update_iteration",
      description: "Update a specific iteration (PATCH /projects/{projectId}/iterations/{iterationId}).",
      method: "PATCH",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "UpdateIteration",
      inputSchema: strictObject({ projectId, iterationId, iteration: iterationBody }),
      execute: async (c, input) => c.updateIteration(input.projectId, input.iterationId, input.iteration),
    }),
    defineTool(client, {
      name: "get_exports",
      description:
        "Get the list of exports for a specific iteration (GET /projects/{projectId}/iterations/{iterationId}/export).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "GetExports",
      inputSchema: strictObject({ projectId, iterationId }),
      execute: async (c, input) => c.getExports(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "export_iteration",
      description: "Export a trained iteration (POST /projects/{projectId}/iterations/{iterationId}/export).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "ExportIteration",
      inputSchema: strictObject({ projectId, iterationId, platform: exportPlatform, flavor: exportFlavor.optional() }),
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
      inputSchema: strictObject({
        projectId,
        iterationId,
        threshold: z.number().optional().describe("Threshold used to determine true predictions."),
        overlapThreshold: z.number().optional().describe("Bounding box overlap threshold."),
      }),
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
      inputSchema: strictObject({ projectId, iterationId, tagIds: tagIdList, orderBy: orderBy.optional(), take, skip }),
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
      inputSchema: strictObject({ projectId, iterationId, tagIds: tagIdList }),
      execute: async (c, input) => c.getImagePerformanceCount(input.projectId, input.iterationId, input.tagIds),
    }),
    defineTool(client, {
      name: "unpublish_iteration",
      description: "Unpublish a specific iteration (DELETE /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "UnpublishIteration",
      inputSchema: strictObject({ projectId, iterationId }),
      execute: async (c, input) => c.unpublishIteration(input.projectId, input.iterationId),
    }),
    defineTool(client, {
      name: "publish_iteration",
      description: "Publish a specific iteration (POST /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "PublishIteration",
      inputSchema: strictObject({
        projectId,
        iterationId,
        publishName: safeString().describe("The name to give the published iteration."),
        predictionId: safeString().describe("The id of the prediction resource to publish to."),
      }),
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
      inputSchema: strictObject({
        projectId,
        ids: boundedArray(safeString(), 64).describe("The prediction ids. Limited to 64."),
      }),
      execute: async (c, input) => c.deletePrediction(input.projectId, input.ids),
    }),
    defineTool(client, {
      name: "query_predictions",
      description:
        "Get images that were sent to your prediction endpoint (POST /projects/{projectId}/predictions/query).",
      method: "POST",
      path: "/projects/{projectId}/predictions/query",
      operationId: "QueryPredictions",
      inputSchema: strictObject({ projectId, token: predictionQueryToken }),
      execute: async (c, input) => c.queryPredictions(input.projectId, input.token),
    }),
    defineTool(client, {
      name: "quick_test_image",
      description: "Quick test an image (POST /projects/{projectId}/quicktest/image).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/image",
      operationId: "QuickTestImage",
      inputSchema: strictObject({
        projectId,
        imageData: safeString(MAX_BASE64).describe("Base64-encoded image bytes (JPEG, GIF, PNG or BMP, max 6MB)."),
        iterationId: optionalIterationId,
      }),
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
      inputSchema: strictObject({ projectId, imageUrl, iterationId: optionalIterationId }),
      execute: async (c, input) => c.quickTestImageUrl(input.projectId, input.imageUrl, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "get_tags",
      description: "Get the tags for a given project and iteration (GET /projects/{projectId}/tags).",
      method: "GET",
      path: "/projects/{projectId}/tags",
      operationId: "GetTags",
      inputSchema: strictObject({ projectId, iterationId: optionalIterationId }),
      execute: async (c, input) => c.getTags(input.projectId, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "create_tag",
      description: "Create a tag for the project (POST /projects/{projectId}/tags).",
      method: "POST",
      path: "/projects/{projectId}/tags",
      operationId: "CreateTag",
      inputSchema: strictObject({
        projectId,
        name: safeString().describe("The tag name."),
        description: safeString().optional().describe("Optional description for the tag."),
        type: z.enum(["Regular", "Negative"]).optional().describe("Optional type for the tag."),
      }),
      execute: async (c, input) =>
        c.createTag(input.projectId, { name: input.name, description: input.description, type: input.type }),
    }),
    defineTool(client, {
      name: "delete_tag",
      description: "Delete a tag from the project (DELETE /projects/{projectId}/tags/{tagId}).",
      method: "DELETE",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "DeleteTag",
      inputSchema: strictObject({ projectId, tagId }),
      execute: async (c, input) => c.deleteTag(input.projectId, input.tagId),
    }),
    defineTool(client, {
      name: "get_tag",
      description: "Get information about a specific tag (GET /projects/{projectId}/tags/{tagId}).",
      method: "GET",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "GetTag",
      inputSchema: strictObject({ projectId, tagId, iterationId: optionalIterationId }),
      execute: async (c, input) => c.getTag(input.projectId, input.tagId, { iterationId: input.iterationId }),
    }),
    defineTool(client, {
      name: "update_tag",
      description: "Update a tag (PATCH /projects/{projectId}/tags/{tagId}).",
      method: "PATCH",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "UpdateTag",
      inputSchema: strictObject({ projectId, tagId, tag: tagBody }),
      execute: async (c, input) => c.updateTag(input.projectId, input.tagId, input.tag),
    }),
    defineTool(client, {
      name: "train_project",
      description: "Queues project for training (POST /projects/{projectId}/train).",
      method: "POST",
      path: "/projects/{projectId}/train",
      operationId: "TrainProject",
      inputSchema: strictObject({
        projectId,
        trainingType: z.enum(["Regular", "Advanced"]).optional(),
        reservedBudgetInHours: z.number().int().min(0).max(24).optional(),
        forceTrain: z.boolean().optional(),
        notificationEmailAddress: safeString(320).optional(),
      }),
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

export type { ClientOptions } from "./client";
