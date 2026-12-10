import { z } from "zod";
import {
  ApiError,
  TextAnalyticsClient,
  type AnalyzeParams,
  type ClientOptions,
  type DocumentInput,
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

/** Semantic MCP server exposing every operation of the Text Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Parsed payload shared by every analyze tool. */
export interface AnalyzeInput {
  readonly documents: readonly DocumentInput[];
  readonly modelVersion?: string;
  readonly showStats?: boolean;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-textanalytics-v3.0-preview.1-swagger";
const SERVER_VERSION = "0.0.1";

const multiLanguageDocumentSchema = z
  .object({
    id: z.string().min(1).describe("A unique, non-empty document identifier."),
    text: z.string().describe("The input text to process."),
    language: z
      .string()
      .min(2)
      .optional()
      .describe("Two letter ISO 639-1 language code, for example en or es. Defaults to en."),
  })
  .strict();

const languageDocumentSchema = z
  .object({
    id: z.string().min(1).describe("A unique, non-empty document identifier."),
    text: z.string().describe("The input text to process."),
    countryHint: z
      .string()
      .min(2)
      .optional()
      .describe("Country hint that improves language detection accuracy."),
  })
  .strict();

const modelVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Model version used for scoring. Defaults to the latest non-preview model.");

const showStatsField = z
  .boolean()
  .optional()
  .describe("When true the response contains input and document level statistics.");

function analyzeSchema<Document extends z.ZodTypeAny>(document: Document) {
  return z
    .object({
      documents: z
        .array(document)
        .min(1)
        .describe("The set of documents to process as part of this batch."),
      modelVersion: modelVersionField,
      showStats: showStatsField,
    })
    .strict();
}

const entityLinkingSchema = analyzeSchema(multiLanguageDocumentSchema);
const entitiesGeneralSchema = analyzeSchema(multiLanguageDocumentSchema);
const entitiesPiiSchema = analyzeSchema(multiLanguageDocumentSchema);
const keyPhrasesSchema = analyzeSchema(multiLanguageDocumentSchema);
const languagesSchema = analyzeSchema(languageDocumentSchema);
const sentimentSchema = analyzeSchema(multiLanguageDocumentSchema);

function toParams(parsed: AnalyzeInput): AnalyzeParams {
  return {
    documents: parsed.documents,
    modelVersion: parsed.modelVersion,
    showStats: parsed.showStats,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map(
      (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${issues.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface AnalyzeToolConfig {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<AnalyzeInput>;
  readonly execute: (client: TextAnalyticsClient, params: AnalyzeParams) => Promise<unknown>;
}

function analyzeTool(client: TextAnalyticsClient, config: AnalyzeToolConfig): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: "POST",
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input) => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await config.execute(client, toParams(parsed.data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TextAnalyticsClient): readonly McpTool[] {
  return [
    analyzeTool(client, {
      name: "entities_linking",
      description:
        "Return recognized entities linked to a well-known knowledge base for each document (POST /entities/linking).",
      path: "/entities/linking",
      operationId: "EntitiesLinking",
      inputSchema: entityLinkingSchema,
      execute: (sdk, params) => sdk.entityLinking(params),
    }),
    analyzeTool(client, {
      name: "entities_recognition_general",
      description:
        "Return general named entities such as people, places and organizations for each document (POST /entities/recognition/general).",
      path: "/entities/recognition/general",
      operationId: "EntitiesRecognitionGeneral",
      inputSchema: entitiesGeneralSchema,
      execute: (sdk, params) => sdk.entitiesRecognitionGeneral(params),
    }),
    analyzeTool(client, {
      name: "entities_recognition_pii",
      description:
        "Return entities containing personal information such as SSN or bank account numbers (POST /entities/recognition/pii).",
      path: "/entities/recognition/pii",
      operationId: "EntitiesRecognitionPii",
      inputSchema: entitiesPiiSchema,
      execute: (sdk, params) => sdk.entitiesRecognitionPii(params),
    }),
    analyzeTool(client, {
      name: "key_phrases",
      description:
        "Extract the main concepts and key phrases from each document (POST /keyPhrases).",
      path: "/keyPhrases",
      operationId: "KeyPhrases",
      inputSchema: keyPhrasesSchema,
      execute: (sdk, params) => sdk.keyPhrases(params),
    }),
    analyzeTool(client, {
      name: "detect_language",
      description:
        "Detect the language of each document with a confidence score between 0 and 1 (POST /languages).",
      path: "/languages",
      operationId: "Languages",
      inputSchema: languagesSchema,
      execute: (sdk, params) => sdk.languages(params),
    }),
    analyzeTool(client, {
      name: "sentiment",
      description:
        "Predict document and sentence level sentiment with scores per sentiment class (POST /sentiment).",
      path: "/sentiment",
      operationId: "Sentiment",
      inputSchema: sentimentSchema,
      execute: (sdk, params) => sdk.sentiment(params),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TextAnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TextAnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TextAnalyticsClient());

export type { ClientOptions };
