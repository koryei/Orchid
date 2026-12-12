/**
 * Semantic MCP server for the Microsoft Custom Vision Training API.
 *
 * One tool per OpenAPI operation, built from a compact table: a row names the
 * operation, the path parameter schemas, the query parameter schemas and an
 * optional body schema, so no schema is typed out twice.
 */
import { z } from "zod";
import { ApiError, redactSecrets } from "./guards";
import { TrainingClient } from "./client";
import type { QueryBag, QueryValue } from "./types";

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

const MAX_INPUT_DEPTH = 12;
const MAX_INPUT_ENTRIES = 512;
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

const platform = z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"]);

/** Shared paging fields of every image listing. */
const imageQueryFields: Readonly<Record<string, z.ZodTypeAny>> = {
  iterationId: id("iterationId"),
  tagIds: idList("tagId", 256),
  orderBy: z.enum(["Newest", "Oldest"]),
  take: z.number().int().min(0).max(256),
  skip: z.number().int().min(0),
};

const batchSchema = z
  .object({
    tagIds: idList("tagId", 20).optional(),
    images: z.array(z.record(z.unknown())).max(64).default([]),
  })
  .strict();

/** One operation of the MCP surface, described as data instead of code. */
interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params?: Readonly<Record<string, z.ZodTypeAny>>;
  readonly query?: Readonly<Record<string, z.ZodTypeAny>>;
  readonly body?: z.ZodTypeAny;
  readonly execute?: (client: TrainingClient, input: Record<string, unknown>) => Promise<unknown>;
}

/** Path parameter names of a template, in template order. */
function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    if (match[1] !== undefined) {
      names.push(match[1]);
    }
  }
  return names;
}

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

/** Splits one flat tool input into path parameters, query and JSON body. */
function splitInput(row: ToolRow, input: Record<string, unknown>): {
  pathParams: Record<string, string>;
  query: QueryBag;
  body: unknown;
} {
  const pathParams: Record<string, string> = {};
  for (const name of pathNames(row.path)) {
    pathParams[name] = String(input[name]);
  }
  const query: QueryBag = {};
  for (const name of Object.keys(row.query ?? {})) {
    query[name] = input[name] as QueryValue;
  }
  return { pathParams, query, body: row.body === undefined ? undefined : input.body };
}

async function executeRow(client: TrainingClient, row: ToolRow, input: Record<string, unknown>): Promise<unknown> {
  if (row.execute) {
    return row.execute(client, input);
  }
  const { pathParams, query, body } = splitInput(row, input);
  return client.invoke(row.method, row.path, pathParams, query, body);
}

