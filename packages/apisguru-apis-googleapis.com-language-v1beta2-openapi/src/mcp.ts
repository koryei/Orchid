/**
 * Semantic MCP server for the Google Cloud Natural Language API (v1beta2).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link LanguageClient}.
 */
import { z } from "zod";
import {
  LanguageClient,
  type AnnotateTextRequest,
  type AnnotateTextRequestFeatures,
  type AnalyzeEntitiesRequest,
  type AnalyzeEntitySentimentRequest,
  type AnalyzeSentimentRequest,
  type AnalyzeSyntaxRequest,
  type ClassifyTextRequest,
  type ClientConfig,
  type Document,
  type ModerateTextRequest,
  type SystemParams,
} from "./client.js";

const encodingType = z
  .enum(["NONE", "UTF8", "UTF16", "UTF32"])
  .optional()
  .describe("Encoding used by the API to calculate text offsets.");

const documentSchema = z
  .object({
    type: z
      .enum(["TYPE_UNSPECIFIED", "PLAIN_TEXT", "HTML"])
      .optional()
      .describe("Required in practice: type of the input document."),
    content: z.string().optional().describe("The content of the input in string format."),
    gcsContentUri: z
      .string()
      .optional()
      .describe("Google Cloud Storage URI of the form gs://bucket_name/object_name."),
    language: z.string().optional().describe("ISO or BCP-47 language code; auto-detected when omitted."),
    referenceWebUri: z.string().optional().describe("Web URI the document comes from, used as an analysis hint."),
    boilerplateHandling: z
      .enum(["BOILERPLATE_HANDLING_UNSPECIFIED", "SKIP_BOILERPLATE", "KEEP_BOILERPLATE"])
      .optional()
      .describe("How detected boilerplate should be handled."),
  })
  .strict()
  .describe("Input document. Exactly one of content or gcsContentUri should be set.");

const classificationModelOptionsSchema = z
  .object({
    v1Model: z.object({}).strict().optional().describe("Use the legacy V1 model and V1 categories."),
    v2Model: z
      .object({
        contentCategoriesVersion: z
          .enum(["CONTENT_CATEGORIES_VERSION_UNSPECIFIED", "V1", "V2"])
          .optional()
          .describe("Content categories version used by the V2 model."),
      })
      .strict()
      .optional()
      .describe("Use the V2 model with the appropriate categories version."),
  })
  .strict()
  .describe("Model options available for classification requests.");

const featuresSchema = z
  .object({
    extractSyntax: z.boolean().optional().describe("Extract syntax information."),
    extractEntities: z.boolean().optional().describe("Extract entities."),
    extractDocumentSentiment: z.boolean().optional().describe("Extract document-level sentiment."),
    extractEntitySentiment: z.boolean().optional().describe("Extract entities and their associated sentiment."),
    classifyText: z.boolean().optional().describe("Classify the full document into categories."),
    moderateText: z.boolean().optional().describe("Moderate the document for harmful and sensitive categories."),
    classificationModelOptions: classificationModelOptionsSchema.optional(),
  })
  .strict()
  .describe("The enabled analysis features.");

const systemShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol (raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (media, multipart)."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LanguageClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

function systemOptions(input: SystemParams): { query: SystemParams } | undefined {
  const query: { [key: string]: string | boolean } = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null) query[key] = value as string | boolean;
  }
  return Object.keys(query).length > 0 ? { query: query as SystemParams } : undefined;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "language_analyzeEntities",
    description:
      "Finds named entities (proper names and common nouns) in the text along with entity types, salience and mentions.",
    method: "POST",
    path: "/v1beta2/documents:analyzeEntities",
    operationId: "language.documents.analyzeEntities",
    inputSchema: z
      .object({
        document: documentSchema,
        encodingType,
        ...systemShape,
      })
      .strict(),
    handler: (input: AnalyzeEntitiesRequest & SystemParams, { client }) =>
      client.analyzeEntities(
        { document: input.document, encodingType: input.encodingType },
        systemOptions(input)
      ),
  }),
  defineTool({
    name: "language_analyzeEntitySentiment",
    description: "Finds entities in the text and analyzes the sentiment associated with each entity and mention.",
    method: "POST",
    path: "/v1beta2/documents:analyzeEntitySentiment",
    operationId: "language.documents.analyzeEntitySentiment",
    inputSchema: z
      .object({
        document: documentSchema,
        encodingType,
        ...systemShape,
      })
      .strict(),
    handler: (input: AnalyzeEntitySentimentRequest & SystemParams, { client }) =>
      client.analyzeEntitySentiment(
        { document: input.document, encodingType: input.encodingType },
        systemOptions(input)
      ),
  }),
  defineTool({
    name: "language_analyzeSentiment",
    description: "Analyzes the sentiment of the provided text, returning the overall and per-sentence sentiment.",
    method: "POST",
    path: "/v1beta2/documents:analyzeSentiment",
    operationId: "language.documents.analyzeSentiment",
    inputSchema: z
      .object({
        document: documentSchema,
        encodingType,
        ...systemShape,
      })
      .strict(),
    handler: (input: AnalyzeSentimentRequest & SystemParams, { client }) =>
      client.analyzeSentiment(
        { document: input.document, encodingType: input.encodingType },
        systemOptions(input)
      ),
  }),
  defineTool({
    name: "language_analyzeSyntax",
    description:
      "Analyzes the syntax of the text, returning sentence boundaries, tokenization, part-of-speech tags and dependency trees.",
    method: "POST",
    path: "/v1beta2/documents:analyzeSyntax",
    operationId: "language.documents.analyzeSyntax",
    inputSchema: z
      .object({
        document: documentSchema,
        encodingType,
        ...systemShape,
      })
      .strict(),
    handler: (input: AnalyzeSyntaxRequest & SystemParams, { client }) =>
      client.analyzeSyntax(
        { document: input.document, encodingType: input.encodingType },
        systemOptions(input)
      ),
  }),
  defineTool({
    name: "language_annotateText",
    description: "Convenience method providing syntax, sentiment, entity and classification features in one call.",
    method: "POST",
    path: "/v1beta2/documents:annotateText",
    operationId: "language.documents.annotateText",
    inputSchema: z
      .object({
        document: documentSchema,
        features: featuresSchema,
        encodingType,
        ...systemShape,
      })
      .strict(),
    handler: (input: AnnotateTextRequest & SystemParams, { client }) =>
      client.annotateText(
        {
          document: input.document,
          features: input.features as AnnotateTextRequestFeatures,
          encodingType: input.encodingType,
        },
        systemOptions(input)
      ),
  }),
  defineTool({
    name: "language_classifyText",
    description: "Classifies a document into categories from the content taxonomy.",
    method: "POST",
    path: "/v1beta2/documents:classifyText",
    operationId: "language.documents.classifyText",
    inputSchema: z
      .object({
        document: documentSchema,
        classificationModelOptions: classificationModelOptionsSchema.optional(),
        ...systemShape,
      })
      .strict(),
    handler: (input: ClassifyTextRequest & SystemParams, { client }) =>
      client.classifyText(
        { document: input.document, classificationModelOptions: input.classificationModelOptions },
        systemOptions(input)
      ),
  }),
  defineTool({
    name: "language_moderateText",
    description: "Moderates a document for harmful and sensitive categories.",
    method: "POST",
    path: "/v1beta2/documents:moderateText",
    operationId: "language.documents.moderateText",
    inputSchema: z
      .object({
        document: documentSchema,
        ...systemShape,
      })
      .strict(),
    handler: (input: ModerateTextRequest & SystemParams, { client }) =>
      client.moderateText({ document: input.document as Document }, systemOptions(input)),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new LanguageClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
