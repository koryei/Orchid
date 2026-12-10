import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzeInput,
  type AnalyzeOperationResult,
  type ClientOptions,
  type Model,
  type Models,
  type QueuedOperation,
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

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-formrecognizer-2.0-preview-swagger";
const SERVER_VERSION = "2.0-preview";

const modelIdSchema = z.string().min(1).describe("Model identifier (UUID).");
const resultIdSchema = z.string().min(1).describe("Analyze operation result identifier (UUID).");

const listModelsSchema = z
  .object({
    op: z
      .enum(["full", "summary"])
      .optional()
      .describe("Return a summary or the full list of models."),
  })
  .strict();

const trainRequestSchema = z
  .object({
    source: z
      .string()
      .min(0)
      .max(2048)
      .describe("Azure storage blob container URI or absolute local input path."),
    sourceFilter: z
      .object({
        prefix: z.string().max(1024).optional().describe("Case-sensitive prefix filter."),
        includeSubFolders: z.boolean().optional().describe("Include sub folders of the prefix."),
      })
      .strict()
      .optional()
      .describe("Filter applied to the training documents."),
    useLabelFile: z.boolean().optional().describe("Use a label file for training."),
  })
  .strict();

const deleteModelSchema = z.object({ modelId: modelIdSchema }).strict();

const getModelSchema = z
  .object({
    modelId: modelIdSchema,
    includeKeys: z.boolean().optional().describe("Include extracted keys in the model information."),
  })
  .strict();

const analyzeDocumentSchema = z
  .object({
    contentType: z
      .enum(["application/json", "application/pdf", "image/jpeg", "image/png", "image/tiff"])
      .describe("Content type of the analyzed document."),
    source: z
      .string()
      .min(1)
      .optional()
      .describe("Uri or local path of the document (application/json only)."),
    dataBase64: z
      .string()
      .min(1)
      .optional()
      .describe("Base64 encoded document bytes for binary content types."),
    includeTextDetails: z
      .boolean()
      .optional()
      .describe("Include text lines and element references in the result."),
  })
  .strict();

const analyzeFormSchema = analyzeDocumentSchema
  .extend({ modelId: modelIdSchema })
  .strict();

const analyzeResultSchema = z.object({ resultId: resultIdSchema }).strict();

const analyzeFormResultSchema = z
  .object({ modelId: modelIdSchema, resultId: resultIdSchema })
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

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface AnalyzeDocumentInput {
  contentType: "application/json" | "application/pdf" | "image/jpeg" | "image/png" | "image/tiff";
  source?: string;
  dataBase64?: string;
}

function toAnalyzeInput(input: AnalyzeDocumentInput): AnalyzeInput {
  if (input.contentType === "application/json") {
    if (input.source === undefined) {
      throw new Error("source is required for application/json content");
    }
    return { contentType: "application/json", source: input.source };
  }
  if (input.dataBase64 === undefined) {
    throw new Error("dataBase64 is required for binary content types");
  }
  return { contentType: input.contentType, data: decodeBase64(input.dataBase64) };
}

function summarizeQueued(result: QueuedOperation): QueuedOperation {
  return result;
}

