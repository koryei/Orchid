import { z } from "zod";
import {
  ApiError,
  OpenAIClient,
  type ClientOptions,
  type FormFields,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the OpenAI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openai.com-1.2.0-openapi";
const SERVER_VERSION = "1.2.0";

const emptySchema = z.object({}).strict();

const jsonBody = z
  .record(z.unknown())
  .describe("JSON request body as defined by the OpenAPI request schema");

const formFields = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .describe("Multipart form fields (file uploads accept a Blob)");

const idSchema = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly run: (input: z.infer<Schema>, client: OpenAIClient) => Promise<unknown>;
}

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

function bind<Schema extends z.ZodTypeAny>(
  def: ToolDef<Schema>,
  client: OpenAIClient
): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await def.run(parsed.data, client));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const fileId = z.object({ file_id: idSchema("file_id", "file-XjGxS3KTG0uNmNOK362iJua3") }).strict();
const modelId = z.object({ model: idSchema("model", "text-davinci-001") }).strict();
const engineId = z.object({ engine_id: idSchema("engine_id", "davinci") }).strict();
const fineTuneId = z
  .object({ fine_tune_id: idSchema("fine_tune_id", "ft-AF1WoRqd3aJAHsqc9NY7iL8F") })
  .strict();
const fineTuneEvents = z
  .object({
    fine_tune_id: idSchema("fine_tune_id", "ft-AF1WoRqd3aJAHsqc9NY7iL8F"),
    stream: z.boolean().optional().describe("Stream server-sent events for the job"),
  })
  .strict();
const searchInput = z
  .object({
    engine_id: idSchema("engine_id", "davinci"),
    body: jsonBody,
  })
  .strict();
const bodyOnly = z.object({ body: jsonBody }).strict();
const formOnly = z.object({ form: formFields }).strict();

