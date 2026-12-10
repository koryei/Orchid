import { z } from "zod";
import { ApiError, TrainingClient } from "./client";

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

/** Semantic MCP server exposing every operation of the Training API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi";
const SERVER_VERSION = "3.1";

const uuid = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`);

const uuidList = (label: string, max: number): z.ZodArray<z.ZodString> =>
  z.array(uuid(label)).max(max).describe(`${label} identifiers`);

const emptySchema = z.object({}).strict();
const projectIdSchema = z.object({ projectId: uuid("projectId") }).strict();
const iterationPathSchema = z
  .object({ projectId: uuid("projectId"), iterationId: uuid("iterationId") })
  .strict();
const imageQuerySchema = z
  .object({
    iterationId: uuid("iterationId").optional(),
    tagIds: uuidList("tagId", 256).optional(),
    orderBy: z.enum(["Newest", "Oldest"]).optional(),
    take: z.number().int().min(0).max(256).optional(),
    skip: z.number().int().min(0).optional(),
  })
  .strict();
const batchSchema = z
  .object({
    projectId: uuid("projectId"),
    tagIds: uuidList("tagId", 20).optional(),
    images: z.array(z.record(z.unknown())).max(64).default([]),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: TrainingClient, input: z.infer<Schema>) => Promise<unknown>;
}

function toTool<Schema extends z.ZodTypeAny>(client: TrainingClient, spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) =>
      run(spec.inputSchema, input, async (parsed) => spec.execute(client, parsed)),
  };
}

const TOOL_SPECS: readonly ToolSpec<z.ZodTypeAny>[] = [
  {
    name: "get_domains",
    description: "Get a list of the available domains (GET /domains).",
    method: "GET",
    path: "/domains",
    operationId: "GetDomains",
    inputSchema: emptySchema,
    execute: (client) => client.getDomains(),
  },
  {
    name: "get_domain",
    description: "Get information about a specific domain (GET /domains/{domainId}).",
    method: "GET",
    path: "/domains/{domainId}",
    operationId: "GetDomain",
    inputSchema: z.object({ domainId: uuid("domainId") }).strict(),
    execute: (client, input: { domainId: string }) => client.getDomain(input.domainId),
  },
  {
    name: "get_projects",
    description: "Get your projects (GET /projects).",
    method: "GET",
    path: "/projects",
    operationId: "GetProjects",
    inputSchema: emptySchema,
    execute: (client) => client.getProjects(),
  },
  {
    name: "create_project",
    description: "Create a project (POST /projects).",
    method: "POST",
    path: "/projects",
    operationId: "CreateProject",
    inputSchema: z
      .object({
        name: z.string().min(1).max(255),
        description: z.string().max(1024).optional(),
        domainId: uuid("domainId").optional(),
        classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
        targetExportPlatforms: z
          .array(z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]))
          .optional(),
      })
      .strict(),
    execute: (client, input) => client.createProject(input as Parameters<TrainingClient["createProject"]>[0]),
  },
  {
    name: "delete_project",
    description: "Delete a specific project (DELETE /projects/{projectId}).",
    method: "DELETE",
    path: "/projects/{projectId}",
    operationId: "DeleteProject",
    inputSchema: projectIdSchema,
    execute: async (client, input: { projectId: string }) => {
      await client.deleteProject(input.projectId);
      return { deleted: input.projectId };
    },
  },
  {
    name: "get_project",
    description: "Get a specific project (GET /projects/{projectId}).",
    method: "GET",
    path: "/projects/{projectId}",
    operationId: "GetProject",
    inputSchema: projectIdSchema,
    execute: (client, input: { projectId: string }) => client.getProject(input.projectId),
  },
  {
    name: "update_project",
    description: "Update a specific project (PATCH /projects/{projectId}).",
    method: "PATCH",
    path: "/projects/{projectId}",
    operationId: "UpdateProject",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        name: z.string().min(1).max(255),
        description: z.string().nullable(),
        domainId: uuid("domainId").optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; name: string; description: string | null; domainId?: string }) =>
      client.updateProject(input.projectId, {
        name: input.name,
        description: input.description,
        settings: input.domainId ? { domainId: input.domainId } : {},
      }),
  },
  {
    name: "delete_images",
    description: "Delete images from the set of training images (DELETE /projects/{projectId}/images).",
    method: "DELETE",
    path: "/projects/{projectId}/images",
    operationId: "DeleteImages",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        imageIds: uuidList("imageId", 256).optional(),
        allImages: z.boolean().optional(),
        allIterations: z.boolean().optional(),
      })
      .strict(),
    execute: async (
      client,
      input: { projectId: string; imageIds?: readonly string[]; allImages?: boolean; allIterations?: boolean }
    ) => {
      await client.deleteImages(input.projectId, {
        imageIds: input.imageIds,
        allImages: input.allImages,
        allIterations: input.allIterations,
      });
      return { deleted: true };
    },
  },
  {
    name: "create_images_from_data",
    description:
      "Add the provided images to the set of training images (POST /projects/{projectId}/images).",
    method: "POST",
    path: "/projects/{projectId}/images",
    operationId: "CreateImagesFromData",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        imageData: z.string().min(1).describe("Base64 encoded image payload"),
        tagIds: uuidList("tagId", 20).optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; imageData: string; tagIds?: readonly string[] }) => {
      const bytes = Uint8Array.from(atob(input.imageData), (char) => char.charCodeAt(0));
      return client.createImagesFromData(input.projectId, new Blob([bytes]), { tagIds: input.tagIds });
    },
  },
  {
    name: "create_images_from_files",
    description: "Add a batch of image files to the training set (POST /projects/{projectId}/images/files).",
    method: "POST",
    path: "/projects/{projectId}/images/files",
    operationId: "CreateImagesFromFiles",
    inputSchema: batchSchema,
    execute: (client, input: { projectId: string; tagIds?: readonly string[]; images: readonly Record<string, unknown>[] }) =>
      client.createImagesFromFiles(input.projectId, { images: input.images, tagIds: input.tagIds }),
  },
  {
    name: "get_images_by_ids",
    description: "Get images by id for a given project iteration (GET /projects/{projectId}/images/id).",
    method: "GET",
    path: "/projects/{projectId}/images/id",
    operationId: "GetImagesByIds",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        imageIds: uuidList("imageId", 256).optional(),
        iterationId: uuid("iterationId").optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; imageIds?: readonly string[]; iterationId?: string }) =>
      client.getImagesByIds(input.projectId, { imageIds: input.imageIds, iterationId: input.iterationId }),
  },
  {
    name: "create_images_from_predictions",
    description:
      "Add the specified predicted images to the training set (POST /projects/{projectId}/images/predictions).",
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    operationId: "CreateImagesFromPredictions",
    inputSchema: batchSchema,
    execute: (client, input: { projectId: string; tagIds?: readonly string[]; images: readonly Record<string, unknown>[] }) =>
      client.createImagesFromPredictions(input.projectId, { images: input.images, tagIds: input.tagIds }),
  },
  {
    name: "delete_image_regions",
    description: "Delete a set of image regions (DELETE /projects/{projectId}/images/regions).",
    method: "DELETE",
    path: "/projects/{projectId}/images/regions",
    operationId: "DeleteImageRegions",
    inputSchema: z.object({ projectId: uuid("projectId"), regionIds: uuidList("regionId", 64) }).strict(),
    execute: async (client, input: { projectId: string; regionIds: readonly string[] }) => {
      await client.deleteImageRegions(input.projectId, input.regionIds);
      return { deleted: input.regionIds.length };
    },
  },
  {
    name: "create_image_regions",
    description: "Create a set of image regions (POST /projects/{projectId}/images/regions).",
    method: "POST",
    path: "/projects/{projectId}/images/regions",
    operationId: "CreateImageRegions",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        regions: z
          .array(
            z
              .object({
                imageId: uuid("imageId"),
                tagId: uuid("tagId"),
                left: z.number(),
                top: z.number(),
                width: z.number().positive(),
                height: z.number().positive(),
              })
              .strict()
          )
          .max(64)
          .default([]),
      })
      .strict(),
    execute: (
      client,
      input: {
        projectId: string;
        regions: readonly {
          imageId: string;
          tagId: string;
          left: number;
          top: number;
          width: number;
          height: number;
        }[];
      }
    ) => client.createImageRegions(input.projectId, { regions: input.regions }),
  },
  {
    name: "query_suggested_images",
    description:
      "Get untagged images whose suggested tags match given tags (POST /projects/{projectId}/images/suggested).",
    method: "POST",
    path: "/projects/{projectId}/images/suggested",
    operationId: "QuerySuggestedImages",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        iterationId: uuid("iterationId"),
        tagIds: uuidList("tagId", 20).optional(),
        threshold: z.number().min(0).max(1).optional(),
        continuation: z.string().optional(),
        session: z.string().optional(),
      })
      .strict(),
    execute: (
      client,
      input: { projectId: string; iterationId: string; tagIds?: readonly string[]; threshold?: number; continuation?: string; session?: string }
    ) =>
      client.querySuggestedImages(
        input.projectId,
        input.iterationId,
        { tagIds: input.tagIds, threshold: input.threshold, continuation: input.continuation, session: input.session }
      ),
  },
  {
    name: "query_suggested_image_count",
    description:
      "Count untagged images per suggested tag (POST /projects/{projectId}/images/suggested/count).",
    method: "POST",
    path: "/projects/{projectId}/images/suggested/count",
    operationId: "QuerySuggestedImageCount",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        iterationId: uuid("iterationId"),
        tagIds: uuidList("tagId", 20).optional(),
        threshold: z.number().min(0).max(1).optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; iterationId: string; tagIds?: readonly string[]; threshold?: number }) =>
      client.querySuggestedImageCount(input.projectId, input.iterationId, {
        tagIds: input.tagIds,
        threshold: input.threshold,
      }),
  },
  {
    name: "get_tagged_images",
    description: "Get tagged images for a given project iteration (GET /projects/{projectId}/images/tagged).",
    method: "GET",
    path: "/projects/{projectId}/images/tagged",
    operationId: "GetTaggedImages",
    inputSchema: imageQuerySchema.extend({ projectId: uuid("projectId") }).strict(),
    execute: (client, input: { projectId: string } & Record<string, unknown>) => {
      const { projectId, ...query } = input;
      return client.getTaggedImages(projectId, query as Parameters<TrainingClient["getTaggedImages"]>[1]);
    },
  },
  {
    name: "get_tagged_image_count",
    description: "Count images tagged with the provided tag ids (GET /projects/{projectId}/images/tagged/count).",
    method: "GET",
    path: "/projects/{projectId}/images/tagged/count",
    operationId: "GetTaggedImageCount",
    inputSchema: z
      .object({ projectId: uuid("projectId"), iterationId: uuid("iterationId").optional(), tagIds: uuidList("tagId", 20).optional() })
      .strict(),
    execute: (client, input: { projectId: string; iterationId?: string; tagIds?: readonly string[] }) =>
      client.getTaggedImageCount(input.projectId, { iterationId: input.iterationId, tagIds: input.tagIds }),
  },
  {
    name: "delete_image_tags",
    description: "Remove a set of tags from a set of images (DELETE /projects/{projectId}/images/tags).",
    method: "DELETE",
    path: "/projects/{projectId}/images/tags",
    operationId: "DeleteImageTags",
    inputSchema: z
      .object({ projectId: uuid("projectId"), imageIds: uuidList("imageId", 64), tagIds: uuidList("tagId", 20) })
      .strict(),
    execute: async (client, input: { projectId: string; imageIds: readonly string[]; tagIds: readonly string[] }) => {
      await client.deleteImageTags(input.projectId, input.imageIds, input.tagIds);
      return { deleted: true };
    },
  },
  {
    name: "create_image_tags",
    description: "Associate a set of images with a set of tags (POST /projects/{projectId}/images/tags).",
    method: "POST",
    path: "/projects/{projectId}/images/tags",
    operationId: "CreateImageTags",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        tags: z
          .array(z.object({ imageId: uuid("imageId"), tagId: uuid("tagId") }).strict())
          .max(128)
          .default([]),
      })
      .strict(),
    execute: (client, input: { projectId: string; tags: readonly { imageId: string; tagId: string }[] }) =>
      client.createImageTags(input.projectId, { tags: input.tags }),
  },
  {
    name: "get_untagged_images",
    description: "Get untagged images for a given project iteration (GET /projects/{projectId}/images/untagged).",
    method: "GET",
    path: "/projects/{projectId}/images/untagged",
    operationId: "GetUntaggedImages",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        iterationId: uuid("iterationId").optional(),
        orderBy: z.enum(["Newest", "Oldest"]).optional(),
        take: z.number().int().min(0).max(256).optional(),
        skip: z.number().int().min(0).optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string } & Record<string, unknown>) => {
      const { projectId, ...query } = input;
      return client.getUntaggedImages(projectId, query as Parameters<TrainingClient["getUntaggedImages"]>[1]);
    },
  },
  {
    name: "get_untagged_image_count",
    description: "Count untagged images (GET /projects/{projectId}/images/untagged/count).",
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    operationId: "GetUntaggedImageCount",
    inputSchema: z.object({ projectId: uuid("projectId"), iterationId: uuid("iterationId").optional() }).strict(),
    execute: (client, input: { projectId: string; iterationId?: string }) =>
      client.getUntaggedImageCount(input.projectId, { iterationId: input.iterationId }),
  },
  {
    name: "create_images_from_urls",
    description: "Add images from urls to the training set (POST /projects/{projectId}/images/urls).",
    method: "POST",
    path: "/projects/{projectId}/images/urls",
    operationId: "CreateImagesFromUrls",
    inputSchema: batchSchema,
    execute: (client, input: { projectId: string; tagIds?: readonly string[]; images: readonly Record<string, unknown>[] }) =>
      client.createImagesFromUrls(input.projectId, { images: input.images, tagIds: input.tagIds }),
  },
  {
    name: "get_image_region_proposals",
    description:
      "Get region proposals for an image (POST /projects/{projectId}/images/{imageId}/regionproposals).",
    method: "POST",
    path: "/projects/{projectId}/images/{imageId}/regionproposals",
    operationId: "GetImageRegionProposals",
    inputSchema: z.object({ projectId: uuid("projectId"), imageId: uuid("imageId") }).strict(),
    execute: (client, input: { projectId: string; imageId: string }) =>
      client.getImageRegionProposals(input.projectId, input.imageId),
  },
  {
    name: "get_iterations",
    description: "Get iterations for the project (GET /projects/{projectId}/iterations).",
    method: "GET",
    path: "/projects/{projectId}/iterations",
    operationId: "GetIterations",
    inputSchema: projectIdSchema,
    execute: (client, input: { projectId: string }) => client.getIterations(input.projectId),
  },
  {
    name: "delete_iteration",
    description:
      "Delete a specific iteration of a project (DELETE /projects/{projectId}/iterations/{iterationId}).",
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "DeleteIteration",
    inputSchema: iterationPathSchema,
    execute: async (client, input: { projectId: string; iterationId: string }) => {
      await client.deleteIteration(input.projectId, input.iterationId);
      return { deleted: input.iterationId };
    },
  },
  {
    name: "get_iteration",
    description: "Get a specific iteration (GET /projects/{projectId}/iterations/{iterationId}).",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "GetIteration",
    inputSchema: iterationPathSchema,
    execute: (client, input: { projectId: string; iterationId: string }) =>
      client.getIteration(input.projectId, input.iterationId),
  },
  {
    name: "update_iteration",
    description: "Update a specific iteration (PATCH /projects/{projectId}/iterations/{iterationId}).",
    method: "PATCH",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "UpdateIteration",
    inputSchema: z
      .object({ projectId: uuid("projectId"), iterationId: uuid("iterationId"), name: z.string().min(1).max(255) })
      .strict(),
    execute: (client, input: { projectId: string; iterationId: string; name: string }) =>
      client.updateIteration(input.projectId, input.iterationId, { name: input.name }),
  },
  {
    name: "get_exports",
    description: "Get the list of exports for an iteration (GET /projects/{projectId}/iterations/{iterationId}/export).",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "GetExports",
    inputSchema: iterationPathSchema,
    execute: (client, input: { projectId: string; iterationId: string }) =>
      client.getExports(input.projectId, input.iterationId),
  },
  {
    name: "export_iteration",
    description: "Export a trained iteration (POST /projects/{projectId}/iterations/{iterationId}/export).",
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "ExportIteration",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        iterationId: uuid("iterationId"),
        platform: z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]),
        flavor: z
          .enum(["Linux", "Windows", "ONNX10", "ONNX12", "ARM", "TensorFlowNormal", "TensorFlowLite"])
          .optional(),
      })
      .strict(),
    execute: (
      client,
      input: {
        projectId: string;
        iterationId: string;
        platform: "CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK";
        flavor?:
          | "Linux"
          | "Windows"
          | "ONNX10"
          | "ONNX12"
          | "ARM"
          | "TensorFlowNormal"
          | "TensorFlowLite";
      }
    ) =>
      client.exportIteration(input.projectId, input.iterationId, {
        platform: input.platform,
        flavor: input.flavor,
      }),
  },
  {
    name: "get_iteration_performance",
    description:
      "Get detailed performance of an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance).",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance",
    operationId: "GetIterationPerformance",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        iterationId: uuid("iterationId"),
        threshold: z.number().min(0).max(1).optional(),
        overlapThreshold: z.number().min(0).max(1).optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; iterationId: string; threshold?: number; overlapThreshold?: number }) =>
      client.getIterationPerformance(input.projectId, input.iterationId, {
        threshold: input.threshold,
        overlapThreshold: input.overlapThreshold,
      }),
  },
  {
    name: "get_image_performances",
    description:
      "Get images with predictions for an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance/images).",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
    operationId: "GetImagePerformances",
    inputSchema: imageQuerySchema.extend({ projectId: uuid("projectId"), iterationId: uuid("iterationId") }).strict(),
    execute: (client, input: { projectId: string; iterationId: string } & Record<string, unknown>) => {
      const { projectId, iterationId, ...query } = input;
      return client.getImagePerformances(
        projectId,
        iterationId,
        query as Parameters<TrainingClient["getImagePerformances"]>[2]
      );
    },
  },
  {
    name: "get_image_performance_count",
    description:
      "Count images with prediction results (GET /projects/{projectId}/iterations/{iterationId}/performance/images/count).",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
    operationId: "GetImagePerformanceCount",
    inputSchema: z
      .object({ projectId: uuid("projectId"), iterationId: uuid("iterationId"), tagIds: uuidList("tagId", 20).optional() })
      .strict(),
    execute: (client, input: { projectId: string; iterationId: string; tagIds?: readonly string[] }) =>
      client.getImagePerformanceCount(input.projectId, input.iterationId, { tagIds: input.tagIds }),
  },
  {
    name: "unpublish_iteration",
    description:
      "Unpublish a specific iteration (DELETE /projects/{projectId}/iterations/{iterationId}/publish).",
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}/publish",
    operationId: "UnpublishIteration",
    inputSchema: iterationPathSchema,
    execute: async (client, input: { projectId: string; iterationId: string }) => {
      await client.unpublishIteration(input.projectId, input.iterationId);
      return { unpublished: input.iterationId };
    },
  },
  {
    name: "publish_iteration",
    description: "Publish a specific iteration (POST /projects/{projectId}/iterations/{iterationId}/publish).",
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/publish",
    operationId: "PublishIteration",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        iterationId: uuid("iterationId"),
        publishName: z.string().min(1).max(255),
        predictionId: z.string().min(1).max(1024),
      })
      .strict(),
    execute: (client, input: { projectId: string; iterationId: string; publishName: string; predictionId: string }) =>
      client.publishIteration(input.projectId, input.iterationId, {
        publishName: input.publishName,
        predictionId: input.predictionId,
      }),
  },
  {
    name: "delete_prediction",
    description: "Delete a set of predicted images (DELETE /projects/{projectId}/predictions).",
    method: "DELETE",
    path: "/projects/{projectId}/predictions",
    operationId: "DeletePrediction",
    inputSchema: z.object({ projectId: uuid("projectId"), ids: uuidList("id", 64) }).strict(),
    execute: async (client, input: { projectId: string; ids: readonly string[] }) => {
      await client.deletePrediction(input.projectId, input.ids);
      return { deleted: input.ids.length };
    },
  },
  {
    name: "query_predictions",
    description: "Get images sent to the prediction endpoint (POST /projects/{projectId}/predictions/query).",
    method: "POST",
    path: "/projects/{projectId}/predictions/query",
    operationId: "QueryPredictions",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        session: z.string().optional(),
        continuation: z.string().optional(),
        maxCount: z.number().int().min(0).optional(),
        orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
        iterationId: uuid("iterationId").nullable().optional(),
        tagIds: uuidList("tagId", 2).optional(),
      })
      .strict(),
    execute: (
      client,
      input: {
        projectId: string;
        session?: string;
        continuation?: string;
        maxCount?: number;
        orderBy?: "Newest" | "Oldest" | "Suggested";
        iterationId?: string | null;
        tagIds?: readonly string[];
      }
    ) =>
      client.queryPredictions(input.projectId, {
        session: input.session,
        continuation: input.continuation,
        maxCount: input.maxCount,
        orderBy: input.orderBy,
        iterationId: input.iterationId,
        tags: input.tagIds?.map((id) => ({ id })),
      }),
  },
  {
    name: "quick_test_image",
    description: "Quick test an image (POST /projects/{projectId}/quicktest/image).",
    method: "POST",
    path: "/projects/{projectId}/quicktest/image",
    operationId: "QuickTestImage",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        imageData: z.string().min(1).describe("Base64 encoded image payload"),
        iterationId: uuid("iterationId").optional(),
        store: z.boolean().optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; imageData: string; iterationId?: string; store?: boolean }) => {
      const bytes = Uint8Array.from(atob(input.imageData), (char) => char.charCodeAt(0));
      return client.quickTestImage(
        input.projectId,
        new Blob([bytes]),
        { iterationId: input.iterationId, store: input.store }
      );
    },
  },
  {
    name: "quick_test_image_url",
    description: "Quick test an image url (POST /projects/{projectId}/quicktest/url).",
    method: "POST",
    path: "/projects/{projectId}/quicktest/url",
    operationId: "QuickTestImageUrl",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        url: z.string().url(),
        iterationId: uuid("iterationId").optional(),
        store: z.boolean().optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; url: string; iterationId?: string; store?: boolean }) =>
      client.quickTestImageUrl(
        input.projectId,
        { url: input.url },
        { iterationId: input.iterationId, store: input.store }
      ),
  },
  {
    name: "get_tags",
    description: "Get the tags for a project and iteration (GET /projects/{projectId}/tags).",
    method: "GET",
    path: "/projects/{projectId}/tags",
    operationId: "GetTags",
    inputSchema: z.object({ projectId: uuid("projectId"), iterationId: uuid("iterationId").optional() }).strict(),
    execute: (client, input: { projectId: string; iterationId?: string }) =>
      client.getTags(input.projectId, { iterationId: input.iterationId }),
  },
  {
    name: "create_tag",
    description: "Create a tag for the project (POST /projects/{projectId}/tags).",
    method: "POST",
    path: "/projects/{projectId}/tags",
    operationId: "CreateTag",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        name: z.string().min(1).max(255),
        description: z.string().max(1024).optional(),
        type: z.enum(["Regular", "Negative"]).optional(),
      })
      .strict(),
    execute: (client, input: { projectId: string; name: string; description?: string; type?: "Regular" | "Negative" }) =>
      client.createTag(input.projectId, { name: input.name, description: input.description, type: input.type }),
  },
  {
    name: "delete_tag",
    description: "Delete a tag from the project (DELETE /projects/{projectId}/tags/{tagId}).",
    method: "DELETE",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "DeleteTag",
    inputSchema: z.object({ projectId: uuid("projectId"), tagId: uuid("tagId") }).strict(),
    execute: async (client, input: { projectId: string; tagId: string }) => {
      await client.deleteTag(input.projectId, input.tagId);
      return { deleted: input.tagId };
    },
  },
  {
    name: "get_tag",
    description: "Get information about a specific tag (GET /projects/{projectId}/tags/{tagId}).",
    method: "GET",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "GetTag",
    inputSchema: z
      .object({ projectId: uuid("projectId"), tagId: uuid("tagId"), iterationId: uuid("iterationId").optional() })
      .strict(),
    execute: (client, input: { projectId: string; tagId: string; iterationId?: string }) =>
      client.getTag(input.projectId, input.tagId, { iterationId: input.iterationId }),
  },
  {
    name: "update_tag",
    description: "Update a tag (PATCH /projects/{projectId}/tags/{tagId}).",
    method: "PATCH",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "UpdateTag",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        tagId: uuid("tagId"),
        name: z.string().min(1).max(255),
        description: z.string().nullable(),
        type: z.enum(["Regular", "Negative"]),
      })
      .strict(),
    execute: (
      client,
      input: { projectId: string; tagId: string; name: string; description: string | null; type: "Regular" | "Negative" }
    ) =>
      client.updateTag(input.projectId, input.tagId, {
        name: input.name,
        description: input.description,
        type: input.type,
      }),
  },
  {
    name: "suggest_tags_and_regions",
    description:
      "Suggest tags and regions for a batch of untagged images (POST /projects/{projectId}/tagsandregions/suggestions).",
    method: "POST",
    path: "/projects/{projectId}/tagsandregions/suggestions",
    operationId: "SuggestTagsAndRegions",
    inputSchema: z
      .object({ projectId: uuid("projectId"), iterationId: uuid("iterationId"), imageIds: uuidList("imageId", 64) })
      .strict(),
    execute: (client, input: { projectId: string; iterationId: string; imageIds: readonly string[] }) =>
      client.suggestTagsAndRegions(input.projectId, input.iterationId, input.imageIds),
  },
  {
    name: "train_project",
    description: "Queue a project for training (POST /projects/{projectId}/train).",
    method: "POST",
    path: "/projects/{projectId}/train",
    operationId: "TrainProject",
    inputSchema: z
      .object({
        projectId: uuid("projectId"),
        trainingType: z.enum(["Regular", "Advanced"]).optional(),
        reservedBudgetInHours: z.number().int().min(0).optional(),
        forceTrain: z.boolean().optional(),
        notificationEmailAddress: z.string().email().optional(),
      })
      .strict(),
    execute: (
      client,
      input: {
        projectId: string;
        trainingType?: "Regular" | "Advanced";
        reservedBudgetInHours?: number;
        forceTrain?: boolean;
        notificationEmailAddress?: string;
      }
    ) =>
      client.trainProject(input.projectId, {
        trainingType: input.trainingType,
        reservedBudgetInHours: input.reservedBudgetInHours,
        forceTrain: input.forceTrain,
        notificationEmailAddress: input.notificationEmailAddress,
      }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TrainingClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => toTool(client, spec));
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
