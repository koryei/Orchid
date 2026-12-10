import { z } from "zod";
import {
  ApiError,
  LanguageClient,
  type ClassificationModelOptions,
  type CommonQuery,
  type Document,
  type EncodingType,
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

/** Semantic MCP server exposing every operation of the Cloud Natural Language API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-language-v1-openapi";
const SERVER_VERSION = "v1";

/** Document input: plain text content or a Cloud Storage URI. */
const documentSchema = z
  .object({
    content: z.string().max(1_000_000).optional().describe("The content of the input in string format"),
    gcsContentUri: z
      .string()
      .max(2048)
      .regex(/^gs:\/\/[^/]+\/.+$/, "must be a gs://bucket/object URI")
      .optional()
      .describe("The Google Cloud Storage URI where the file content is located"),
    language: z.string().max(64).optional().describe("The language of the document (BCP-47 or ISO code)"),
    type: z
      .enum(["TYPE_UNSPECIFIED", "PLAIN_TEXT", "HTML"])
      .optional()
      .describe("Required. If unset or TYPE_UNSPECIFIED the API returns INVALID_ARGUMENT"),
  })
  .strict()
  .describe("Represents the input to API methods");

const encodingTypeSchema = z
  .enum(["NONE", "UTF8", "UTF16", "UTF32"])
  .optional()
  .describe("The encoding type used by the API to calculate offsets");

const classificationModelOptionsSchema = z
  .object({
    v1Model: z.object({}).strict().optional().describe("Options for the V1 model"),
    v2Model: z
      .object({
        contentCategoriesVersion: z
          .enum(["CONTENT_CATEGORIES_VERSION_UNSPECIFIED", "V1", "V2"])
          .optional()
          .describe("The content categories used for classification"),
      })
      .strict()
      .optional()
      .describe("Options for the V2 model"),
  })
  .strict()
  .describe("Model options available for classification requests");

const featuresSchema = z
  .object({
    classificationModelOptions: classificationModelOptionsSchema
      .optional()
      .describe("Optional. The model options to use for classification"),
    classifyText: z.boolean().optional().describe("Classify the full document into categories"),
    extractDocumentSentiment: z.boolean().optional().describe("Extract document-level sentiment"),
    extractEntities: z.boolean().optional().describe("Extract entities"),
    extractEntitySentiment: z
      .boolean()
      .optional()
      .describe("Extract entities and their associated sentiment"),
    extractSyntax: z.boolean().optional().describe("Extract syntax information"),
    moderateText: z
      .boolean()
      .optional()
      .describe("Moderate the document for harmful and sensitive categories"),
  })
  .strict()
  .describe("All available features for sentiment, syntax and semantic analysis");

const commonQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
    access_token: z.string().max(4096).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().max(512).optional().describe("JSONP callback"),
    fields: z.string().max(4096).optional().describe("Selector specifying which fields to include"),
    key: z.string().max(512).optional().describe("API key"),
    oauth_token: z.string().max(4096).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Returns the response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
    upload_protocol: z.string().max(64).optional().describe("Upload protocol"),
    uploadType: z.string().max(64).optional().describe("Legacy upload protocol"),
  })
  .strict()
  .describe("Query parameters shared by every operation");

const signalSchema = z
  .custom<AbortSignal>((value) => typeof value === "object" && value !== null)
  .optional()
  .describe("Abort signal forwarded to the HTTP request");

/** Input schema for the document-analysis tools (document + encodingType). */
const analysisInput = z
  .object({
    document: documentSchema.optional().describe("Required. Input document"),
    encodingType: encodingTypeSchema,
    query: commonQuerySchema.optional(),
    signal: signalSchema,
  })
  .strict();

/** Input schema for classifyText. */
const classifyInput = z
  .object({
    document: documentSchema.optional().describe("Required. Input document"),
    classificationModelOptions: classificationModelOptionsSchema
      .optional()
      .describe("Optional. Model options to use for classification"),
    query: commonQuerySchema.optional(),
    signal: signalSchema,
  })
  .strict();

/** Input schema for moderateText. */
const moderateInput = z
  .object({
    document: documentSchema.optional().describe("Required. Input document"),
    query: commonQuerySchema.optional(),
    signal: signalSchema,
  })
  .strict();

/** Input schema for annotateText. */
const annotateInput = z
  .object({
    document: documentSchema.optional().describe("Required. Input document"),
    encodingType: encodingTypeSchema,
    features: featuresSchema.optional().describe("Required. The enabled features"),
    query: commonQuerySchema.optional(),
    signal: signalSchema,
  })
  .strict();