const TOOL_DEFS: readonly ToolDef<z.ZodTypeAny>[] = [
  {
    name: "create_answer",
    description:
      "Answers a question from supplied documents or an uploaded file, using examples to steer tone and format.",
    method: "POST",
    path: "/answers",
    operationId: "createAnswer",
    schema: bodyOnly,
    run: (input, client) => client.createAnswer(input.body as JsonObject),
  },
  {
    name: "create_transcription",
    description: "Transcribes an audio file into the input language with the whisper model.",
    method: "POST",
    path: "/audio/transcriptions",
    operationId: "createTranscription",
    schema: formOnly,
    run: (input, client) => client.createTranscription(input.form as FormFields),
  },
  {
    name: "create_translation",
    description: "Translates an audio file into English.",
    method: "POST",
    path: "/audio/translations",
    operationId: "createTranslation",
    schema: formOnly,
    run: (input, client) => client.createTranslation(input.form as FormFields),
  },
  {
    name: "create_chat_completion",
    description:
      "Creates a model response for a chat conversation described by a list of role/content messages.",
    method: "POST",
    path: "/chat/completions",
    operationId: "createChatCompletion",
    schema: bodyOnly,
    run: (input, client) => client.createChatCompletion(input.body as JsonObject),
  },
  {
    name: "create_classification",
    description:
      "Classifies a query against labelled examples or an uploaded file and returns the most likely label.",
    method: "POST",
    path: "/classifications",
    operationId: "createClassification",
    schema: bodyOnly,
    run: (input, client) => client.createClassification(input.body as JsonObject),
  },
  {
    name: "create_completion",
    description: "Creates a text completion for the provided prompt and sampling parameters.",
    method: "POST",
    path: "/completions",
    operationId: "createCompletion",
    schema: bodyOnly,
    run: (input, client) => client.createCompletion(input.body as JsonObject),
  },
  {
    name: "create_edit",
    description: "Edits an input string following an instruction, e.g. to fix spelling mistakes.",
    method: "POST",
    path: "/edits",
    operationId: "createEdit",
    schema: bodyOnly,
    run: (input, client) => client.createEdit(input.body as JsonObject),
  },
  {
    name: "create_embedding",
    description: "Creates an embedding vector representing the input text.",
    method: "POST",
    path: "/embeddings",
    operationId: "createEmbedding",
    schema: bodyOnly,
    run: (input, client) => client.createEmbedding(input.body as JsonObject),
  },
  {
    name: "list_engines",
    description: "Lists the currently available (non-finetuned) engines.",
    method: "GET",
    path: "/engines",
    operationId: "listEngines",
    schema: emptySchema,
    run: (_input, client) => client.listEngines(),
  },
  {
    name: "retrieve_engine",
    description: "Retrieves a single engine instance by id.",
    method: "GET",
    path: "/engines/{engine_id}",
    operationId: "retrieveEngine",
    schema: engineId,
    run: (input, client) => client.retrieveEngine(input.engine_id),
  },
  {
    name: "create_search",
    description: "Computes semantic similarity scores between a query and up to 200 documents.",
    method: "POST",
    path: "/engines/{engine_id}/search",
    operationId: "createSearch",
    schema: searchInput,
    run: (input, client) => client.createSearch(input.engine_id, input.body as JsonObject),
  },
  {
    name: "list_files",
    description: "Returns the files that belong to the user's organization.",
    method: "GET",
    path: "/files",
    operationId: "listFiles",
    schema: emptySchema,
    run: (_input, client) => client.listFiles(),
  },
  {
    name: "create_file",
    description: "Uploads a JSON Lines document used by search, answers or fine-tuning.",
    method: "POST",
    path: "/files",
    operationId: "createFile",
    schema: formOnly,
    run: (input, client) => client.createFile(input.form as FormFields),
  },
  {
    name: "delete_file",
    description: "Deletes a file by id.",
    method: "DELETE",
    path: "/files/{file_id}",
    operationId: "deleteFile",
    schema: fileId,
    run: (input, client) => client.deleteFile(input.file_id),
  },
  {
    name: "retrieve_file",
    description: "Returns information about a specific file.",
    method: "GET",
    path: "/files/{file_id}",
    operationId: "retrieveFile",
    schema: fileId,
    run: (input, client) => client.retrieveFile(input.file_id),
  },
  {
    name: "download_file",
    description: "Returns the raw contents of the specified file.",
    method: "GET",
    path: "/files/{file_id}/content",
    operationId: "downloadFile",
    schema: fileId,
    run: (input, client) => client.downloadFile(input.file_id),
  },
  {
    name: "list_fine_tunes",
    description: "Lists the organization's fine-tuning jobs.",
    method: "GET",
    path: "/fine-tunes",
    operationId: "listFineTunes",
    schema: emptySchema,
    run: (_input, client) => client.listFineTunes(),
  },
  {
    name: "create_fine_tune",
    description: "Creates a job that fine-tunes a model from a training dataset file.",
    method: "POST",
    path: "/fine-tunes",
    operationId: "createFineTune",
    schema: bodyOnly,
    run: (input, client) => client.createFineTune(input.body as JsonObject),
  },
  {
    name: "retrieve_fine_tune",
    description: "Gets info about a fine-tune job.",
    method: "GET",
    path: "/fine-tunes/{fine_tune_id}",
    operationId: "retrieveFineTune",
    schema: fineTuneId,
    run: (input, client) => client.retrieveFineTune(input.fine_tune_id),
  },
  {
    name: "cancel_fine_tune",
    description: "Immediately cancels a fine-tune job.",
    method: "POST",
    path: "/fine-tunes/{fine_tune_id}/cancel",
    operationId: "cancelFineTune",
    schema: fineTuneId,
    run: (input, client) => client.cancelFineTune(input.fine_tune_id),
  },
  {
    name: "list_fine_tune_events",
    description: "Returns fine-grained status updates for a fine-tune job, optionally streamed.",
    method: "GET",
    path: "/fine-tunes/{fine_tune_id}/events",
    operationId: "listFineTuneEvents",
    schema: fineTuneEvents,
    run: (input, client) => client.listFineTuneEvents(input.fine_tune_id, input.stream),
  },
  {
    name: "create_image_edit",
    description: "Creates an edited or extended image from an original image, mask and prompt.",
    method: "POST",
    path: "/images/edits",
    operationId: "createImageEdit",
    schema: formOnly,
    run: (input, client) => client.createImageEdit(input.form as FormFields),
  },
  {
    name: "create_image",
    description: "Creates one or more images from a text prompt.",
    method: "POST",
    path: "/images/generations",
    operationId: "createImage",
    schema: bodyOnly,
    run: (input, client) => client.createImage(input.body as JsonObject),
  },
  {
    name: "create_image_variation",
    description: "Creates a variation of a given image.",
    method: "POST",
    path: "/images/variations",
    operationId: "createImageVariation",
    schema: formOnly,
    run: (input, client) => client.createImageVariation(input.form as FormFields),
  },
  {
    name: "list_models",
    description: "Lists the currently available models with their owner and availability.",
    method: "GET",
    path: "/models",
    operationId: "listModels",
    schema: emptySchema,
    run: (_input, client) => client.listModels(),
  },
  {
    name: "delete_model",
    description: "Deletes a fine-tuned model. Requires the Owner role in the organization.",
    method: "DELETE",
    path: "/models/{model}",
    operationId: "deleteModel",
    schema: modelId,
    run: (input, client) => client.deleteModel(input.model),
  },
  {
    name: "retrieve_model",
    description: "Retrieves a model instance with its owner and permissioning information.",
    method: "GET",
    path: "/models/{model}",
    operationId: "retrieveModel",
    schema: modelId,
    run: (input, client) => client.retrieveModel(input.model),
  },
  {
    name: "create_moderation",
    description: "Classifies whether text violates OpenAI's content policy.",
    method: "POST",
    path: "/moderations",
    operationId: "createModeration",
    schema: bodyOnly,
    run: (input, client) => client.createModeration(input.body as JsonObject),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpenAIClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => bind(def, client) as McpTool);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenAIClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenAIClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenAIClient());

export type { ClientOptions };