function summarizeAnalyze(result: AnalyzeOperationResult): {
  status: string;
  createdDateTime: string;
  lastUpdatedDateTime: string;
  version: string | null;
  pages: number;
} {
  return {
    status: result.status,
    createdDateTime: result.createdDateTime,
    lastUpdatedDateTime: result.lastUpdatedDateTime,
    version: result.analyzeResult?.version ?? null,
    pages: result.analyzeResult?.readResults.length ?? 0,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_custom_models",
      description:
        "Get information about all custom models trained for the subscription from GET /custom/models.",
      method: "GET",
      path: "/custom/models",
      operationId: "GetCustomModels",
      inputSchema: listModelsSchema,
      handler: (input) =>
        run(listModelsSchema, input, async (parsed): Promise<Models> =>
          client.listCustomModels({ op: parsed.op })
        ),
    },
    {
      name: "train_custom_model",
      description:
        "Create and train a custom model from a document source folder from POST /custom/models.",
      method: "POST",
      path: "/custom/models",
      operationId: "TrainCustomModelAsync",
      inputSchema: trainRequestSchema,
      handler: (input) =>
        run(trainRequestSchema, input, async (parsed): Promise<QueuedOperation> =>
          summarizeQueued(await client.trainCustomModelAsync(parsed))
        ),
    },
    {
      name: "delete_custom_model",
      description:
        "Mark a custom model for deletion, removing its artifacts permanently from DELETE /custom/models/{modelId}.",
      method: "DELETE",
      path: "/custom/models/{modelId}",
      operationId: "DeleteCustomModel",
      inputSchema: deleteModelSchema,
      handler: (input) =>
        run(deleteModelSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteCustomModel(parsed.modelId);
          return { deleted: true };
        }),
    },
    {
      name: "get_custom_model",
      description:
        "Get detailed information about a custom model from GET /custom/models/{modelId}.",
      method: "GET",
      path: "/custom/models/{modelId}",
      operationId: "GetCustomModel",
      inputSchema: getModelSchema,
      handler: (input) =>
        run(getModelSchema, input, async (parsed): Promise<Model> =>
          client.getCustomModel(parsed.modelId, { includeKeys: parsed.includeKeys })
        ),
    },
    {
      name: "analyze_with_custom_model",
      description:
        "Extract key-value pairs, tables and semantic values with a custom model from POST /custom/models/{modelId}/analyze.",
      method: "POST",
      path: "/custom/models/{modelId}/analyze",
      operationId: "AnalyzeWithCustomModel",
      inputSchema: analyzeFormSchema,
      handler: (input) =>
        run(analyzeFormSchema, input, async (parsed): Promise<QueuedOperation> =>
          summarizeQueued(
            await client.analyzeWithCustomModel(
              parsed.modelId,
              toAnalyzeInput(parsed),
              { includeTextDetails: parsed.includeTextDetails }
            )
          )
        ),
    },
    {
      name: "get_analyze_form_result",
      description:
        "Obtain status and result of an analyze form operation from GET /custom/models/{modelId}/analyzeResults/{resultId}.",
      method: "GET",
      path: "/custom/models/{modelId}/analyzeResults/{resultId}",
      operationId: "GetAnalyzeFormResult",
      inputSchema: analyzeFormResultSchema,
      handler: (input) =>
        run(analyzeFormResultSchema, input, async (parsed) =>
          summarizeAnalyze(await client.getAnalyzeFormResult(parsed.modelId, parsed.resultId))
        ),
    },
    {
      name: "analyze_layout",
      description:
        "Extract text and layout information from a document from POST /layout/analyze.",
      method: "POST",
      path: "/layout/analyze",
      operationId: "AnalyzeLayoutAsync",
      inputSchema: analyzeDocumentSchema,
      handler: (input) =>
        run(analyzeDocumentSchema, input, async (parsed): Promise<QueuedOperation> =>
          summarizeQueued(await client.analyzeLayoutAsync(toAnalyzeInput(parsed)))
        ),
    },
    {
      name: "get_analyze_layout_result",
      description:
        "Track progress and obtain the result of an analyze layout operation from GET /layout/analyzeResults/{resultId}.",
      method: "GET",
      path: "/layout/analyzeResults/{resultId}",
      operationId: "GetAnalyzeLayoutResult",
      inputSchema: analyzeResultSchema,
      handler: (input) =>
        run(analyzeResultSchema, input, async (parsed) =>
          summarizeAnalyze(await client.getAnalyzeLayoutResult(parsed.resultId))
        ),
    },
    {
      name: "analyze_receipt",
      description:
        "Extract field text and semantic values from a receipt document from POST /prebuilt/receipt/analyze.",
      method: "POST",
      path: "/prebuilt/receipt/analyze",
      operationId: "AnalyzeReceiptAsync",
      inputSchema: analyzeDocumentSchema,
      handler: (input) =>
        run(analyzeDocumentSchema, input, async (parsed): Promise<QueuedOperation> =>
          summarizeQueued(
            await client.analyzeReceiptAsync(toAnalyzeInput(parsed), {
              includeTextDetails: parsed.includeTextDetails,
            })
          )
        ),
    },
    {
      name: "get_analyze_receipt_result",
      description:
        "Track progress and obtain the result of an analyze receipt operation from GET /prebuilt/receipt/analyzeResults/{resultId}.",
      method: "GET",
      path: "/prebuilt/receipt/analyzeResults/{resultId}",
      operationId: "GetAnalyzeReceiptResult",
      inputSchema: analyzeResultSchema,
      handler: (input) =>
        run(analyzeResultSchema, input, async (parsed) =>
          summarizeAnalyze(await client.getAnalyzeReceiptResult(parsed.resultId))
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
