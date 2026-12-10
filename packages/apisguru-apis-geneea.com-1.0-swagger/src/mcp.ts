import { z } from "zod";
import {
  ApiError,
  GeneeaClient,
  type AccountInfo,
  type AnalysisParams,
  type AnalysisRequest,
  type CorrectionParams,
  type CorrectionRequest,
  type CorrectionResponse,
  type EntitiesResponse,
  type LemmatizeResponse,
  type SentimentResponse,
  type TopicResponse,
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

/** Semantic MCP server exposing every operation of the Geneea NLP API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-geneea.com-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const idSchema = z.string().min(1).optional().describe("Unique identifier of the document");
const textSchema = z.string().min(1).optional().describe("Raw document text, mutually exclusive with url");
const urlSchema = z
  .string()
  .min(1)
  .optional()
  .describe("URL of a document to be analysed, mutually exclusive with text");
const extractorSchema = z
  .enum(["default", "article", "keep-everything"])
  .optional()
  .describe("Text extractor to be used when analysing an HTML document");
const languageSchema = z
  .string()
  .min(2)
  .max(16)
  .optional()
  .describe("Language of the document, auto-detected when omitted");
const returnTextInfoSchema = z
  .boolean()
  .optional()
  .describe("Return the source text within the response object");
const optionsSchema = z
  .record(z.unknown())
  .optional()
  .describe("Additional options for the internal modules (key-value pairs)");
const diacritizeSchema = z
  .enum(["yes", "no", "auto"])
  .optional()
  .describe("Whether text diacritization will be performed (default auto)");

const analysisShape = {
  id: idSchema,
  text: textSchema,
  url: urlSchema,
  extractor: extractorSchema,
  language: languageSchema,
  returnTextInfo: returnTextInfoSchema,
};

const postShape = { ...analysisShape, options: optionsSchema };

const accountInputSchema = z.object({}).strict();

const correctionGetInputSchema = z.object({ ...analysisShape, diacritize: diacritizeSchema }).strict();

const correctionPostInputSchema = z.object({ ...postShape, diacritize: diacritizeSchema }).strict();

const analysisGetInputSchema = z.object(analysisShape).strict();

const analysisPostInputSchema = z.object(postShape).strict();

const statusInputSchema = z.object({}).strict();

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

function toAnalysisParams(parsed: z.infer<typeof analysisGetInputSchema>): AnalysisParams {
  return {
    id: parsed.id,
    text: parsed.text,
    url: parsed.url,
    extractor: parsed.extractor,
    language: parsed.language,
    returnTextInfo: parsed.returnTextInfo,
  };
}

function toAnalysisRequest(parsed: z.infer<typeof analysisPostInputSchema>): AnalysisRequest {
  return {
    id: parsed.id,
    text: parsed.text,
    url: parsed.url,
    extractor: parsed.extractor,
    language: parsed.language,
    returnTextInfo: parsed.returnTextInfo,
    options: parsed.options,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GeneeaClient): readonly McpTool[] {
  return [
    {
      name: "get_account_info",
      description:
        "Return information about the current user account, including its plan type and remaining quotas (GET /account).",
      method: "GET",
      path: "/account",
      operationId: "getInfo",
      inputSchema: accountInputSchema,
      handler: (input) =>
        run(accountInputSchema, input, async (): Promise<AccountInfo> => client.getInfo()),
    },
    {
      name: "correct_text_get",
      description:
        "Perform text correction (diacritization) on a document supplied as raw text or a URL, with optional diacritize mode (GET /s1/correction).",
      method: "GET",
      path: "/s1/correction",
      operationId: "correctionGet",
      inputSchema: correctionGetInputSchema,
      handler: (input) =>
        run(correctionGetInputSchema, input, async (parsed): Promise<CorrectionResponse> => {
          const params: CorrectionParams = { ...toAnalysisParams(parsed), diacritize: parsed.diacritize };
          return client.correctionGet(params);
        }),
    },
    {
      name: "correct_text_post",
      description:
        "Perform text correction (diacritization) on a JSON document body, avoiding URL length limits, with optional diacritize mode (POST /s1/correction).",
      method: "POST",
      path: "/s1/correction",
      operationId: "correctionPost",
      inputSchema: correctionPostInputSchema,
      handler: (input) =>
        run(correctionPostInputSchema, input, async (parsed): Promise<CorrectionResponse> => {
          const request: CorrectionRequest = { ...toAnalysisRequest(parsed), diacritize: parsed.diacritize };
          return client.correctionPost(request);
        }),
    },
    {
      name: "recognize_entities_get",
      description:
        "Perform named-entity recognition (person, location, date, ...) on a document supplied as raw text or a URL (GET /s1/entities).",
      method: "GET",
      path: "/s1/entities",
      operationId: "entitiesGet",
      inputSchema: analysisGetInputSchema,
      handler: (input) =>
        run(analysisGetInputSchema, input, async (parsed): Promise<EntitiesResponse> =>
          client.entitiesGet(toAnalysisParams(parsed))
        ),
    },
    {
      name: "recognize_entities_post",
      description:
        "Perform named-entity recognition on a JSON document body, avoiding URL length limits (POST /s1/entities).",
      method: "POST",
      path: "/s1/entities",
      operationId: "entitiesPost",
      inputSchema: analysisPostInputSchema,
      handler: (input) =>
        run(analysisPostInputSchema, input, async (parsed): Promise<EntitiesResponse> =>
          client.entitiesPost(toAnalysisRequest(parsed))
        ),
    },
    {
      name: "lemmatize_get",
      description:
        "Perform lemmatization (find the basic form of every word) on a document supplied as raw text or a URL (GET /s1/lemmatize).",
      method: "GET",
      path: "/s1/lemmatize",
      operationId: "lemmatizeGet",
      inputSchema: analysisGetInputSchema,
      handler: (input) =>
        run(analysisGetInputSchema, input, async (parsed): Promise<LemmatizeResponse> =>
          client.lemmatizeGet(toAnalysisParams(parsed))
        ),
    },
    {
      name: "lemmatize_post",
      description:
        "Perform lemmatization on a JSON document body, avoiding URL length limits (POST /s1/lemmatize).",
      method: "POST",
      path: "/s1/lemmatize",
      operationId: "lemmatizePost",
      inputSchema: analysisPostInputSchema,
      handler: (input) =>
        run(analysisPostInputSchema, input, async (parsed): Promise<LemmatizeResponse> =>
          client.lemmatizePost(toAnalysisRequest(parsed))
        ),
    },
    {
      name: "analyse_sentiment_get",
      description:
        "Perform sentiment analysis (value from -1.0 to 1.0) on a document supplied as raw text or a URL (GET /s1/sentiment).",
      method: "GET",
      path: "/s1/sentiment",
      operationId: "sentimentGet",
      inputSchema: analysisGetInputSchema,
      handler: (input) =>
        run(analysisGetInputSchema, input, async (parsed): Promise<SentimentResponse> =>
          client.sentimentGet(toAnalysisParams(parsed))
        ),
    },
    {
      name: "analyse_sentiment_post",
      description:
        "Perform sentiment analysis on a JSON document body, avoiding URL length limits (POST /s1/sentiment).",
      method: "POST",
      path: "/s1/sentiment",
      operationId: "sentimentPost",
      inputSchema: analysisPostInputSchema,
      handler: (input) =>
        run(analysisPostInputSchema, input, async (parsed): Promise<SentimentResponse> =>
          client.sentimentPost(toAnalysisRequest(parsed))
        ),
    },
    {
      name: "detect_topic_get",
      description:
        "Perform topic detection on a document supplied as raw text or a URL, returning the topic and its label distribution (GET /s1/topic).",
      method: "GET",
      path: "/s1/topic",
      operationId: "topicGet",
      inputSchema: analysisGetInputSchema,
      handler: (input) =>
        run(analysisGetInputSchema, input, async (parsed): Promise<TopicResponse> =>
          client.topicGet(toAnalysisParams(parsed))
        ),
    },
    {
      name: "detect_topic_post",
      description:
        "Perform topic detection on a JSON document body, avoiding URL length limits (POST /s1/topic).",
      method: "POST",
      path: "/s1/topic",
      operationId: "topicPost",
      inputSchema: analysisPostInputSchema,
      handler: (input) =>
        run(analysisPostInputSchema, input, async (parsed): Promise<TopicResponse> =>
          client.topicPost(toAnalysisRequest(parsed))
        ),
    },
    {
      name: "get_service_status",
      description: "Return the status of the Interpretor service as a plain string (GET /status).",
      method: "GET",
      path: "/status",
      operationId: "status",
      inputSchema: statusInputSchema,
      handler: (input) =>
        run(statusInputSchema, input, async (): Promise<string> => client.getStatus()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GeneeaClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GeneeaClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GeneeaClient());

export type {
  AccountInfo,
  CorrectionResponse,
  EntitiesResponse,
  Entity,
  Label,
  LemmatizeResponse,
  QuotaEntry,
  SentimentResponse,
  TopicResponse,
} from "./client";
