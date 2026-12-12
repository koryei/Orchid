/**
 * Semantic MCP server over the Training SDK: one tool per OpenAPI operation.
 *
 * Tool schemas are generated from each row's path template plus a compact
 * field table, so 48 strict Zod schemas exist without being typed out by hand.
 */

import { z } from "zod";
import { OrchidClient } from "./client";
import { ROUTES, humanize, templateParams, toolName } from "./endpoints";
import type { ApiError } from "./transport";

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
const flag = (description: string): z.ZodOptional<z.ZodBoolean> => z.boolean().optional().describe(description);
const count = (description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(0).optional().describe(description);

const projectId = id("The project id (UUID).");
const iterationId = id("The iteration id (UUID).");

const PLATFORMS = ["CoreML", "TensorFlow", "DockerFile", "ONNX", "VAIDK"] as const;
const FLAVORS = ["Linux", "Windows", "ONNX10", "ONNX12", "ARM", "TensorFlowNormal", "TensorFlowLite"] as const;

const boundingBoxSchema = z
  .object({
    left: z.number().describe("Coordinate of the left boundary."),
    top: z.number().describe("Coordinate of the top boundary."),
    width: z.number().describe("Width."),
    height: z.number().describe("Height."),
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

const projectSchema = z
  .object({
    id: id("The project id.").optional(),
    name: z.string().min(1).describe("The name of the project."),
    description: z.string().nullable().describe("The description of the project."),
    settings: z
      .object({
        domainId: id("The id of the Domain to use with this project."),
        classificationType: z.enum(["Multiclass", "Multilabel"]).nullable().optional(),
        targetExportPlatforms: z.array(z.enum(PLATFORMS)).optional(),
        detectionParameters: z.string().optional(),
        useNegativeSet: z.boolean().nullable().optional(),
        imageProcessingSettings: z
          .object({ augmentationMethods: z.record(z.boolean()).nullable().optional() })
          .strict()
          .optional(),
      })
      .strict(),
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
    exportableTo: z.array(z.enum(PLATFORMS)).optional(),
    domainId: id("The domain the iteration was trained on.").nullable().optional(),
    classificationType: z.enum(["Multiclass", "Multilabel"]).nullable().optional(),
    trainingType: z.enum(["Regular", "Advanced"]).optional(),
    reservedBudgetInHours: z.number().int().optional(),
    publishName: z.string().optional(),
    originalPublishResourceId: z.string().optional(),
    trainingTimeInMinutes: z.number().int().optional(),
  })
  .strict();

const batchSchema = z
  .object({
    images: z.array(z.record(z.unknown())).optional(),
    tags: z.array(z.record(z.unknown())).optional(),
    regions: z.array(regionSchema.extend({ imageId: id("Id of the image.") }).strict()).optional(),
    tagIds: idList("Tag ids applied to every image of the batch.").optional(),
  })
  .strict();

const tokenSchema = z
  .object({
    tagIds: idList("Existing tag ids to filter on.").optional(),
    threshold: z.number().optional().describe("Confidence threshold."),
    session: z.string().optional().describe("Session id for the database query."),
    continuation: z.string().optional().describe("Continuation id for pagination."),
    maxCount: count("Maximum number of results to return."),
    sortBy: z.enum(["UncertaintyAscending", "UncertaintyDescending"]).optional(),
    orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
    tags: z.array(z.record(z.unknown())).optional(),
    iterationId: id("Iteration id.").nullable().optional(),
    startTime: z.string().nullable().optional(),
    endTime: z.string().nullable().optional(),
    application: z.string().optional(),
  })
  .strict();

const filterSchema = z
  .object({
    tagIds: idList("Existing tag ids in the project.").optional(),
    threshold: z.number().optional().describe("Confidence threshold."),
  })
  .strict();

const trainingParametersSchema = z
  .object({ selectedTags: idList("Tags selected for this training session.").optional() })
  .strict();

/** Field catalogue: every extra (non-path) input a row accepts. */
const FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  name: z.string().min(1).describe("The name."),
  description: z.string().optional().describe("The description."),
  domainId: id("The id of the domain.").optional(),
  classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
  targetExportPlatforms: z.array(z.enum(PLATFORMS)).optional(),
  token: tokenSchema,
  imageIds: idList("Image ids."),
  allImages: flag("Delete all images."),
  allIterations: flag("Remove these images from all iterations."),
  imageData: id("Binary image data (JPEG, GIF, PNG or BMP), up to 6MB."),
  tagIds: idList("Tag ids."),
  batch: batchSchema,
  regionIds: idList("Regions to delete. Limited to 64."),
  iterationId: iterationId.optional(),
  filter: filterSchema,
  orderBy: z.enum(["Newest", "Oldest"]).optional().describe("The ordering. Defaults to newest."),
  take: count("Maximum number of images to return (default 50, max 256)."),
  skip: count("Number of images to skip before beginning the batch."),
  imageId: id("The image id (UUID)."),
  iteration: iterationSchema,
  platform: z.enum(PLATFORMS),
  flavor: z.enum(FLAVORS).optional(),
  threshold: z.number().optional().describe("Threshold used to determine true predictions."),
  overlapThreshold: z.number().optional().describe("Bounding box overlap threshold."),
  publishName: id("The name to give the published iteration."),
  predictionId: id("The id of the prediction resource to publish to."),
  ids: idList("The prediction ids. Limited to 64."),
  store: flag("Store the result of this prediction. Defaults to true."),
  url: z.string().url().describe("Url of the image."),
  type: z.enum(["Regular", "Negative"]).optional().describe("Optional type for the tag."),
  tag: tagSchema,
  trainingType: z.enum(["Regular", "Advanced"]).optional(),
  reservedBudgetInHours: count("The number of hours reserved as budget for training."),
  forceTrain: flag("Force train even if dataset and configuration did not change."),
  notificationEmailAddress: z.string().email().optional().describe("Email notified when training finishes."),
  trainingParameters: trainingParametersSchema.optional(),
};

/** Extra fields of each row, by row index. Path parameters come from the template. */
const EXTRA: Readonly<Record<number, readonly string[]>> = {
  3: ["name", "description", "domainId", "classificationType", "targetExportPlatforms"],
  4: ["token"],
  9: ["imageIds", "allImages", "allIterations"],
  10: ["imageData", "tagIds"],
  11: ["batch"],
  12: ["imageIds", "iterationId"],
  13: ["batch"],
  14: ["regionIds"],
  15: ["batch"],
  16: ["iterationId", "token"],
  17: ["iterationId", "filter"],
  18: ["iterationId", "tagIds", "orderBy", "take", "skip"],
  19: ["iterationId", "tagIds"],
  20: ["imageIds", "tagIds"],
  21: ["batch"],
  22: ["iterationId", "orderBy", "take", "skip"],
  23: ["iterationId"],
  24: ["batch"],
  29: ["iteration"],
  31: ["platform", "flavor"],
  32: ["threshold", "overlapThreshold"],
  33: ["tagIds", "orderBy", "take", "skip"],
  34: ["tagIds"],
  36: ["publishName", "predictionId"],
  37: ["ids"],
  38: ["token"],
  39: ["imageData", "iterationId", "store"],
  40: ["url", "iterationId", "store"],
  41: ["iterationId"],
  42: ["name", "description", "type"],
  44: ["iterationId"],
  45: ["tag"],
  46: ["iterationId", "imageIds"],
  47: ["trainingType", "reservedBudgetInHours", "forceTrain", "notificationEmailAddress", "trainingParameters"],
};

/** Builds the strict input schema of one row from its template and field table. */
export function rowSchema(row: number): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of templateParams(ROUTES[row]?.path ?? "")) {
    shape[name] = name === "projectId" ? projectId : name === "iterationId" ? iterationId : id(`The ${name}.`);
  }
  for (const field of EXTRA[row] ?? []) {
    const schema = FIELDS[field];
    if (schema !== undefined) {
      shape[field] = schema;
    }
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = typeof (error as ApiError | undefined)?.status === "number" ? (error as ApiError).status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function runTool(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((route, row) => {
    const schema = rowSchema(row);
    return {
      name: toolName(route.operationId),
      description: `${humanize(route.operationId)} (${route.method} ${route.path}).`,
      method: route.method,
      path: route.path,
      operationId: route.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        runTool(schema, input, (parsed) => client.invoke(row, parsed) as Promise<unknown>),
    };
  });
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
