import { z } from "zod";
import {
  ApiError,
  VisionClient,
  type AltFormat,
  type BatchAnnotateFilesResponse,
  type BatchAnnotateImagesResponse,
  type CommonQuery,
  type Operation,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Vision API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vision-v1p1beta1-openapi";
const SERVER_VERSION = "1.0.0";

const jsonObjectSchema = z.record(z.string(), z.unknown());
const labelsSchema = z.record(z.string(), z.string());

const featureSchema = z
  .object({
    type: z
      .enum([
        "TYPE_UNSPECIFIED",
        "FACE_DETECTION",
        "LANDMARK_DETECTION",
        "LOGO_DETECTION",
        "LABEL_DETECTION",
        "TEXT_DETECTION",
        "DOCUMENT_TEXT_DETECTION",
        "SAFE_SEARCH_DETECTION",
        "IMAGE_PROPERTIES",
        "CROP_HINTS",
        "WEB_DETECTION",
        "PRODUCT_SEARCH",
        "OBJECT_LOCALIZATION",
      ])
      .optional()
      .describe("The feature type to detect"),
    maxResults: z.number().int().optional().describe("Maximum number of results of this type"),
    model: z
      .string()
      .optional()
      .describe('Model to use, e.g. "builtin/stable", "builtin/latest" or "builtin/weekly"'),
  })
  .strict();

const pointSchema = z.object({ x: z.number().optional(), y: z.number().optional() }).strict();

const boundingPolySchema = z
  .object({
    vertices: z.array(pointSchema).optional(),
    normalizedVertices: z.array(pointSchema).optional(),
  })
  .strict();

const imageContextSchema = z
  .object({
    languageHints: z.array(z.string()).optional().describe("Languages to use for TEXT_DETECTION"),
    cropHintsParams: z
      .object({ aspectRatios: z.array(z.number()).optional() })
      .strict()
      .optional()
      .describe("Parameters for crop hints annotation"),
    textDetectionParams: z
      .object({
        advancedOcrOptions: z.array(z.string()).optional(),
        enableTextDetectionConfidenceScore: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("Parameters for text detection"),
    webDetectionParams: z
      .object({ includeGeoResults: z.boolean().optional() })
      .strict()
      .optional()
      .describe("Parameters for web detection"),
    productSearchParams: z
      .object({
        boundingPoly: boundingPolySchema.optional(),
        filter: z.string().optional(),
        productCategories: z.array(z.string()).optional(),
        productSet: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Parameters for product search"),
    latLongRect: jsonObjectSchema.optional().describe("Not used by the service"),
  })
  .strict();

const imageSchema = z
  .object({
    content: z.string().optional().describe("Base64-encoded image bytes"),
    source: z
      .object({
        gcsImageUri: z.string().optional().describe("gs://bucket/object URI"),
        imageUri: z.string().optional().describe("Public HTTP(S) URL or gs:// URI"),
      })
      .strict()
      .optional()
      .describe("External image location"),
  })
  .strict();

const inputConfigSchema = z
  .object({
    content: z.string().optional().describe("Base64-encoded file bytes"),
    gcsSource: z.object({ uri: z.string().optional() }).strict().optional(),
    mimeType: z.string().optional().describe('E.g. "application/pdf", "image/tiff", "image/gif"'),
  })
  .strict();

const outputConfigSchema = z
  .object({
    batchSize: z.number().int().min(1).max(100).optional(),
    gcsDestination: z.object({ uri: z.string().optional() }).strict().optional(),
  })
  .strict();

const annotateImageRequestSchema = z
  .object({
    image: imageSchema.optional(),
    features: z.array(featureSchema).optional(),
    imageContext: imageContextSchema.optional(),
  })
  .strict();

const annotateFileRequestSchema = z
  .object({
    inputConfig: inputConfigSchema.optional(),
    features: z.array(featureSchema).optional(),
    imageContext: imageContextSchema.optional(),
    pages: z.array(z.number().int()).optional().describe("Pages to annotate (1-based, negatives from end)"),
  })
  .strict();

const asyncAnnotateFileRequestSchema = z
  .object({
    inputConfig: inputConfigSchema.optional(),
    features: z.array(featureSchema).optional(),
    imageContext: imageContextSchema.optional(),
    outputConfig: outputConfigSchema.optional(),
  })
  .strict();

const querySchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Selector for a partial response"),
    key: z.string().optional().describe("API key"),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
    quotaUser: z.string().max(40).optional().describe("Quota identifier (max 40 chars)"),
    uploadProtocol: z.string().optional().describe("Upload protocol"),
    uploadType: z.string().optional().describe("Legacy upload protocol"),
  })
  .strict();

const queryField = querySchema.optional().describe("Common Google API query parameters");
const labelsField = labelsSchema.optional().describe("User-defined metadata labels");

const batchFilesSchema = z
  .object({
    requests: z.array(annotateFileRequestSchema).optional().describe("Individual file annotation requests"),
    parent: z.string().optional().describe("Optional target project and location"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const asyncFilesSchema = z
  .object({
    requests: z
      .array(asyncAnnotateFileRequestSchema)
      .optional()
      .describe("Individual async file annotation requests"),
    parent: z.string().optional().describe("Optional target project and location"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const batchImagesSchema = z
  .object({
    requests: z.array(annotateImageRequestSchema).optional().describe("Individual image annotation requests"),
    parent: z.string().optional().describe("Optional target project and location"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const asyncImagesSchema = z
  .object({
    requests: z.array(annotateImageRequestSchema).optional().describe("Individual image annotation requests"),
    outputConfig: outputConfigSchema.optional().describe("Required output location and metadata"),
    parent: z.string().optional().describe("Optional target project and location"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const parentSchema = z
  .string()
  .min(1)
  .describe(
    "Target project and location, e.g. projects/project-A/locations/eu (location-ids: us, asia, eu)"
  );

const projectFilesSchema = z
  .object({
    parent: parentSchema,
    requests: z.array(annotateFileRequestSchema).optional().describe("Individual file annotation requests"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const projectAsyncFilesSchema = z
  .object({
    parent: parentSchema,
    requests: z
      .array(asyncAnnotateFileRequestSchema)
      .optional()
      .describe("Individual async file annotation requests"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const projectImagesSchema = z
  .object({
    parent: parentSchema,
    requests: z.array(annotateImageRequestSchema).optional().describe("Individual image annotation requests"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

const projectAsyncImagesSchema = z
  .object({
    parent: parentSchema,
    requests: z.array(annotateImageRequestSchema).optional().describe("Individual image annotation requests"),
    outputConfig: outputConfigSchema.optional().describe("Required output location and metadata"),
    labels: labelsField,
    query: queryField,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

function toQuery(query: z.infer<typeof querySchema> | undefined): CommonQuery {
  return {
    xgafv: query?.xgafv,
    accessToken: query?.accessToken,
    alt: query?.alt as AltFormat | undefined,
    callback: query?.callback,
    fields: query?.fields,
    key: query?.key,
    oauthToken: query?.oauthToken,
    prettyPrint: query?.prettyPrint,
    quotaUser: query?.quotaUser,
    uploadProtocol: query?.uploadProtocol,
    uploadType: query?.uploadType,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VisionClient): readonly McpTool[] {
  return [
    {
      name: "vision_files_annotate",
      description:
        "Perform image detection and annotation for a batch of PDF, TIFF or GIF files (POST /v1p1beta1/files:annotate).",
      method: "POST",
      path: "/v1p1beta1/files:annotate",
      operationId: "vision.files.annotate",
      inputSchema: batchFilesSchema,
      handler: (input) =>
        run(batchFilesSchema, input, (parsed): Promise<BatchAnnotateFilesResponse> =>
          client.annotateFiles(
            { requests: parsed.requests, parent: parsed.parent, labels: parsed.labels },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_files_async_batch_annotate",
      description:
        "Run asynchronous image detection and annotation for generic files, returning a long-running Operation (POST /v1p1beta1/files:asyncBatchAnnotate).",
      method: "POST",
      path: "/v1p1beta1/files:asyncBatchAnnotate",
      operationId: "vision.files.asyncBatchAnnotate",
      inputSchema: asyncFilesSchema,
      handler: (input) =>
        run(asyncFilesSchema, input, (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateFiles(
            { requests: parsed.requests, parent: parsed.parent, labels: parsed.labels },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_images_annotate",
      description: "Run image detection and annotation for a batch of images (POST /v1p1beta1/images:annotate).",
      method: "POST",
      path: "/v1p1beta1/images:annotate",
      operationId: "vision.images.annotate",
      inputSchema: batchImagesSchema,
      handler: (input) =>
        run(batchImagesSchema, input, (parsed): Promise<BatchAnnotateImagesResponse> =>
          client.annotateImages(
            { requests: parsed.requests, parent: parsed.parent, labels: parsed.labels },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_images_async_batch_annotate",
      description:
        "Run asynchronous image detection and annotation for a list of images, returning a long-running Operation (POST /v1p1beta1/images:asyncBatchAnnotate).",
      method: "POST",
      path: "/v1p1beta1/images:asyncBatchAnnotate",
      operationId: "vision.images.asyncBatchAnnotate",
      inputSchema: asyncImagesSchema,
      handler: (input) =>
        run(asyncImagesSchema, input, (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateImages(
            {
              requests: parsed.requests,
              outputConfig: parsed.outputConfig,
              parent: parsed.parent,
              labels: parsed.labels,
            },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_projects_locations_files_annotate",
      description:
        "Annotate a batch of files within a project location (POST /v1p1beta1/{parent}/files:annotate).",
      method: "POST",
      path: "/v1p1beta1/{parent}/files:annotate",
      operationId: "vision.projects.locations.files.annotate",
      inputSchema: projectFilesSchema,
      handler: (input) =>
        run(projectFilesSchema, input, (parsed): Promise<BatchAnnotateFilesResponse> =>
          client.annotateProjectFiles(
            parsed.parent,
            { requests: parsed.requests, labels: parsed.labels },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_projects_locations_files_async_batch_annotate",
      description:
        "Asynchronously annotate a batch of files within a project location (POST /v1p1beta1/{parent}/files:asyncBatchAnnotate).",
      method: "POST",
      path: "/v1p1beta1/{parent}/files:asyncBatchAnnotate",
      operationId: "vision.projects.locations.files.asyncBatchAnnotate",
      inputSchema: projectAsyncFilesSchema,
      handler: (input) =>
        run(projectAsyncFilesSchema, input, (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateProjectFiles(
            parsed.parent,
            { requests: parsed.requests, labels: parsed.labels },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_projects_locations_images_annotate",
      description:
        "Annotate a batch of images within a project location (POST /v1p1beta1/{parent}/images:annotate).",
      method: "POST",
      path: "/v1p1beta1/{parent}/images:annotate",
      operationId: "vision.projects.locations.images.annotate",
      inputSchema: projectImagesSchema,
      handler: (input) =>
        run(projectImagesSchema, input, (parsed): Promise<BatchAnnotateImagesResponse> =>
          client.annotateProjectImages(
            parsed.parent,
            { requests: parsed.requests, labels: parsed.labels },
            toQuery(parsed.query)
          )
        ),
    },
    {
      name: "vision_projects_locations_images_async_batch_annotate",
      description:
        "Asynchronously annotate a batch of images within a project location (POST /v1p1beta1/{parent}/images:asyncBatchAnnotate).",
      method: "POST",
      path: "/v1p1beta1/{parent}/images:asyncBatchAnnotate",
      operationId: "vision.projects.locations.images.asyncBatchAnnotate",
      inputSchema: projectAsyncImagesSchema,
      handler: (input) =>
        run(projectAsyncImagesSchema, input, (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateProjectImages(
            parsed.parent,
            {
              requests: parsed.requests,
              outputConfig: parsed.outputConfig,
              labels: parsed.labels,
            },
            toQuery(parsed.query)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VisionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VisionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VisionClient());
