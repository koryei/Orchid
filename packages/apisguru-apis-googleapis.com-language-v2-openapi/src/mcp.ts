import { z } from "zod";
import {
  ApiError,
  LanguageClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type JsonObject,
  type QueryValue,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Natural Language API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-language-v2-openapi";
const SERVER_VERSION = "v2";

/** Query parameters shared by every operation of this API. */
const commonQuery = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().max(4096).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().max(512).optional().describe("JSONP callback name."),
    fields: z.string().max(4096).optional().describe("Partial response field selector."),
    key: z.string().max(4096).optional().describe("API key."),
    oauth_token: z.string().max(4096).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return an indented response."),
    quotaUser: z.string().max(40).optional().describe("Quota bucket identifier."),
    upload_protocol: z.string().max(64).optional().describe("Upload protocol."),
    uploadType: z.string().max(64).optional().describe("Legacy upload protocol."),
  })
  .strict()
  .optional()
  .describe("Common Google API query parameters");

/** Represents the input to API methods. */
const documentSchema = z
  .object({
    content: z
      .string()
      .max(1_048_576)
      .optional()
      .describe("The content of the input in string format."),
    gcsContentUri: z
      .string()
      .max(2048)
      .regex(/^gs:\/\/[^/]+\/.+$/, "must be a gs://bucket/object URI")
      .optional()
      .describe("The Google Cloud Storage URI where the file content is located."),
    languageCode: z
      .string()
      .max(64)
      .optional()
      .describe("Optional language of the document (ISO or BCP-47 code)."),
    type: z
      .enum(["TYPE_UNSPECIFIED", "PLAIN_TEXT", "HTML"])
      .optional()
      .describe("Required. Document type; PLAIN_TEXT or HTML."),
  })
  .strict()
  .describe("Input document");

const encodingTypeSchema = z
  .enum(["NONE", "UTF8", "UTF16", "UTF32"])
  .optional()
  .describe("Encoding used by the API to calculate offsets.");

const featuresSchema = z
  .object({
    classifyText: z.boolean().optional().describe("Classify the full document into categories."),
    extractDocumentSentiment: z.boolean().optional().describe("Extract document-level sentiment."),
    extractEntities: z.boolean().optional().describe("Extract entities."),
    moderateText: z.boolean().optional().describe("Moderate the document for harmful categories."),
  })
  .strict()
  .describe("Required. The enabled annotation features.");

const analyzeEntitiesSchema = z
  .object({
    document: documentSchema.optional(),
    encodingType: encodingTypeSchema,
    query: commonQuery,
  })
  .strict();

const analyzeSentimentSchema = analyzeEntitiesSchema;

const annotateTextSchema = z
  .object({
    document: documentSchema.optional(),
    encodingType: encodingTypeSchema,
    features: featuresSchema.optional(),
    query: commonQuery,
  })
  .strict();

const classifyTextSchema = z
  .object({
    document: documentSchema.optional(),
    query: commonQuery,
  })
  .strict();

const moderateTextSchema = classifyTextSchema;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function queryOf(data: Record<string, unknown>): Record<string, QueryValue> | undefined {
  const value = data["query"];
  if (value === undefined) {
    return undefined;
  }
  return value as Record<string, QueryValue>;
}

function bodyOf(data: Record<string, unknown>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key !== "query" && value !== undefined) {
      body[key] = value;
    }
  }
  return body;
}

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "analyze_entities",
    description:
      "Finds named entities (proper names and common nouns) in the text along with entity types, probability, mentions and other properties (language.documents.analyzeEntities).",
    operationId: "language.documents.analyzeEntities",
    inputSchema: analyzeEntitiesSchema,
  },
  {
    name: "analyze_sentiment",
    description:
      "Analyzes the sentiment of the provided text, returning the overall document sentiment and per-sentence sentiment (language.documents.analyzeSentiment).",
    operationId: "language.documents.analyzeSentiment",
    inputSchema: analyzeSentimentSchema,
  },
  {
    name: "annotate_text",
    description:
      "A convenience method that runs every requested feature (sentiment, entities, classification, moderation) in one call (language.documents.annotateText).",
    operationId: "language.documents.annotateText",
    inputSchema: annotateTextSchema,
  },
  {
    name: "classify_text",
    description:
      "Classifies a document into content categories (language.documents.classifyText).",
    operationId: "language.documents.classifyText",
    inputSchema: classifyTextSchema,
  },
  {
    name: "moderate_text",
    description:
      "Moderates a document for harmful and sensitive categories (language.documents.moderateText).",
    operationId: "language.documents.moderateText",
    inputSchema: moderateTextSchema,
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LanguageClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => {
    const endpoint = client.endpoint(definition.operationId);
    return {
      name: definition.name,
      description: definition.description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: definition.inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = definition.inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as Record<string, unknown>;
        try {
          const result = await client.call<JsonObject>(definition.operationId, {
            query: queryOf(data),
            body: bodyOf(data),
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LanguageClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LanguageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LanguageClient());

/** Manifest mirrored by the MCP tool catalogue. */
export const MCP_ENDPOINTS = SDK_ENDPOINTS;

export type { ClientOptions };
