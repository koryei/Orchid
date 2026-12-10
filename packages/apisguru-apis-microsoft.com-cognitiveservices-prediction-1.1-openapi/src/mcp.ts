import { z } from "zod";
import {
  ApiError,
  PredictionClient,
  type ImagePredictionResult,
  type ImageUrl,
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

/** Semantic MCP server exposing every operation of the Prediction Endpoint. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-prediction-1.1-openapi";
const SERVER_VERSION = "1.1.0";

const projectIdSchema = z
  .string()
  .uuid()
  .describe("Project id (UUID) that owns the trained iteration");

const iterationIdSchema = z
  .string()
  .uuid()
  .optional()
  .describe("Iteration id (UUID) to evaluate against; defaults to the project iteration");

const applicationSchema = z
  .string()
  .min(1)
  .max(256)
  .optional()
  .describe("Name of the application using the endpoint");

const imageDataSchema = z
  .union([z.instanceof(Blob), z.instanceof(Uint8Array), z.instanceof(ArrayBuffer)])
  .describe("Raw image bytes (JPEG/PNG) to classify");

const imageUrlSchema = z
  .string()
  .url()
  .describe("Publicly reachable http(s) URL of the image to classify");

const queryShape = {
  iterationId: iterationIdSchema,
  application: applicationSchema,
};

const predictImageInputSchema = z
  .object({ projectId: projectIdSchema, imageData: imageDataSchema, ...queryShape })
  .strict();

const predictImageUrlInputSchema = z
  .object({ projectId: projectIdSchema, url: imageUrlSchema, ...queryShape })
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
export function createMcpTools(client: PredictionClient): readonly McpTool[] {
  return [
    {
      name: "predict_image",
      description:
        "Classify an uploaded image and persist the prediction in the project (POST /{projectId}/image).",
      method: "POST",
      path: "/{projectId}/image",
      operationId: "PredictImage",
      inputSchema: predictImageInputSchema,
      handler: (input) =>
        run(predictImageInputSchema, input, async (parsed): Promise<ImagePredictionResult> =>
          client.predictImage({
            projectId: parsed.projectId,
            imageData: parsed.imageData,
            iterationId: parsed.iterationId,
            application: parsed.application,
          })
        ),
    },
    {
      name: "predict_image_with_no_store",
      description:
        "Classify an uploaded image without persisting the prediction (POST /{projectId}/image/nostore).",
      method: "POST",
      path: "/{projectId}/image/nostore",
      operationId: "PredictImageWithNoStore",
      inputSchema: predictImageInputSchema,
      handler: (input) =>
        run(predictImageInputSchema, input, async (parsed): Promise<ImagePredictionResult> =>
          client.predictImageWithNoStore({
            projectId: parsed.projectId,
            imageData: parsed.imageData,
            iterationId: parsed.iterationId,
            application: parsed.application,
          })
        ),
    },
    {
      name: "predict_image_url",
      description:
        "Classify a remote image by URL and persist the prediction in the project (POST /{projectId}/url).",
      method: "POST",
      path: "/{projectId}/url",
      operationId: "PredictImageUrl",
      inputSchema: predictImageUrlInputSchema,
      handler: (input) =>
        run(predictImageUrlInputSchema, input, async (parsed): Promise<ImagePredictionResult> =>
          client.predictImageUrl({
            projectId: parsed.projectId,
            url: parsed.url,
            iterationId: parsed.iterationId,
            application: parsed.application,
          })
        ),
    },
    {
      name: "predict_image_url_with_no_store",
      description:
        "Classify a remote image by URL without persisting the prediction (POST /{projectId}/url/nostore).",
      method: "POST",
      path: "/{projectId}/url/nostore",
      operationId: "PredictImageUrlWithNoStore",
      inputSchema: predictImageUrlInputSchema,
      handler: (input) =>
        run(predictImageUrlInputSchema, input, async (parsed): Promise<ImagePredictionResult> =>
          client.predictImageUrlWithNoStore({
            projectId: parsed.projectId,
            url: parsed.url,
            iterationId: parsed.iterationId,
            application: parsed.application,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PredictionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PredictionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PredictionClient());

export type { ImageUrl };
