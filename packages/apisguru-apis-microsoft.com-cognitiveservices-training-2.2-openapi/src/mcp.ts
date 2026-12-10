import { z } from "zod";
import { ApiError, TrainingClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi";
const SERVER_VERSION = "2.2";

/** Path/identifier segment: rejects traversal, CRLF and empty values before any request is made. */
const identifier = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(label);

const projectId = identifier("projectId");
const iterationId = identifier("iterationId");
const tagId = identifier("tagId");
const domainId = identifier("domainId");
const imageId = identifier("imageId");

const idList = (label: string): z.ZodArray<z.ZodString> =>
  z.array(z.string().min(1)).min(1).describe(label);

const orderBy = z.enum(["Newest", "Oldest"]).describe("Sort order. Defaults to newest.");
const take = z.number().int().min(1).max(256).describe("Maximum number of items. Defaults to 50.");
const skip = z.number().int().min(0).describe("Number of items to skip. Defaults to 0.");
const threshold = z.number().min(0).max(1).describe("Threshold used to determine true predictions.");

const regionSchema = z
  .object({
    tagId: z.string().min(1),
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  })
  .strict();

const projectSettingsSchema = z
  .object({
    domainId: z.string().min(1),
    classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
  })
  .strict();

const projectSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    settings: projectSettingsSchema.optional(),
  })
  .strict();

const tagSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    type: z.enum(["Regular", "Negative"]).optional(),
  })
  .strict();