type DocumentInput = z.output<typeof documentSchema> | undefined;
type QueryInput = z.output<typeof commonQuerySchema> | undefined;
type EncodingInput = z.output<typeof encodingTypeSchema>;
type ModelOptionsInput = z.output<typeof classificationModelOptionsSchema> | undefined;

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

function toQuery(query: QueryInput): CommonQuery | undefined {
  return query;
}

function toDocument(document: DocumentInput): Document | undefined {
  if (document === undefined) {
    return undefined;
  }
  return {
    content: document.content,
    gcsContentUri: document.gcsContentUri,
    language: document.language,
    type: document.type,
  };
}

function toEncoding(encoding: EncodingInput): EncodingType | undefined {
  return encoding;
}

function toModelOptions(options: ModelOptionsInput): ClassificationModelOptions | undefined {
  if (options === undefined) {
    return undefined;
  }
  const v2 = options.v2Model;
  return {
    v1Model: options.v1Model,
    v2Model: v2 === undefined ? undefined : { contentCategoriesVersion: v2.contentCategoriesVersion },
  };
}

/** Specification of one MCP tool, including how it drives the SDK. */
interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: LanguageClient, input: unknown) => Promise<unknown>;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "analyze_entities",
    description:
      "Finds named entities (proper names and common nouns) in the text along with entity types, salience, mentions and other properties.",
    method: "POST",
    path: "/v1/documents:analyzeEntities",
    operationId: "language.documents.analyzeEntities",
    inputSchema: analysisInput,
    invoke: async (client, input) => {
      const parsed = analysisInput.parse(input);
      return client.analyzeEntities(
        { document: toDocument(parsed.document), encodingType: toEncoding(parsed.encodingType) },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
  {
    name: "analyze_entity_sentiment",
    description:
      "Finds entities like analyzeEntities and analyzes the sentiment associated with each entity and its mentions.",
    method: "POST",
    path: "/v1/documents:analyzeEntitySentiment",
    operationId: "language.documents.analyzeEntitySentiment",
    inputSchema: analysisInput,
    invoke: async (client, input) => {
      const parsed = analysisInput.parse(input);
      return client.analyzeEntitySentiment(
        { document: toDocument(parsed.document), encodingType: toEncoding(parsed.encodingType) },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
  {
    name: "analyze_sentiment",
    description:
      "Analyzes the sentiment of the provided text, returning the document sentiment and the sentiment of every sentence.",
    method: "POST",
    path: "/v1/documents:analyzeSentiment",
    operationId: "language.documents.analyzeSentiment",
    inputSchema: analysisInput,
    invoke: async (client, input) => {
      const parsed = analysisInput.parse(input);
      return client.analyzeSentiment(
        { document: toDocument(parsed.document), encodingType: toEncoding(parsed.encodingType) },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
  {
    name: "analyze_syntax",
    description:
      "Analyzes the syntax of the text, providing sentence boundaries and tokenization with part-of-speech tags and dependency trees.",
    method: "POST",
    path: "/v1/documents:analyzeSyntax",
    operationId: "language.documents.analyzeSyntax",
    inputSchema: analysisInput,
    invoke: async (client, input) => {
      const parsed = analysisInput.parse(input);
      return client.analyzeSyntax(
        { document: toDocument(parsed.document), encodingType: toEncoding(parsed.encodingType) },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
  {
    name: "annotate_text",
    description:
      "Convenience method providing every feature that analyzeSentiment, analyzeEntities and analyzeSyntax provide in one call.",
    method: "POST",
    path: "/v1/documents:annotateText",
    operationId: "language.documents.annotateText",
    inputSchema: annotateInput,
    invoke: async (client, input) => {
      const parsed = annotateInput.parse(input);
      return client.annotateText(
        {
          document: toDocument(parsed.document),
          encodingType: toEncoding(parsed.encodingType),
          features: parsed.features,
        },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
  {
    name: "classify_text",
    description:
      "Classifies a document into categories, optionally choosing the V1 or V2 classification model.",
    method: "POST",
    path: "/v1/documents:classifyText",
    operationId: "language.documents.classifyText",
    inputSchema: classifyInput,
    invoke: async (client, input) => {
      const parsed = classifyInput.parse(input);
      return client.classifyText(
        {
          document: toDocument(parsed.document),
          classificationModelOptions: toModelOptions(parsed.classificationModelOptions),
        },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
  {
    name: "moderate_text",
    description: "Moderates a document for harmful and sensitive categories.",
    method: "POST",
    path: "/v1/documents:moderateText",
    operationId: "language.documents.moderateText",
    inputSchema: moderateInput,
    invoke: async (client, input) => {
      const parsed = moderateInput.parse(input);
      return client.moderateText(
        { document: toDocument(parsed.document) },
        { query: toQuery(parsed.query), signal: parsed.signal }
      );
    },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LanguageClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await spec.invoke(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
