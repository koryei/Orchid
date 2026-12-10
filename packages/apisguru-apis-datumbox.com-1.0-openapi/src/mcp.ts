import { z } from "zod";
import { ApiError, OrchidClient, type DatumboxResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Datumbox API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-datumbox.com-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const apiKeyField = z.string().min(1).optional().describe("Per-call API key overriding the client key");

const textSchema = z
  .object({
    text: z.string().min(1).optional().describe("The text to analyze; it must not contain HTML tags"),
    apiKey: apiKeyField,
  })
  .strict();

const htmlTextSchema = z
  .object({
    text: z.string().min(1).optional().describe("The HTML source of the webpage"),
    apiKey: apiKeyField,
  })
  .strict();

const similaritySchema = z
  .object({
    original: z.string().min(1).optional().describe("The first text; it must not contain HTML tags"),
    copy: z.string().min(1).optional().describe("The second text; it must not contain HTML tags"),
    apiKey: apiKeyField,
  })
  .strict();

const keywordSchema = z
  .object({
    text: z.string().min(1).optional().describe("The text to analyze; it must not contain HTML tags"),
    n: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .describe("The number of keyword combinations (n-grams) to extract, between 1 and 5"),
    apiKey: apiKeyField,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const textTool = (
    name: string,
    description: string,
    path: string,
    operationId: string,
    schema: typeof textSchema,
    execute: (text: string | undefined, apiKey: string | undefined) => Promise<DatumboxResponse>
  ): McpTool => ({
    name,
    description: `${description} (POST ${path})`,
    method: "POST",
    path,
    operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed): Promise<DatumboxResponse> => execute(parsed.text, parsed.apiKey)),
  });

  const classification = (
    name: string,
    description: string,
    operationId: string,
    execute: (params: { text?: string; apiKey?: string }) => Promise<DatumboxResponse>
  ): McpTool =>
    textTool(
      name,
      description,
      `/1.0/${operationId}.json`,
      operationId,
      textSchema,
      (text, apiKey) => execute({ text, apiKey })
    );

  return [
    classification(
      "adult_content_detection",
      "Classifies the document as adult or noadult based on its context",
      "AdultContentDetection",
      (params) => client.adultContentDetection(params)
    ),
    classification(
      "commercial_detection",
      "Classifies the document as commercial or nocommercial using keywords and expressions",
      "CommercialDetection",
      (params) => client.commercialDetection(params)
    ),
    {
      name: "document_similarity",
      description: "Estimates the similarity between 2 documents (POST /1.0/DocumentSimilarity.json)",
      method: "POST",
      path: "/1.0/DocumentSimilarity.json",
      operationId: "DocumentSimilarity",
      inputSchema: similaritySchema,
      handler: (input) =>
        run(similaritySchema, input, async (parsed): Promise<DatumboxResponse> =>
          client.documentSimilarity({ original: parsed.original, copy: parsed.copy, apiKey: parsed.apiKey })
        ),
    },
    classification(
      "educational_detection",
      "Classifies the document as educational or noeducational based on its context",
      "EducationalDetection",
      (params) => client.educationalDetection(params)
    ),
    classification(
      "gender_detection",
      "Identifies whether a document is written by or targets a man or a woman",
      "GenderDetection",
      (params) => client.genderDetection(params)
    ),
    {
      name: "keyword_extraction",
      description: "Extracts keywords and word-combinations with occurrences (POST /1.0/KeywordExtraction.json)",
      method: "POST",
      path: "/1.0/KeywordExtraction.json",
      operationId: "KeywordExtraction",
      inputSchema: keywordSchema,
      handler: (input) =>
        run(keywordSchema, input, async (parsed): Promise<DatumboxResponse> =>
          client.keywordExtraction({ text: parsed.text, n: parsed.n, apiKey: parsed.apiKey })
        ),
    },
    classification(
      "language_detection",
      "Identifies the natural language of the document (96 languages supported)",
      "LanguageDetection",
      (params) => client.languageDetection(params)
    ),
    classification(
      "readability_assessment",
      "Classifies the document as basic, intermediate or advanced readability",
      "ReadabilityAssessment",
      (params) => client.readabilityAssessment(params)
    ),
    classification(
      "sentiment_analysis",
      "Classifies the document as positive, negative or neutral sentiment",
      "SentimentAnalysis",
      (params) => client.sentimentAnalysis(params)
    ),
    classification(
      "spam_detection",
      "Labels the document as spam or nospam by taking its context into account",
      "SpamDetection",
      (params) => client.spamDetection(params)
    ),
    classification(
      "subjectivity_analysis",
      "Classifies the document as subjective or objective based on writing style",
      "SubjectivityAnalysis",
      (params) => client.subjectivityAnalysis(params)
    ),
    textTool(
      "text_extraction",
      "Extracts the clear text from a webpage's HTML source",
      "/1.0/TextExtraction.json",
      "TextExtraction",
      htmlTextSchema,
      (text, apiKey) => client.textExtraction({ text, apiKey })
    ),
    classification(
      "topic_classification",
      "Assigns the document to one of 12 thematic categories",
      "TopicClassification",
      (params) => client.topicClassification(params)
    ),
    classification(
      "twitter_sentiment_analysis",
      "Identifies the sentiment of Twitter messages as positive, negative or neutral",
      "TwitterSentimentAnalysis",
      (params) => client.twitterSentimentAnalysis(params)
    ),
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