function buildTool(client: TrainingClient, row: ToolRow): McpTool {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(row.path)) {
    shape[name] = row.params?.[name] ?? id(name);
  }
  for (const [name, schema] of Object.entries(row.query ?? {})) {
    shape[name] = schema.optional();
  }
  if (row.body) {
    shape.body = row.body;
  }
  const inputSchema = z.object(shape).strict();
  return {
    name: row.name,
    description: row.description,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeToolInput(input);
        parsed = inputSchema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await executeRow(client, row, parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const base64Bytes = (imageData: string): Blob =>
  new Blob([Uint8Array.from(atob(imageData), (char) => char.charCodeAt(0))]);

const imageDataField = z.string().min(1).max(MAX_INPUT_STRING).describe("Base64 encoded image payload");

/** Every operation of the Training API as one table row. */
function toolRows(): ToolRow[] {
  return [
    {
      name: "get_domains",
      description: "Get a list of the available domains (GET /domains).",
      method: "GET",
      path: "/domains",
      operationId: "GetDomains",
    },
    {
      name: "get_domain",
      description: "Get information about a specific domain (GET /domains/{domainId}).",
      method: "GET",
      path: "/domains/{domainId}",
      operationId: "GetDomain",
    },
    {
      name: "get_projects",
      description: "Get your projects (GET /projects).",
      method: "GET",
      path: "/projects",
      operationId: "GetProjects",
    },
    {
      name: "create_project",
      description: "Create a project (POST /projects).",
      method: "POST",
      path: "/projects",
      operationId: "CreateProject",
      query: {
        name: z.string().min(1).max(255),
        description: z.string().max(1024),
        domainId: id("domainId"),
        classificationType: z.enum(["Multiclass", "Multilabel"]),
        targetExportPlatforms: z.array(platform),
      },
    },
    {
      name: "delete_project",
      description: "Delete a specific project (DELETE /projects/{projectId}).",
      method: "DELETE",
      path: "/projects/{projectId}",
      operationId: "DeleteProject",
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}", { projectId: String(input.projectId) });
        return { deleted: input.projectId };
      },
    },
    {
      name: "get_project",
      description: "Get a specific project (GET /projects/{projectId}).",
      method: "GET",
      path: "/projects/{projectId}",
      operationId: "GetProject",
    },
    {
      name: "update_project",
      description: "Update a specific project (PATCH /projects/{projectId}).",
      method: "PATCH",
      path: "/projects/{projectId}",
      operationId: "UpdateProject",
      body: z
        .object({
          name: z.string().min(1).max(255),
          description: z.string().max(1024).nullable(),
          domainId: id("domainId").optional(),
        })
        .strict(),
      execute: (client, input) => {
        const body = input.body as { name: string; description: string | null; domainId?: string };
        return client.invoke("PATCH", "/projects/{projectId}", { projectId: String(input.projectId) }, undefined, {
          name: body.name,
          description: body.description,
          settings: body.domainId ? { domainId: body.domainId } : {},
        });
      },
    },
    {
      name: "delete_images",
      description: "Delete images from the set of training images (DELETE /projects/{projectId}/images).",
      method: "DELETE",
      path: "/projects/{projectId}/images",
      operationId: "DeleteImages",
      query: { imageIds: idList("imageId", 256), allImages: z.boolean(), allIterations: z.boolean() },
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/images", { projectId: String(input.projectId) }, {
          imageIds: input.imageIds as QueryValue,
          allImages: input.allImages as QueryValue,
          allIterations: input.allIterations as QueryValue,
        });
        return { deleted: true };
      },
    },
    {
      name: "create_images_from_data",
      description: "Add the provided images to the set of training images (POST /projects/{projectId}/images).",
      method: "POST",
      path: "/projects/{projectId}/images",
      operationId: "CreateImagesFromData",
      query: { tagIds: idList("tagId", 20) },
      body: imageDataField,
      execute: (client, input) => {
        const form = new FormData();
        form.append("imageData", base64Bytes(String(input.body)), "image");
        return client.invoke("POST", "/projects/{projectId}/images", { projectId: String(input.projectId) }, {
          tagIds: input.tagIds as QueryValue,
        }, form);
      },
    },
    {
      name: "create_images_from_files",
      description: "Add a batch of image files to the training set (POST /projects/{projectId}/images/files).",
      method: "POST",
      path: "/projects/{projectId}/images/files",
      operationId: "CreateImagesFromFiles",
      body: batchSchema,
      execute: (client, input) => {
        const body = input.body as { images: unknown[]; tagIds?: string[] };
        return client.invoke("POST", "/projects/{projectId}/images/files", { projectId: String(input.projectId) }, undefined, {
          images: body.images,
          tagIds: body.tagIds,
        });
      },
    },
    {
      name: "get_images_by_ids",
      description: "Get images by id for a given project iteration (GET /projects/{projectId}/images/id).",
      method: "GET",
      path: "/projects/{projectId}/images/id",
      operationId: "GetImagesByIds",
      query: { imageIds: idList("imageId", 256), iterationId: id("iterationId") },
    },
    {
      name: "create_images_from_predictions",
      description: "Add the specified predicted images to the training set (POST /projects/{projectId}/images/predictions).",
      method: "POST",
      path: "/projects/{projectId}/images/predictions",
      operationId: "CreateImagesFromPredictions",
      body: batchSchema,
      execute: (client, input) => {
        const body = input.body as { images: unknown[]; tagIds?: string[] };
        return client.invoke("POST", "/projects/{projectId}/images/predictions", { projectId: String(input.projectId) }, undefined, {
          images: body.images,
          tagIds: body.tagIds,
        });
      },
    },
    {
      name: "delete_image_regions",
      description: "Delete a set of image regions (DELETE /projects/{projectId}/images/regions).",
      method: "DELETE",
      path: "/projects/{projectId}/images/regions",
      operationId: "DeleteImageRegions",
      query: { regionIds: idList("regionId", 64) },
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/images/regions", { projectId: String(input.projectId) }, {
          regionIds: input.regionIds as QueryValue,
        });
        return { deleted: (input.regionIds as string[]).length };
      },
    },
    {
      name: "create_image_regions",
      description: "Create a set of image regions (POST /projects/{projectId}/images/regions).",
      method: "POST",
      path: "/projects/{projectId}/images/regions",
      operationId: "CreateImageRegions",
      body: z
        .object({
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
      execute: (client, input) => {
        const body = input.body as { regions: unknown[] };
        return client.invoke("POST", "/projects/{projectId}/images/regions", { projectId: String(input.projectId) }, undefined, {
          regions: body.regions,
        });
      },
    },
    {
      name: "query_suggested_images",
      description: "Get untagged images whose suggested tags match given tags (POST /projects/{projectId}/images/suggested).",
      method: "POST",
      path: "/projects/{projectId}/images/suggested",
      operationId: "QuerySuggestedImages",
      query: {
        iterationId: id("iterationId"),
        tagIds: idList("tagId", 20),
        threshold: z.number().min(0).max(1),
        continuation: z.string().max(1024),
        session: z.string().max(1024),
      },
      execute: (client, input) =>
        client.invoke("POST", "/projects/{projectId}/images/suggested", { projectId: String(input.projectId) }, {
          iterationId: input.iterationId as QueryValue,
        }, {
          tagIds: input.tagIds,
          threshold: input.threshold,
          continuation: input.continuation,
          session: input.session,
        }),
    },
    {
      name: "query_suggested_image_count",
      description: "Count untagged images per suggested tag (POST /projects/{projectId}/images/suggested/count).",
      method: "POST",
      path: "/projects/{projectId}/images/suggested/count",
      operationId: "QuerySuggestedImageCount",
      query: { iterationId: id("iterationId"), tagIds: idList("tagId", 20), threshold: z.number().min(0).max(1) },
      execute: (client, input) =>
        client.invoke("POST", "/projects/{projectId}/images/suggested/count", { projectId: String(input.projectId) }, {
          iterationId: input.iterationId as QueryValue,
        }, {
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
      query: imageQueryFields,
    },
    {
      name: "get_tagged_image_count",
      description: "Count images tagged with the provided tag ids (GET /projects/{projectId}/images/tagged/count).",
      method: "GET",
      path: "/projects/{projectId}/images/tagged/count",
      operationId: "GetTaggedImageCount",
      query: { iterationId: id("iterationId"), tagIds: idList("tagId", 20) },
    },
    {
      name: "delete_image_tags",
      description: "Remove a set of tags from a set of images (DELETE /projects/{projectId}/images/tags).",
      method: "DELETE",
      path: "/projects/{projectId}/images/tags",
      operationId: "DeleteImageTags",
      query: { imageIds: idList("imageId", 64), tagIds: idList("tagId", 20) },
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/images/tags", { projectId: String(input.projectId) }, {
          imageIds: input.imageIds as QueryValue,
          tagIds: input.tagIds as QueryValue,
        });
        return { deleted: true };
      },
    },
    {
      name: "create_image_tags",
      description: "Associate a set of images with a set of tags (POST /projects/{projectId}/images/tags).",
      method: "POST",
      path: "/projects/{projectId}/images/tags",
      operationId: "CreateImageTags",
      body: z
        .object({
          tags: z.array(z.object({ imageId: id("imageId"), tagId: id("tagId") }).strict()).max(128).default([]),
        })
        .strict(),
      execute: (client, input) => {
        const body = input.body as { tags: unknown[] };
        return client.invoke("POST", "/projects/{projectId}/images/tags", { projectId: String(input.projectId) }, undefined, {
          tags: body.tags,
        });
      },
    },
    {
      name: "get_untagged_images",
      description: "Get untagged images for a given project iteration (GET /projects/{projectId}/images/untagged).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged",
      operationId: "GetUntaggedImages",
      query: {
        iterationId: id("iterationId"),
        orderBy: z.enum(["Newest", "Oldest"]),
        take: z.number().int().min(0).max(256),
        skip: z.number().int().min(0),
      },
    },
    {
      name: "get_untagged_image_count",
      description: "Count untagged images (GET /projects/{projectId}/images/untagged/count).",
      method: "GET",
      path: "/projects/{projectId}/images/untagged/count",
      operationId: "GetUntaggedImageCount",
      query: { iterationId: id("iterationId") },
    },
    {
      name: "create_images_from_urls",
      description: "Add images from urls to the training set (POST /projects/{projectId}/images/urls).",
      method: "POST",
      path: "/projects/{projectId}/images/urls",
      operationId: "CreateImagesFromUrls",
      body: batchSchema,
      execute: (client, input) => {
        const body = input.body as { images: unknown[]; tagIds?: string[] };
        return client.invoke("POST", "/projects/{projectId}/images/urls", { projectId: String(input.projectId) }, undefined, {
          images: body.images,
          tagIds: body.tagIds,
        });
      },
    },
    {
      name: "get_image_region_proposals",
      description: "Get region proposals for an image (POST /projects/{projectId}/images/{imageId}/regionproposals).",
      method: "POST",
      path: "/projects/{projectId}/images/{imageId}/regionproposals",
      operationId: "GetImageRegionProposals",
    },
    {
      name: "get_iterations",
      description: "Get iterations for the project (GET /projects/{projectId}/iterations).",
      method: "GET",
      path: "/projects/{projectId}/iterations",
      operationId: "GetIterations",
    },
    {
      name: "delete_iteration",
      description: "Delete a specific iteration of a project (DELETE /projects/{projectId}/iterations/{iterationId}).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "DeleteIteration",
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/iterations/{iterationId}", {
          projectId: String(input.projectId),
          iterationId: String(input.iterationId),
        });
        return { deleted: input.iterationId };
      },
    },
    {
      name: "get_iteration",
      description: "Get a specific iteration (GET /projects/{projectId}/iterations/{iterationId}).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "GetIteration",
    },
    {
      name: "update_iteration",
      description: "Update a specific iteration (PATCH /projects/{projectId}/iterations/{iterationId}).",
      method: "PATCH",
      path: "/projects/{projectId}/iterations/{iterationId}",
      operationId: "UpdateIteration",
      body: z.object({ name: z.string().min(1).max(255) }).strict(),
      execute: (client, input) => {
        const body = input.body as { name: string };
        return client.invoke("PATCH", "/projects/{projectId}/iterations/{iterationId}", {
          projectId: String(input.projectId),
          iterationId: String(input.iterationId),
        }, undefined, { name: body.name });
      },
    },
    {
      name: "get_exports",
      description: "Get the list of exports for an iteration (GET /projects/{projectId}/iterations/{iterationId}/export).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "GetExports",
    },
    {
      name: "export_iteration",
      description: "Export a trained iteration (POST /projects/{projectId}/iterations/{iterationId}/export).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/export",
      operationId: "ExportIteration",
      query: {
        platform,
        flavor: z.enum(["Linux", "Windows", "ONNX10", "ONNX12", "ARM", "TensorFlowNormal", "TensorFlowLite"]),
      },
    },
    {
      name: "get_iteration_performance",
      description: "Get detailed performance of an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance",
      operationId: "GetIterationPerformance",
      query: { threshold: z.number().min(0).max(1), overlapThreshold: z.number().min(0).max(1) },
    },
    {
      name: "get_image_performances",
      description: "Get images with predictions for an iteration (GET /projects/{projectId}/iterations/{iterationId}/performance/images).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
      operationId: "GetImagePerformances",
      query: imageQueryFields,
    },
    {
      name: "get_image_performance_count",
      description: "Count images with prediction results (GET /projects/{projectId}/iterations/{iterationId}/performance/images/count).",
      method: "GET",
      path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
      operationId: "GetImagePerformanceCount",
      query: { tagIds: idList("tagId", 20) },
    },
    {
      name: "unpublish_iteration",
      description: "Unpublish a specific iteration (DELETE /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "DELETE",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "UnpublishIteration",
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/iterations/{iterationId}/publish", {
          projectId: String(input.projectId),
          iterationId: String(input.iterationId),
        });
        return { unpublished: input.iterationId };
      },
    },
    {
      name: "publish_iteration",
      description: "Publish a specific iteration (POST /projects/{projectId}/iterations/{iterationId}/publish).",
      method: "POST",
      path: "/projects/{projectId}/iterations/{iterationId}/publish",
      operationId: "PublishIteration",
      query: { publishName: z.string().min(1).max(255), predictionId: z.string().min(1).max(1024) },
    },
    {
      name: "delete_prediction",
      description: "Delete a set of predicted images (DELETE /projects/{projectId}/predictions).",
      method: "DELETE",
      path: "/projects/{projectId}/predictions",
      operationId: "DeletePrediction",
      query: { ids: idList("id", 64) },
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/predictions", { projectId: String(input.projectId) }, {
          ids: input.ids as QueryValue,
        });
        return { deleted: (input.ids as string[]).length };
      },
    },
    {
      name: "query_predictions",
      description: "Get images sent to the prediction endpoint (POST /projects/{projectId}/predictions/query).",
      method: "POST",
      path: "/projects/{projectId}/predictions/query",
      operationId: "QueryPredictions",
      query: {
        session: z.string().max(1024),
        continuation: z.string().max(1024),
        maxCount: z.number().int().min(0),
        orderBy: z.enum(["Newest", "Oldest", "Suggested"]),
        iterationId: id("iterationId").nullable(),
        tagIds: idList("tagId", 2),
      },
      execute: (client, input) => {
        const tagIds = input.tagIds as string[] | undefined;
        return client.invoke("POST", "/projects/{projectId}/predictions/query", { projectId: String(input.projectId) }, undefined, {
          session: input.session,
          continuation: input.continuation,
          maxCount: input.maxCount,
          orderBy: input.orderBy,
          iterationId: input.iterationId,
          tags: tagIds?.map((tagId) => ({ id: tagId })),
        });
      },
    },
    {
      name: "quick_test_image",
      description: "Quick test an image (POST /projects/{projectId}/quicktest/image).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/image",
      operationId: "QuickTestImage",
      query: { iterationId: id("iterationId"), store: z.boolean() },
      body: imageDataField,
      execute: (client, input) => {
        const form = new FormData();
        form.append("imageData", base64Bytes(String(input.body)), "image");
        return client.invoke("POST", "/projects/{projectId}/quicktest/image", { projectId: String(input.projectId) }, {
          iterationId: input.iterationId as QueryValue,
          store: input.store as QueryValue,
        }, form);
      },
    },
    {
      name: "quick_test_image_url",
      description: "Quick test an image url (POST /projects/{projectId}/quicktest/url).",
      method: "POST",
      path: "/projects/{projectId}/quicktest/url",
      operationId: "QuickTestImageUrl",
      query: { iterationId: id("iterationId"), store: z.boolean() },
      body: z.object({ url: httpUrl() }).strict(),
      execute: (client, input) => {
        const body = input.body as { url: string };
        return client.invoke("POST", "/projects/{projectId}/quicktest/url", { projectId: String(input.projectId) }, {
          iterationId: input.iterationId as QueryValue,
          store: input.store as QueryValue,
        }, { url: body.url });
      },
    },
    {
      name: "get_tags",
      description: "Get the tags for a project and iteration (GET /projects/{projectId}/tags).",
      method: "GET",
      path: "/projects/{projectId}/tags",
      operationId: "GetTags",
      query: { iterationId: id("iterationId") },
    },
    {
      name: "create_tag",
      description: "Create a tag for the project (POST /projects/{projectId}/tags).",
      method: "POST",
      path: "/projects/{projectId}/tags",
      operationId: "CreateTag",
      query: { name: z.string().min(1).max(255), description: z.string().max(1024), type: z.enum(["Regular", "Negative"]) },
    },
    {
      name: "delete_tag",
      description: "Delete a tag from the project (DELETE /projects/{projectId}/tags/{tagId}).",
      method: "DELETE",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "DeleteTag",
      execute: async (client, input) => {
        await client.invoke("DELETE", "/projects/{projectId}/tags/{tagId}", {
          projectId: String(input.projectId),
          tagId: String(input.tagId),
        });
        return { deleted: input.tagId };
      },
    },
    {
      name: "get_tag",
      description: "Get information about a specific tag (GET /projects/{projectId}/tags/{tagId}).",
      method: "GET",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "GetTag",
      query: { iterationId: id("iterationId") },
    },
    {
      name: "update_tag",
      description: "Update a tag (PATCH /projects/{projectId}/tags/{tagId}).",
      method: "PATCH",
      path: "/projects/{projectId}/tags/{tagId}",
      operationId: "UpdateTag",
      body: z
        .object({
          name: z.string().min(1).max(255),
          description: z.string().max(1024).nullable(),
          type: z.enum(["Regular", "Negative"]),
        })
        .strict(),
      execute: (client, input) => {
        const body = input.body as { name: string; description: string | null; type: string };
        return client.invoke("PATCH", "/projects/{projectId}/tags/{tagId}", {
          projectId: String(input.projectId),
          tagId: String(input.tagId),
        }, undefined, { name: body.name, description: body.description, type: body.type });
      },
    },
    {
      name: "suggest_tags_and_regions",
      description: "Suggest tags and regions for a batch of untagged images (POST /projects/{projectId}/tagsandregions/suggestions).",
      method: "POST",
      path: "/projects/{projectId}/tagsandregions/suggestions",
      operationId: "SuggestTagsAndRegions",
      query: { iterationId: id("iterationId"), imageIds: idList("imageId", 64) },
    },
    {
      name: "train_project",
      description: "Queue a project for training (POST /projects/{projectId}/train).",
      method: "POST",
      path: "/projects/{projectId}/train",
      operationId: "TrainProject",
      query: {
        trainingType: z.enum(["Regular", "Advanced"]),
        reservedBudgetInHours: z.number().int().min(0),
        forceTrain: z.boolean(),
        notificationEmailAddress: email(),
      },
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TrainingClient): readonly McpTool[] {
  return toolRows().map((row) => buildTool(client, row));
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
