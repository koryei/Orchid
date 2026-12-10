import { z } from "zod";
import {
  ApiError,
  CustomVisionPredictionClient,
  type ImageData,
  type ImagePrediction,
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

/** Semantic MCP server exposing every operation of the Prediction API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-prediction-3.0-openapi";
const SERVER_VERSION = "3.0.0";

const projectIdSchema = z
  .string()
  .uuid()
  .describe("The project id (UUID) that owns the published iteration");

const publishedNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Specifies the name of the model to evaluate against");

const applicationSchema = z
  .string()
  .min(1)
  .max(256)
  .optional()
  .describe("Optional. Specifies the name of application using the endpoint");

const imageDataSchema = z
  .string()
  .min(1)
  .describe("Binary image data (JPEG, GIF, PNG or BMP) as a string payload");

const imageUrlSchema = z
  .string()
  .url()
  .describe("Publicly reachable url of the image to evaluate");

const baseShape = {
  projectId: projectIdSchema,
  publishedName: publishedNameSchema,
  application: applicationSchema,
};

const imageInputSchema = z.object({ ...baseShape, imageData: imageDataSchema }).strict();
const urlInputSchema = z.object({ ...baseShape, imageUrl: imageUrlSchema }).strict();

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
export function createMcpTools(client: CustomVisionPredictionClient): readonly McpTool[] {
  const imageData = (value: string): ImageData => value;
  const imageUrl = (value: string): ImageUrl => ({ url: value });

  return [
    {
      name: "classify_image",
      description:
        "Classify an image and persist the prediction result. Send binary image data for a published classification iteration (POST /{projectId}/classify/iterations/{publishedName}/image).",
      method: "POST",
      path: "/{projectId}/classify/iterations/{publishedName}/image",
      operationId: "ClassifyImage",
      inputSchema: imageInputSchema,
      handler: (input) =>
        run(imageInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.classifyImage(parsed.projectId, parsed.publishedName, imageData(parsed.imageData), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "classify_image_no_store",
      description:
        "Classify an image without persisting the prediction result (POST /{projectId}/classify/iterations/{publishedName}/image/nostore).",
      method: "POST",
      path: "/{projectId}/classify/iterations/{publishedName}/image/nostore",
      operationId: "ClassifyImageWithNoStore",
      inputSchema: imageInputSchema,
      handler: (input) =>
        run(imageInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.classifyImageWithNoStore(parsed.projectId, parsed.publishedName, imageData(parsed.imageData), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "classify_image_url",
      description:
        "Classify an image referenced by url and persist the result (POST /{projectId}/classify/iterations/{publishedName}/url).",
      method: "POST",
      path: "/{projectId}/classify/iterations/{publishedName}/url",
      operationId: "ClassifyImageUrl",
      inputSchema: urlInputSchema,
      handler: (input) =>
        run(urlInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.classifyImageUrl(parsed.projectId, parsed.publishedName, imageUrl(parsed.imageUrl), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "classify_image_url_no_store",
      description:
        "Classify an image referenced by url without persisting the result (POST /{projectId}/classify/iterations/{publishedName}/url/nostore).",
      method: "POST",
      path: "/{projectId}/classify/iterations/{publishedName}/url/nostore",
      operationId: "ClassifyImageUrlWithNoStore",
      inputSchema: urlInputSchema,
      handler: (input) =>
        run(urlInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.classifyImageUrlWithNoStore(parsed.projectId, parsed.publishedName, imageUrl(parsed.imageUrl), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "detect_image",
      description:
        "Detect objects in an image and persist the result with bounding boxes (POST /{projectId}/detect/iterations/{publishedName}/image).",
      method: "POST",
      path: "/{projectId}/detect/iterations/{publishedName}/image",
      operationId: "DetectImage",
      inputSchema: imageInputSchema,
      handler: (input) =>
        run(imageInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.detectImage(parsed.projectId, parsed.publishedName, imageData(parsed.imageData), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "detect_image_no_store",
      description:
        "Detect objects in an image without persisting the result (POST /{projectId}/detect/iterations/{publishedName}/image/nostore).",
      method: "POST",
      path: "/{projectId}/detect/iterations/{publishedName}/image/nostore",
      operationId: "DetectImageWithNoStore",
      inputSchema: imageInputSchema,
      handler: (input) =>
        run(imageInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.detectImageWithNoStore(parsed.projectId, parsed.publishedName, imageData(parsed.imageData), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "detect_image_url",
      description:
        "Detect objects in an image referenced by url and persist the result (POST /{projectId}/detect/iterations/{publishedName}/url).",
      method: "POST",
      path: "/{projectId}/detect/iterations/{publishedName}/url",
      operationId: "DetectImageUrl",
      inputSchema: urlInputSchema,
      handler: (input) =>
        run(urlInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.detectImageUrl(parsed.projectId, parsed.publishedName, imageUrl(parsed.imageUrl), {
            application: parsed.application,
          })
        ),
    },
    {
      name: "detect_image_url_no_store",
      description:
        "Detect objects in an image referenced by url without persisting the result (POST /{projectId}/detect/iterations/{publishedName}/url/nostore).",
      method: "POST",
      path: "/{projectId}/detect/iterations/{publishedName}/url/nostore",
      operationId: "DetectImageUrlWithNoStore",
      inputSchema: urlInputSchema,
      handler: (input) =>
        run(urlInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.detectImageUrlWithNoStore(parsed.projectId, parsed.publishedName, imageUrl(parsed.imageUrl), {
            application: parsed.application,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CustomVisionPredictionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CustomVisionPredictionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CustomVisionPredictionClient());

export type { ImageData, ImagePrediction, ImageUrl };