const iterationSchema = z
  .object({
    name: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

const imageFileCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            name: z.string().min(1),
            contents: z.string().min(1).describe("Base64-encoded file contents."),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const imageIdCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            id: z.string().min(1),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const imageUrlCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            url: z.string().min(1),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const imageRegionCreateBatchSchema = z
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
  .strict();

const imageTagCreateBatchSchema = z
  .object({
    tags: z
      .array(z.object({ imageId: z.string().min(1), tagId: z.string().min(1) }).strict())
      .optional(),
  })
  .strict();

const predictionQueryTokenSchema = z
  .object({
    application: z.string().optional(),
    continuation: z.string().optional(),
    endTime: z.string().optional(),
    iterationId: z.string().min(1).optional(),
    maxCount: z.number().int().min(1).max(256),
    orderBy: z.enum(["Newest", "Oldest", "Suggested"]),
    session: z.string().optional(),
    startTime: z.string().optional(),
    tags: z
      .array(
        z
          .object({
            id: z.string().min(1),
            minThreshold: z.number(),
            maxThreshold: z.number(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const imageUrlSchema = z.object({ url: z.string().min(1) }).strict();

const base64Image = z.string().min(1).describe("Base64-encoded image bytes.");

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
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

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function makeTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta,
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return { ...meta, inputSchema: schema, handler: (input) => run(schema, input, execute) };
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TrainingClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "get_domains",
        description: "Get a list of the available domains.",
        method: "GET",
        path: "/domains",
        operationId: "GetDomains",
      },
      emptySchema,
      async () => client.getDomains()
    ),
    makeTool(
      {
        name: "get_domain",
        description: "Get information about a specific domain.",
        method: "GET",
        path: "/domains/{domainId}",
        operationId: "GetDomain",
      },
      z.object({ domainId }).strict(),
      async (parsed) => client.getDomain(parsed.domainId)
    ),
    makeTool(
      {
        name: "get_projects",
        description: "Get your projects.",
        method: "GET",
        path: "/projects",
        operationId: "GetProjects",
      },
      emptySchema,
      async () => client.getProjects()
    ),
    makeTool(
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
          description: z.string().optional(),
          domainId: domainId.optional(),
          classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
        })
        .strict(),
      async (parsed) =>
        client.createProject(parsed.name, {
          description: parsed.description,
          domainId: parsed.domainId,
          classificationType: parsed.classificationType,
        })
    ),
    makeTool(
      {
        name: "delete_project",
        description: "Delete a specific project.",
        method: "DELETE",
        path: "/projects/{projectId}",
        operationId: "DeleteProject",
      },
      z.object({ projectId }).strict(),
      async (parsed) => {
        await client.deleteProject(parsed.projectId);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "get_project",
        description: "Get a specific project.",
        method: "GET",
        path: "/projects/{projectId}",
        operationId: "GetProject",
      },
      z.object({ projectId }).strict(),
      async (parsed) => client.getProject(parsed.projectId)
    ),
    makeTool(
      {
        name: "update_project",
        description: "Update a specific project.",
        method: "PATCH",
        path: "/projects/{projectId}",
        operationId: "UpdateProject",
      },
      z.object({ projectId, project: projectSchema }).strict(),
      async (parsed) => client.updateProject(parsed.projectId, parsed.project)
    ),
    makeTool(
      {
        name: "delete_images",
        description: "Delete images from the set of training images. Limited to 256 images per batch.",
        method: "DELETE",
        path: "/projects/{projectId}/images",
        operationId: "DeleteImages",
      },
      z.object({ projectId, imageIds: idList("Ids of the images to be deleted.") }).strict(),
      async (parsed) => {
        await client.deleteImages(parsed.projectId, parsed.imageIds);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "create_images_from_data",
        description:
          "Add the provided images to the set of training images. Accepts base64-encoded binary image data.",
        method: "POST",
        path: "/projects/{projectId}/images",
        operationId: "CreateImagesFromData",
      },
      z
        .object({
          projectId,
          imageData: base64Image,
          tagIds: z.array(z.string().min(1)).optional(),
        })
        .strict(),
      async (parsed) =>
        client.createImagesFromData(parsed.projectId, decodeBase64(parsed.imageData), parsed.tagIds)
    ),
    makeTool(
      {
        name: "create_images_from_files",
        description:
          "Add the provided batch of image files to the training set. Limited to 64 images and 20 tags.",
        method: "POST",
        path: "/projects/{projectId}/images/files",
        operationId: "CreateImagesFromFiles",
      },
      z.object({ projectId, batch: imageFileCreateBatchSchema }).strict(),
      async (parsed) => client.createImagesFromFiles(parsed.projectId, parsed.batch)
    ),
    makeTool(
      {
        name: "get_images_by_ids",
        description: "Get images by id for a given project iteration. Limited to 256 ids.",
        method: "GET",
        path: "/projects/{projectId}/images/id",
        operationId: "GetImagesByIds",
      },
      z
        .object({
          projectId,
          imageIds: z.array(z.string().min(1)).optional(),
          iterationId: iterationId.optional(),
        })
        .strict(),
      async (parsed) =>
        client.getImagesByIds(parsed.projectId, {
          imageIds: parsed.imageIds,
          iterationId: parsed.iterationId,
        })
    ),
    makeTool(
      {
        name: "create_images_from_predictions",
        description:
          "Add the specified predicted images to the set of training images. Limited to 64 images and 20 tags.",
        method: "POST",
        path: "/projects/{projectId}/images/predictions",
        operationId: "CreateImagesFromPredictions",
      },
      z.object({ projectId, batch: imageIdCreateBatchSchema }).strict(),
      async (parsed) => client.createImagesFromPredictions(parsed.projectId, parsed.batch)
    ),
    makeTool(
      {
        name: "delete_image_regions",
        description: "Delete a set of image regions. Limited to 64 regions.",
        method: "DELETE",
        path: "/projects/{projectId}/images/regions",
        operationId: "DeleteImageRegions",
      },
      z.object({ projectId, regionIds: idList("Regions to delete.") }).strict(),
      async (parsed) => {
        await client.deleteImageRegions(parsed.projectId, parsed.regionIds);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "create_image_regions",
        description:
          "Create a set of image regions. Batch of image regions which include a tag and bounding box, limited to 64.",
        method: "POST",
        path: "/projects/{projectId}/images/regions",
        operationId: "CreateImageRegions",
      },
      z.object({ projectId, batch: imageRegionCreateBatchSchema }).strict(),
      async (parsed) => client.createImageRegions(parsed.projectId, parsed.batch)
    ),
    makeTool(
      {
        name: "get_tagged_images",
        description:
          "Get tagged images for a given project iteration, with batching via take/skip and tag filtering.",
        method: "GET",
        path: "/projects/{projectId}/images/tagged",
        operationId: "GetTaggedImages",
      },
      z
        .object({
          projectId,
          iterationId: iterationId.optional(),
          tagIds: z.array(z.string().min(1)).max(20).optional(),
          orderBy: orderBy.optional(),
          take: take.optional(),
          skip: skip.optional(),
        })
        .strict(),
      async (parsed) =>
        client.getTaggedImages(parsed.projectId, {
          iterationId: parsed.iterationId,
          tagIds: parsed.tagIds,
          orderBy: parsed.orderBy,
          take: parsed.take,
          skip: parsed.skip,
        })
    ),
    makeTool(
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
          iterationId: iterationId.optional(),
          tagIds: z.array(z.string().min(1)).optional(),
        })
        .strict(),
      async (parsed) =>
        client.getTaggedImageCount(parsed.projectId, {
          iterationId: parsed.iterationId,
          tagIds: parsed.tagIds,
        })
    ),
    makeTool(
      {
        name: "delete_image_tags",
        description: "Remove a set of tags from a set of images. Limited to 64 images and 20 tags.",
        method: "DELETE",
        path: "/projects/{projectId}/images/tags",
        operationId: "DeleteImageTags",
      },
      z
        .object({
          projectId,
          imageIds: idList("Image ids."),
          tagIds: idList("Tags to be deleted from the specified images."),
        })
        .strict(),
      async (parsed) => {
        await client.deleteImageTags(parsed.projectId, parsed.imageIds, parsed.tagIds);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "create_image_tags",
        description: "Associate a set of images with a set of tags. Limited to 128 tags per batch.",
        method: "POST",
        path: "/projects/{projectId}/images/tags",
        operationId: "CreateImageTags",
      },
      z.object({ projectId, batch: imageTagCreateBatchSchema }).strict(),
      async (parsed) => client.createImageTags(parsed.projectId, parsed.batch)
    ),
    makeTool(
      {
        name: "get_untagged_images",
        description: "Get untagged images for a given project iteration, with batching via take/skip.",
        method: "GET",
        path: "/projects/{projectId}/images/untagged",
        operationId: "GetUntaggedImages",
      },
      z
        .object({
          projectId,
          iterationId: iterationId.optional(),
          orderBy: orderBy.optional(),
          take: take.optional(),
          skip: skip.optional(),
        })
        .strict(),
      async (parsed) =>
        client.getUntaggedImages(parsed.projectId, {
          iterationId: parsed.iterationId,
          orderBy: parsed.orderBy,
          take: parsed.take,
          skip: parsed.skip,
        })
    ),
    makeTool(
      {
        name: "get_untagged_image_count",
        description: "Gets the number of untagged images for a project iteration.",
        method: "GET",
        path: "/projects/{projectId}/images/untagged/count",
        operationId: "GetUntaggedImageCount",
      },
      z.object({ projectId, iterationId: iterationId.optional() }).strict(),
      async (parsed) =>
        client.getUntaggedImageCount(parsed.projectId, { iterationId: parsed.iterationId })
    ),
    makeTool(
      {
        name: "create_images_from_urls",
        description: "Add the provided image urls to the set of training images. Limited to 64 images.",
        method: "POST",
        path: "/projects/{projectId}/images/urls",
        operationId: "CreateImagesFromUrls",
      },
      z.object({ projectId, batch: imageUrlCreateBatchSchema }).strict(),
      async (parsed) => client.createImagesFromUrls(parsed.projectId, parsed.batch)
    ),
    makeTool(
      {
        name: "get_iterations",
        description: "Get iterations for the project.",
        method: "GET",
        path: "/projects/{projectId}/iterations",
        operationId: "GetIterations",
      },
      z.object({ projectId }).strict(),
      async (parsed) => client.getIterations(parsed.projectId)
    ),
    makeTool(
      {
        name: "delete_iteration",
        description: "Delete a specific iteration of a project.",
        method: "DELETE",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "DeleteIteration",
      },
      z.object({ projectId, iterationId }).strict(),
      async (parsed) => {
        await client.deleteIteration(parsed.projectId, parsed.iterationId);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "get_iteration",
        description: "Get a specific iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "GetIteration",
      },
      z.object({ projectId, iterationId }).strict(),
      async (parsed) => client.getIteration(parsed.projectId, parsed.iterationId)
    ),
    makeTool(
      {
        name: "update_iteration",
        description: "Update a specific iteration.",
        method: "PATCH",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "UpdateIteration",
      },
      z.object({ projectId, iterationId, iteration: iterationSchema }).strict(),
      async (parsed) =>
        client.updateIteration(parsed.projectId, parsed.iterationId, parsed.iteration)
    ),
    makeTool(
      {
        name: "get_exports",
        description: "Get the list of exports for a specific iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/export",
        operationId: "GetExports",
      },
      z.object({ projectId, iterationId }).strict(),
      async (parsed) => client.getExports(parsed.projectId, parsed.iterationId)
    ),
    makeTool(
      {
        name: "export_iteration",
        description: "Export a trained iteration to CoreML, TensorFlow, DockerFile or ONNX.",
        method: "POST",
        path: "/projects/{projectId}/iterations/{iterationId}/export",
        operationId: "ExportIteration",
      },
      z
        .object({
          projectId,
          iterationId,
          platform: z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX"]),
          flavor: z.enum(["Linux", "Windows", "ONNX10", "ONNX12"]).optional(),
        })
        .strict(),
      async (parsed) =>
        client.exportIteration(parsed.projectId, parsed.iterationId, parsed.platform, parsed.flavor)
    ),
    makeTool(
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
          threshold: threshold.optional(),
          overlapThreshold: threshold.optional(),
        })
        .strict(),
      async (parsed) =>
        client.getIterationPerformance(parsed.projectId, parsed.iterationId, {
          threshold: parsed.threshold,
          overlapThreshold: parsed.overlapThreshold,
        })
    ),
    makeTool(
      {
        name: "get_image_performances",
        description: "Get image with its prediction for a given project iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
        operationId: "GetImagePerformances",
      },
      z
        .object({
          projectId,
          iterationId,
          tagIds: z.array(z.string().min(1)).max(20).optional(),
          orderBy: orderBy.optional(),
          take: take.optional(),
          skip: skip.optional(),
        })
        .strict(),
      async (parsed) =>
        client.getImagePerformances(parsed.projectId, parsed.iterationId, {
          tagIds: parsed.tagIds,
          orderBy: parsed.orderBy,
          take: parsed.take,
          skip: parsed.skip,
        })
    ),
    makeTool(
      {
        name: "get_image_performance_count",
        description: "Gets the number of images tagged that have prediction results for an iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
        operationId: "GetImagePerformanceCount",
      },
      z
        .object({
          projectId,
          iterationId,
          tagIds: z.array(z.string().min(1)).optional(),
        })
        .strict(),
      async (parsed) =>
        client.getImagePerformanceCount(parsed.projectId, parsed.iterationId, parsed.tagIds)
    ),
    makeTool(
      {
        name: "delete_prediction",
        description: "Delete a set of predicted images and their associated prediction results.",
        method: "DELETE",
        path: "/projects/{projectId}/predictions",
        operationId: "DeletePrediction",
      },
      z.object({ projectId, ids: idList("The prediction ids.") }).strict(),
      async (parsed) => {
        await client.deletePrediction(parsed.projectId, parsed.ids);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "query_predictions",
        description: "Get images that were sent to your prediction endpoint.",
        method: "POST",
        path: "/projects/{projectId}/predictions/query",
        operationId: "QueryPredictions",
      },
      z.object({ projectId, token: predictionQueryTokenSchema }).strict(),
      async (parsed) => client.queryPredictions(parsed.projectId, parsed.token)
    ),
    makeTool(
      {
        name: "quick_test_image",
        description: "Quick test an image with base64-encoded binary data.",
        method: "POST",
        path: "/projects/{projectId}/quicktest/image",
        operationId: "QuickTestImage",
      },
      z
        .object({
          projectId,
          imageData: base64Image,
          iterationId: iterationId.optional(),
        })
        .strict(),
      async (parsed) =>
        client.quickTestImage(parsed.projectId, decodeBase64(parsed.imageData), parsed.iterationId)
    ),
    makeTool(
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
          imageUrl: imageUrlSchema,
          iterationId: iterationId.optional(),
        })
        .strict(),
      async (parsed) =>
        client.quickTestImageUrl(parsed.projectId, parsed.imageUrl, parsed.iterationId)
    ),
    makeTool(
      {
        name: "get_tags",
        description: "Get the tags for a given project and iteration.",
        method: "GET",
        path: "/projects/{projectId}/tags",
        operationId: "GetTags",
      },
      z.object({ projectId, iterationId: iterationId.optional() }).strict(),
      async (parsed) => client.getTags(parsed.projectId, { iterationId: parsed.iterationId })
    ),
    makeTool(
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
          description: z.string().optional(),
          type: z.enum(["Regular", "Negative"]).optional(),
        })
        .strict(),
      async (parsed) =>
        client.createTag(parsed.projectId, parsed.name, {
          description: parsed.description,
          type: parsed.type,
        })
    ),
    makeTool(
      {
        name: "delete_tag",
        description: "Delete a tag from the project.",
        method: "DELETE",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "DeleteTag",
      },
      z.object({ projectId, tagId }).strict(),
      async (parsed) => {
        await client.deleteTag(parsed.projectId, parsed.tagId);
        return undefined;
      }
    ),
    makeTool(
      {
        name: "get_tag",
        description: "Get information about a specific tag.",
        method: "GET",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "GetTag",
      },
      z.object({ projectId, tagId, iterationId: iterationId.optional() }).strict(),
      async (parsed) =>
        client.getTag(parsed.projectId, parsed.tagId, { iterationId: parsed.iterationId })
    ),
    makeTool(
      {
        name: "update_tag",
        description: "Update a tag.",
        method: "PATCH",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "UpdateTag",
      },
      z.object({ projectId, tagId, tag: tagSchema }).strict(),
      async (parsed) => client.updateTag(parsed.projectId, parsed.tagId, parsed.tag)
    ),
    makeTool(
      {
        name: "train_project",
        description: "Queues project for training.",
        method: "POST",
        path: "/projects/{projectId}/train",
        operationId: "TrainProject",
      },
      z.object({ projectId }).strict(),
      async (parsed) => client.trainProject(parsed.projectId)
    ),
    makeTool(
      {
        name: "get_image_region_proposals",
        description: "Get region proposals for an image. Returns an empty array if no proposals are found.",
        method: "POST",
        path: "/{projectId}/images/{imageId}/regionproposals",
        operationId: "GetImageRegionProposals",
      },
      z.object({ projectId, imageId }).strict(),
      async (parsed) => client.getImageRegionProposals(parsed.projectId, parsed.imageId)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TrainingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TrainingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TrainingClient());

export type { ClientOptions };
