import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ImagePrediction,
  type PredictParams,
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

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-prediction-2.0-openapi";
const SERVER_VERSION = "2.0";

const projectIdSchema = z
  .string()
  .min(1)
  .describe("The project id (UUID) of the Custom Vision project");

const predictQuerySchema = z
  .object({
    iterationId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. Id of a particular iteration to evaluate against"),
    application: z.string().min(1).optional().describe("Optional. Name of the application using the endpoint"),
  })
  .strict();

const imageInputSchema = predictQuerySchema.extend({
  projectId: projectIdSchema,
  imageData: z
    .string()
    .min(1)
    .describe("Base64 encoded image bytes, or plain text sent as the imageData part"),
  contentType: z.string().min(1).optional().describe("Optional MIME type of the image, e.g. image/jpeg"),
});

const urlInputSchema = predictQuerySchema.extend({
  projectId: projectIdSchema,
  url: z.string().min(1).describe("Publicly reachable URL of the image to evaluate"),
});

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

function decodeImage(imageData: string, contentType: string | undefined): Blob {
  const binary = atob(imageData);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: contentType ?? "application/octet-stream" });
}

function queryOf(parsed: { iterationId?: string; application?: string }): PredictParams {
  return { iterationId: parsed.iterationId, application: parsed.application };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "predict_image",
      description:
        "Predict an image and store the result using POST /{projectId}/image. Returns tag predictions with probabilities.",
      method: "POST",
      path: "/{projectId}/image",
      operationId: "PredictImage",
      inputSchema: imageInputSchema,
      handler: (input) =>
        run(imageInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.predictImage(
            parsed.projectId,
            decodeImage(parsed.imageData, parsed.contentType),
            queryOf(parsed)
          )
        ),
    },
    {
      name: "predict_image_with_no_store",
      description:
        "Predict an image without storing the result using POST /{projectId}/image/nostore.",
      method: "POST",
      path: "/{projectId}/image/nostore",
      operationId: "PredictImageWithNoStore",
      inputSchema: imageInputSchema,
      handler: (input) =>
        run(imageInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.predictImageWithNoStore(
            parsed.projectId,
            decodeImage(parsed.imageData, parsed.contentType),
            queryOf(parsed)
          )
        ),
    },
    {
      name: "predict_image_url",
      description:
        "Predict a hosted image URL and store the result using POST /{projectId}/url.",
      method: "POST",
      path: "/{projectId}/url",
      operationId: "PredictImageUrl",
      inputSchema: urlInputSchema,
      handler: (input) =>
        run(urlInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.predictImageUrl(parsed.projectId, parsed.url, queryOf(parsed))
        ),
    },
    {
      name: "predict_image_url_with_no_store",
      description:
        "Predict a hosted image URL without storing the result using POST /{projectId}/url/nostore.",
      method: "POST",
      path: "/{projectId}/url/nostore",
      operationId: "PredictImageUrlWithNoStore",
      inputSchema: urlInputSchema,
      handler: (input) =>
        run(urlInputSchema, input, async (parsed): Promise<ImagePrediction> =>
          client.predictImageUrlWithNoStore(parsed.projectId, parsed.url, queryOf(parsed))
        ),
    },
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

export type { ClientOptions };
