import { z } from "zod";
import { ApiError, TrainingClient, redactSecrets } from "./client";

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

/** Maximum accepted nesting depth of a tool input document. */
const MAX_INPUT_DEPTH = 12;
/** Maximum accepted number of entries in one object or array. */
const MAX_INPUT_ENTRIES = 512;
/** Maximum accepted length of one string inside a tool input. */
const MAX_INPUT_STRING = 4096;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Reject oversized, deeply nested or prototype-polluting tool inputs before a
 * single Zod schema runs, so no schema can be used as a denial-of-service
 * amplifier.
 */
function assertSafeToolInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Tool input nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_STRING) {
      throw new Error("Tool input string too long");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_INPUT_ENTRIES) {
      throw new Error("Tool input array too large");
    }
    for (const item of value) {
      assertSafeToolInput(item, depth + 1);
    }
    return;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length > MAX_INPUT_ENTRIES) {
      throw new Error("Tool input object too large");
    }
    for (const [key, item] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error("Unsafe tool input key");
      }
      assertSafeToolInput(item, depth + 1);
    }
  }
}

/** Bounded identifier schema: linear-time regex, hard length cap. */
const id = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`);

const idList = (label: string, max: number): z.ZodArray<z.ZodString> =>
  z.array(id(label)).max(max).describe(`${label} identifiers`);

/** Bounded http(s) URL schema (never runs Zod's backtracking url regex). */
const httpUrl = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(2048)
    .regex(/^https?:\/\/[^\s]+$/i, "url must be an absolute http(s) URL");

/** Bounded email schema with a linear-time pattern. */
const email = (): z.ZodString =>
  z
    .string()
    .min(3)
    .max(254)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "notificationEmailAddress must be an email address");

const emptySchema = z.object({}).strict();
const projectIdSchema = z.object({ projectId: id("projectId") }).strict();
const iterationPathSchema = z
  .object({ projectId: id("projectId"), iterationId: id("iterationId") })
  .strict();
const imageQuerySchema = z
  .object({
    iterationId: id("iterationId").optional(),
    tagIds: idList("tagId", 256).optional(),
    orderBy: z.enum(["Newest", "Oldest"]).optional(),
    take: z.number().int().min(0).max(256).optional(),
    skip: z.number().int().min(0).optional(),
  })
  .strict();
const batchSchema = z
  .object({
    projectId: id("projectId"),
    tagIds: idList("tagId", 20).optional(),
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
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    assertSafeToolInput(input);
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

function tool<Schema extends z.ZodTypeAny>(client: TrainingClient, spec: ToolSpec<Schema>): McpTool<Schema> {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TrainingClient): readonly McpTool[] {
  return [
    tool(client, {
      name: "get_domains",
      description: "Get a list of the available domains (GET /domains).",
      method: "GET",
      path: "/domains",
      operationId: "GetDomains",
      inputSchema: emptySchema,
      execute: (c) => c.getDomains(),
    }),
    tool(client, {
      name: "get_domain",
      description: "Get information about a specific domain (GET /domains/{domainId}).",
      method: "GET",
      path: "/domains/{domainId}",
      operationId: "GetDomain",
      inputSchema: z.object({ domainId: id("domainId") }).strict(),
      execute: (c, input) => c.getDomain(input.domainId),
    }),
    tool(client, {
      name: "get_projects",
      description: "Get your projects (GET /projects).",
      method: "GET",
      path: "/projects",
      operationId: "GetProjects",
      inputSchema: emptySchema,
      execute: (c) => c.getProjects(),
    }),
    tool(client, {
      name: "create_project",
      description: "Create a project (POST /projects).",
      method: "POST",
      path: "/projects",
      operationId: "CreateProject",
      inputSchema: z
        .object({
          name: z.string().min(1).max(255),
          description: z.string().max(1024).optional(),
          domainId: id("domainId").optional(),
          classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
          targetExportPlatforms: z.array(z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"])).optional(),
        })
        .strict(),
      execute: (c, input) => c.createProject(input),
    }),
    tool(client, {
      name: "delete_project",
      description: "Delete a specific project (DELETE /projects/{projectId}).",
      method: "DELETE",
      path: "/projects/{projectId}",
      operationId: "DeleteProject",
      inputSchema: projectIdSchema,
      execute: async (c, input) => {
        await c.deleteProject(input.projectId);
        return { deleted: input.projectId };
      },
    }),
    tool(client, {
      name: "get_project",
      description: "Get a specific project (GET /projects/{projectId}).",
      method: "GET",
      path: "/projects/{projectId}",
      operationId: "GetProject",
      inputSchema: projectIdSchema,
      execute: (c, input) => c.getProject(input.projectId),
    }),
    tool(client, {
      name: "update_project",
      description: "Update a specific project (PATCH /projects/{projectId}).",
      method: "PATCH",
      path: "/projects/{projectId}",
      operationId: "UpdateProject",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          name: z.string().min(1).max(255),
          description: z.string().max(1024).nullable(),
          domainId: id("domainId").optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.updateProject(input.projectId, {
          name: input.name,
          description: input.description,
          settings: input.domainId ? { domainId: input.domainId } : {},
        }),
    }),
    tool(client, {
      name: "delete_images",
      description: "Delete images from the set of training images (DELETE /projects/{projectId}/images).",
      method: "DELETE",
      path: "/projects/{projectId}/images",
      operationId: "DeleteImages",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          imageIds: idList("imageId", 256).optional(),
          allImages: z.boolean().optional(),
          allIterations: z.boolean().optional(),
        })
        .strict(),
      execute: async (c, input) => {
        await c.deleteImages(input.projectId, {
          imageIds: input.imageIds,
          allImages: input.allImages,
          allIterations: input.allIterations,
        });
        return { deleted: true };
      },
    }),
    tool(client, {
      name: "create_images_from_data",
      description: "Add the provided images to the set of training images (POST /projects/{projectId}/images).",
      method: "POST",
      path: "/projects/{projectId}/images",
      operationId: "CreateImagesFromData",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          imageData: z.string().min(1).max(MAX_INPUT_STRING).describe("Base64 encoded image payload"),
          tagIds: idList("tagId", 20).optional(),
        })
        .strict(),
      execute: (c, input) => {
        const bytes = Uint8Array.from(atob(input.imageData), (char) => char.charCodeAt(0));
        return c.createImagesFromData(input.projectId, new Blob([bytes]), { tagIds: input.tagIds });
      },
    }),
    tool(client, {
      name: "create_images_from_files",
      description: "Add a batch of image files to the training set (POST /projects/{projectId}/images/files).",
      method: "POST",
      path: "/projects/{projectId}/images/files",
      operationId: "CreateImagesFromFiles",
      inputSchema: batchSchema,
      execute: (c, input) => c.createImagesFromFiles(input.projectId, { images: input.images, tagIds: input.tagIds }),
    }),
    tool(client, {
      name: "get_images_by_ids",
      description: "Get images by id for a given project iteration (GET /projects/{projectId}/images/id).",
      method: "GET",
      path: "/projects/{projectId}/images/id",
      operationId: "GetImagesByIds",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          imageIds: idList("imageId", 256).optional(),
          iterationId: id("iterationId").optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.getImagesByIds(input.projectId, { imageIds: input.imageIds, iterationId: input.iterationId }),
    }),
    tool(client, {
      name: "create_images_from_predictions",
      description:
        "Add the specified predicted images to the training set (POST /projects/{projectId}/images/predictions).",
      method: "POST",
      path: "/projects/{projectId}/images/predictions",
      operationId: "CreateImagesFromPredictions",
      inputSchema: batchSchema,
      execute: (c, input) =>
        c.createImagesFromPredictions(input.projectId, { images: input.images, tagIds: input.tagIds }),
    }),
    tool(client, {
      name: "delete_image_regions",
      description: "Delete a set of image regions (DELETE /projects/{projectId}/images/regions).",
      method: "DELETE",
      path: "/projects/{projectId}/images/regions",
      operationId: "DeleteImageRegions",
      inputSchema: z.object({ projectId: id("projectId"), regionIds: idList("regionId", 64) }).strict(),
      execute: async (c, input) => {
        await c.deleteImageRegions(input.projectId, input.regionIds);
        return { deleted: input.regionIds.length };
      },
    }),
    tool(client, {
      name: "create_image_regions",
      description: "Create a set of image regions (POST /projects/{projectId}/images/regions).",
      method: "POST",
      path: "/projects/{projectId}/images/regions",
      operationId: "CreateImageRegions",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          regions: z
            .array(
              z
                .object({
                  imageId: id("imageId"),
                  tagId: id("tagId"),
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
      execute: (c, input) => c.createImageRegions(input.projectId, { regions: input.regions }),
    }),
    tool(client, {
      name: "query_suggested_images",
      description:
        "Get untagged images whose suggested tags match given tags (POST /projects/{projectId}/images/suggested).",
      method: "POST",
      path: "/projects/{projectId}/images/suggested",
      operationId: "QuerySuggestedImages",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId"),
          tagIds: idList("tagId", 20).optional(),
          threshold: z.number().min(0).max(1).optional(),
          continuation: z.string().max(1024).optional(),
          session: z.string().max(1024).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.querySuggestedImages(input.projectId, input.iterationId, {
          tagIds: input.tagIds,
          threshold: input.threshold,
          continuation: input.continuation,
          session: input.session,
        }),
    }),
    tool(client, {
      name: "query_suggested_image_count",
      description: "Count untagged images per suggested tag (POST /projects/{projectId}/images/suggested/count).",
      method: "POST",
      path: "/projects/{projectId}/images/suggested/count",
      operationId: "QuerySuggestedImageCount",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId"),
          tagIds: idList("tagId", 20).optional(),
          threshold: z.number().min(0).max(1).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.querySuggestedImageCount(input.projectId, input.iterationId, {
          tagIds: input.tagIds,
          threshold: input.threshold,
        }),
    }),
    tool(client, {
      name: "get_tagged_images",
      description: "Get tagged images for a given project iteration (GET /projects/{projectId}/images/tagged).",
      method: "GET",
      path: "/projects/{projectId}/images/tagged",
      operationId: "GetTaggedImages",
      inputSchema: imageQuerySchema.extend({ projectId: id("projectId") }).strict(),
      execute: (c, input) => {
        const { projectId, ...query } = input;
        return c.getTaggedImages(projectId, query);
      },
    }),
    tool(client, {
      name: "get_tagged_image_count",
      description: "Count images tagged with the provided tag ids (GET /projects/{projectId}/images/tagged/count).",
      method: "GET",
      path: "/projects/{projectId}/images/tagged/count",
      operationId: "GetTaggedImageCount",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId").optional(),
          tagIds: idList("tagId", 20).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.getTaggedImageCount(input.projectId, { iterationId: input.iterationId, tagIds: input.tagIds }),
    }),
    tool(client, {
      name: "delete_image_tags",
      description: "Remove a set of tags from a set of images (DELETE /projects/{projectId}/images/tags).",
      method: "DELETE",
      path: "/projects/{projectId}/images/tags",
      operationId: "DeleteImageTags",
      inputSchema: z
        .object({ projectId: id("projectId"), imageIds: idList("imageId", 64), tagIds: idList("tagId", 20) })
        .strict(),
      execute: async (c, input) => {
        await c.deleteImageTags(input.projectId, input.imageIds, input.tagIds);
        return { deleted: true };
      },
    }),
    tool(client, {
      name: "create_image_tags",
      description: "Associate a set of images with a set of tags (POST /projects/{projectId}/images/tags).",
      method: "POST",
      path: "/projects/{projectId}/images/tags",
      operationId: "CreateImageTags",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          tags: z.array(z.object({ imageId: id("imageId"), tagId: id("tagId") }).strict()).max(128).default([]),
        })
        .strict(),
      execute: (c, input) => c.createImageTags(input.projectId, { tags: input.tags }),
    }),
    tool(client, {
      name: "get_untagged_images",
      description: "Get untagged images for a given project iteration (GET /projects/{projectId}/images/untagged).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged",
      operationId: "GetUntaggedImages",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId").optional(),
          orderBy: z.enum(["Newest", "Oldest"]).optional(),
          take: z.number().int().min(0).max(256).optional(),
          skip: z.number().int().min(0).optional(),
        })
        .strict(),
      execute: (c, input) => {
        const { projectId, ...query } = input;
        return c.getUntaggedImages(projectId, query);
      },
    }),
    tool(client, {
      name: "get_untagged_image_count",
      description: "Count untagged images (GET /projects/{projectId}/images/untagged/count).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged/count",
      operationId: "GetUntaggedImageCount",
      inputSchema: z.object({ projectId: id("projectId"), iterationId: id("iterationId").optional() }).strict(),
      execute: (c, input) => c.getUntaggedImageCount(input.projectId, { iterationId: input.iterationId }),
    }),
    tool(client, {
      name: "create_images_from_urls",
      description: "Add images from urls to the training set (POST /projects/{projectId}/images/urls).",
      method: "POST",
      path: "/projects/{projectId}/images/urls",
      operationId: "CreateImagesFromUrls",
      inputSchema: batchSchema,
      execute: (c, input) => c.createImagesFromUrls(input.projectId, { images: input.images, tagIds: input.tagIds }),
    }),
    tool(client, {
      name: "get_image_region_proposals",
      description: "Get region proposals for an image (POST /projects/{projectId}/images/{imageId}/regionproposals).",
      method: "POST",
      path: "/projects/{projectId}/images/{imageId}/regionproposals",
      operationId: "GetImageRegionProposals",
      inputSchema: z.object({ projectId: id("projectId"), imageId: id("imageId") }).strict(),
      execute: (c, input) => c.getImageRegionProposals(input.projectId, input.imageId),
    }),
    tool(client, {
      name: "get_iterations",
      description: "Get iterations for the project (GET /projects/{projectId}/iterations).",
      method: "GET",
      path: "/projects/{projectId}/iterations",
      operationId: "GetIterations",
      inputSchema: projectIdSchema,
      execute: (c, input) => c.getIterations(input.projectId),
    }),
    tool(client, {
      name: "delete_iteration",
      description: "Delete a specific iteration of a project (DELETE /projects/{projectId}/iterations/{iterationId}).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "DeleteIteration",
      inputSchema: iterationPathSchema,
      execute: async (c, input) => {
        await c.deleteIteration(input.projectId, input.iterationId);
        return { deleted: input.iterationId };
      },
    }),
    tool(client, {
      name: "get_iteration",
      description: "Get a specific iteration (GET /projects/{projectId}/iterations/{iterationId}).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "GetIteration",
      inputSchema: iterationPathSchema,
      execute: (c, input) => c.getIteration(input.projectId, input.iterationId),
    }),
    tool(client, {
      name: "update_iteration",
      description: "Update a specific iteration (PATCH /projects/{projectId}/iterations/{iterationId}).",
      method: "PATCH",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "UpdateIteration",
      inputSchema: z
        .object({ projectId: id("projectId"), iterationId: id("iterationId"), name: z.string().min(1).max(255) })
        .strict(),
      execute: (c, input) => c.updateIteration(input.projectId, input.iterationId, { name: input.name }),
    }),
    tool(client, {
      name: "get_exports",
      description: "Get the list of exports for an iteration (GET /projects/{projectId}/iterations/{iterationId}/export).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "GetExports",
      inputSchema: iterationPathSchema,
      execute: (c, input) => c.getExports(input.projectId, input.iterationId),
    }),
    tool(client, {
      name: "export_iteration",
      description: "Export a trained iteration (POST /projects/{projectId}/iterations/{iterationId}/export).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "ExportIteration",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId"),
          platform: z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]),
          flavor: z
            .enum(["Linux", "Windows", "ONNX10", "ONNX12", "ARM", "TensorFlowNormal", "TensorFlowLite"])
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.exportIteration(input.projectId, input.iterationId, {
          platform: input.platform,
          flavor: input.flavor,
        }),
    }),
    tool(client, {
      name: "get_iteration_performance",
      description:
        "Get detailed performance of an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance",
      operationId: "GetIterationPerformance",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId"),
          threshold: z.number().min(0).max(1).optional(),
          overlapThreshold: z.number().min(0).max(1).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.getIterationPerformance(input.projectId, input.iterationId, {
          threshold: input.threshold,
          overlapThreshold: input.overlapThreshold,
        }),
    }),
    tool(client, {
      name: "get_image_performances",
      description:
        "Get images with predictions for an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance/images).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
      operationId: "GetImagePerformances",
      inputSchema: imageQuerySchema.extend({ projectId: id("projectId"), iterationId: id("iterationId") }).strict(),
      execute: (c, input) => {
        const { projectId, iterationId, ...query } = input;
        return c.getImagePerformances(projectId, iterationId, query);
      },
    }),
    tool(client, {
      name: "get_image_performance_count",
      description:
        "Count images with prediction results (GET /projects/{projectId}/iterations/{iterationId}/performance/images/count).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      operationId: "GetImagePerformanceCount",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId"),
          tagIds: idList("tagId", 20).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.getImagePerformanceCount(input.projectId, input.iterationId, { tagIds: input.tagIds }),
    }),
    tool(client, {
      name: "unpublish_iteration",
      description: "Unpublish a specific iteration (DELETE /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "UnpublishIteration",
      inputSchema: iterationPathSchema,
      execute: async (c, input) => {
        await c.unpublishIteration(input.projectId, input.iterationId);
        return { unpublished: input.iterationId };
      },
    }),
    tool(client, {
      name: "publish_iteration",
      description: "Publish a specific iteration (POST /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "PublishIteration",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          iterationId: id("iterationId"),
          publishName: z.string().min(1).max(255),
          predictionId: z.string().min(1).max(1024),
        })
        .strict(),
      execute: (c, input) =>
        c.publishIteration(input.projectId, input.iterationId, {
          publishName: input.publishName,
          predictionId: input.predictionId,
        }),
    }),
    tool(client, {
      name: "delete_prediction",
      description: "Delete a set of predicted images (DELETE /projects/{projectId}/predictions).",
      method: "DELETE",
      path: "/projects/{projectId}/predictions",
      operationId: "DeletePrediction",
      inputSchema: z.object({ projectId: id("projectId"), ids: idList("id", 64) }).strict(),
      execute: async (c, input) => {
        await c.deletePrediction(input.projectId, input.ids);
        return { deleted: input.ids.length };
      },
    }),
    tool(client, {
      name: "query_predictions",
      description: "Get images sent to the prediction endpoint (POST /projects/{projectId}/predictions/query).",
      method: "POST",
      path: "/projects/{projectId}/predictions/query",
      operationId: "QueryPredictions",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          session: z.string().max(1024).optional(),
          continuation: z.string().max(1024).optional(),
          maxCount: z.number().int().min(0).optional(),
          orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
          iterationId: id("iterationId").nullable().optional(),
          tagIds: idList("tagId", 2).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.queryPredictions(input.projectId, {
          session: input.session,
          continuation: input.continuation,
          maxCount: input.maxCount,
          orderBy: input.orderBy,
          iterationId: input.iterationId,
          tags: input.tagIds?.map((tagId) => ({ id: tagId })),
        }),
    }),
    tool(client, {
      name: "quick_test_image",
      description: "Quick test an image (POST /projects/{projectId}/quicktest/image).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/image",
      operationId: "QuickTestImage",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          imageData: z.string().min(1).max(MAX_INPUT_STRING).describe("Base64 encoded image payload"),
          iterationId: id("iterationId").optional(),
          store: z.boolean().optional(),
        })
        .strict(),
      execute: (c, input) => {
        const bytes = Uint8Array.from(atob(input.imageData), (char) => char.charCodeAt(0));
        return c.quickTestImage(input.projectId, new Blob([bytes]), {
          iterationId: input.iterationId,
          store: input.store,
        });
      },
    }),
    tool(client, {
      name: "quick_test_image_url",
      description: "Quick test an image url (POST /projects/{projectId}/quicktest/url).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/url",
      operationId: "QuickTestImageUrl",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          url: httpUrl(),
          iterationId: id("iterationId").optional(),
          store: z.boolean().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.quickTestImageUrl(input.projectId, { url: input.url }, {
          iterationId: input.iterationId,
          store: input.store,
        }),
    }),
    tool(client, {
      name: "get_tags",
      description: "Get the tags for a project and iteration (GET /projects/{projectId}/tags).",
      method: "GET",
      path: "/projects/{projectId}/tags",
      operationId: "GetTags",
      inputSchema: z.object({ projectId: id("projectId"), iterationId: id("iterationId").optional() }).strict(),
      execute: (c, input) => c.getTags(input.projectId, { iterationId: input.iterationId }),
    }),
    tool(client, {
      name: "create_tag",
      description: "Create a tag for the project (POST /projects/{projectId}/tags).",
      method: "POST",
      path: "/projects/{projectId}/tags",
      operationId: "CreateTag",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          name: z.string().min(1).max(255),
          description: z.string().max(1024).optional(),
          type: z.enum(["Regular", "Negative"]).optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.createTag(input.projectId, { name: input.name, description: input.description, type: input.type }),
    }),
    tool(client, {
      name: "delete_tag",
      description: "Delete a tag from the project (DELETE /projects/{projectId}/tags/{tagId}).",
      method: "DELETE",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "DeleteTag",
      inputSchema: z.object({ projectId: id("projectId"), tagId: id("tagId") }).strict(),
      execute: async (c, input) => {
        await c.deleteTag(input.projectId, input.tagId);
        return { deleted: input.tagId };
      },
    }),
    tool(client, {
      name: "get_tag",
      description: "Get information about a specific tag (GET /projects/{projectId}/tags/{tagId}).",
      method: "GET",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "GetTag",
      inputSchema: z
        .object({ projectId: id("projectId"), tagId: id("tagId"), iterationId: id("iterationId").optional() })
        .strict(),
      execute: (c, input) => c.getTag(input.projectId, input.tagId, { iterationId: input.iterationId }),
    }),
    tool(client, {
      name: "update_tag",
      description: "Update a tag (PATCH /projects/{projectId}/tags/{tagId}).",
      method: "PATCH",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "UpdateTag",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          tagId: id("tagId"),
          name: z.string().min(1).max(255),
          description: z.string().max(1024).nullable(),
          type: z.enum(["Regular", "Negative"]),
        })
        .strict(),
      execute: (c, input) =>
        c.updateTag(input.projectId, input.tagId, {
          name: input.name,
          description: input.description,
          type: input.type,
        }),
    }),
    tool(client, {
      name: "suggest_tags_and_regions",
      description:
        "Suggest tags and regions for a batch of untagged images (POST /projects/{projectId}/tagsandregions/suggestions).",
      method: "POST",
      path: "/projects/{projectId}/tagsandregions/suggestions",
      operationId: "SuggestTagsAndRegions",
      inputSchema: z
        .object({ projectId: id("projectId"), iterationId: id("iterationId"), imageIds: idList("imageId", 64) })
        .strict(),
      execute: (c, input) => c.suggestTagsAndRegions(input.projectId, input.iterationId, input.imageIds),
    }),
    tool(client, {
      name: "train_project",
      description: "Queue a project for training (POST /projects/{projectId}/train).",
      method: "POST",
      path: "/projects/{projectId}/train",
      operationId: "TrainProject",
      inputSchema: z
        .object({
          projectId: id("projectId"),
          trainingType: z.enum(["Regular", "Advanced"]).optional(),
          reservedBudgetInHours: z.number().int().min(0).optional(),
          forceTrain: z.boolean().optional(),
          notificationEmailAddress: email().optional(),
        })
        .strict(),
      execute: (c, input) =>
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
export function createMcpServer(client: TrainingClient): McpServer {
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
      const match = tools.find((entry) => entry.name === name);
      if (!match) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(String(name))}` }], isError: true };
      }
      return match.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TrainingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TrainingClient());
