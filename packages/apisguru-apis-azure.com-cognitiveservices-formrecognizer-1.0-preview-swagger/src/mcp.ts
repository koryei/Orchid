import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzeResult,
  type ClientOptions,
  type KeysResult,
  type ModelResult,
  type ModelsResult,
  type TrainResult,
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

/** Semantic MCP server exposing every operation of the Form Recognizer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-formrecognizer-1.0-preview-swagger";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const idSchema = z
  .object({
    id: z.string().min(1).describe("Model identifier (uuid)"),
  })
  .strict();

const analyzeSchema = z
  .object({
    id: z.string().min(1).describe("Model identifier to analyze the document with"),
    formStream: z
      .instanceof(Blob)
      .describe("A pdf document or image (jpg, png) file to analyze"),
    fileName: z.string().min(1).optional().describe("File name reported in the multipart part"),
    keys: z
      .array(z.string().min(1))
      .optional()
      .describe("An optional list of known keys to extract the values for"),
  })
  .strict();

const trainSourceFilterSchema = z
  .object({
    includeSubFolders: z
      .boolean()
      .optional()
      .describe("Include sub folders within the prefix folders when searching for content"),
    prefix: z
      .string()
      .max(128)
      .optional()
      .describe("Case-sensitive prefix string filtering content under the source location"),
  })
  .strict();

const trainSchema = z
  .object({
    source: z
      .string()
      .min(1)
      .max(2048)
      .describe("Externally accessible Azure Storage container URI or absolute local data folder path"),
    sourceFilter: trainSourceFilterSchema.optional().describe("Filters applied when traversing the source"),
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

function defined<Value>(value: Value | undefined): Value | undefined {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_custom_models",
      description: "Get information about all trained custom models from GET /custom/models.",
      method: "GET",
      path: "/custom/models",
      operationId: "GetCustomModels",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ModelsResult> => client.getCustomModels()),
    },
    {
      name: "get_custom_model",
      description: "Get information about a single trained model from GET /custom/models/{id}.",
      method: "GET",
      path: "/custom/models/{id}",
      operationId: "GetCustomModel",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<ModelResult> => client.getCustomModel(parsed.id)),
    },
    {
      name: "delete_custom_model",
      description: "Delete the artifacts of a trained model from DELETE /custom/models/{id}.",
      method: "DELETE",
      path: "/custom/models/{id}",
      operationId: "DeleteCustomModel",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<string> => {
          await client.deleteCustomModel(parsed.id);
          return `Model ${parsed.id} deleted`;
        }),
    },
    {
      name: "get_extracted_keys",
      description:
        "Retrieve the keys extracted during training of a model from GET /custom/models/{id}/keys.",
      method: "GET",
      path: "/custom/models/{id}/keys",
      operationId: "GetExtractedKeys",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<KeysResult> => client.getExtractedKeys(parsed.id)),
    },
    {
      name: "analyze_with_custom_model",
      description:
        "Extract key-value pairs from a document using a custom model from POST /custom/models/{id}/analyze.",
      method: "POST",
      path: "/custom/models/{id}/analyze",
      operationId: "AnalyzeWithCustomModel",
      inputSchema: analyzeSchema,
      handler: (input) =>
        run(analyzeSchema, input, async (parsed): Promise<AnalyzeResult> =>
          client.analyzeWithCustomModel(parsed.id, {
            formStream: parsed.formStream,
            fileName: defined(parsed.fileName),
            keys: defined(parsed.keys),
          })
        ),
    },
    {
      name: "train_custom_model",
      description: "Create and train a custom model from POST /custom/train.",
      method: "POST",
      path: "/custom/train",
      operationId: "TrainCustomModel",
      inputSchema: trainSchema,
      handler: (input) =>
        run(trainSchema, input, async (parsed): Promise<TrainResult> =>
          client.trainCustomModel({
            source: parsed.source,
            sourceFilter: defined(parsed.sourceFilter),
          })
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
