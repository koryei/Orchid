import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DetectionsListResponse,
  type LanguagesListResponse,
  type TranslationsListResponse,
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

/** Semantic MCP server exposing every operation of the Translation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-translate-v2-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  bearerToken: z.string().min(1).optional().describe("OAuth bearer token"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("Google API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  pp: z.boolean().optional().describe("Pretty-print response"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations"),
  quotaUser: z.string().min(1).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

const textList = z.array(z.string().min(1)).min(1);

const translationsListSchema = z
  .object({
    ...commonShape,
    q: z
      .union([z.string().min(1), textList])
      .describe("The input text to translate. Repeat to translate several inputs."),
    target: z.string().min(1).describe("The language to translate the input text into."),
    cid: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional()
      .describe("The customization id for translate."),
    format: z.enum(["html", "text"]).optional().describe("Format of the source text."),
    model: z.string().min(1).optional().describe("The model type requested for translation."),
    source: z.string().min(1).optional().describe("The language of the source text."),
  })
  .strict();

const translateTextSchema = z
  .object({
    ...commonShape,
    format: z.enum(["html", "text"]).optional().describe("Format of the source text."),
    model: z.string().min(1).optional().describe("The model type requested for translation."),
    q: textList.optional().describe("The input text to translate."),
    source: z.string().min(1).optional().describe("The language of the source text."),
    target: z.string().min(1).optional().describe("The language to translate into."),
  })
  .strict();

const detectionsListSchema = z
  .object({
    ...commonShape,
    q: z
      .union([z.string().min(1), textList])
      .describe("The input text upon which to perform language detection."),
  })
  .strict();

const detectLanguageSchema = z
  .object({
    ...commonShape,
    q: textList.optional().describe("The input text upon which to perform language detection."),
  })
  .strict();

const languagesListSchema = z
  .object({
    ...commonShape,
    model: z.string().min(1).optional().describe("The model type for supported languages."),
    target: z.string().min(1).optional().describe("Language used to localize language names."),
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
  return [
    {
      name: "list_translations",
      description:
        "Translates input text, returning translated text, via GET /v2 (language.translations.list).",
      method: "GET",
      path: "/v2",
      operationId: "language.translations.list",
      inputSchema: translationsListSchema,
      handler: (input) =>
        run(translationsListSchema, input, (parsed): Promise<TranslationsListResponse> =>
          client.listTranslations(parsed)
        ),
    },
    {
      name: "translate_text",
      description:
        "Translates input text, returning translated text, via POST /v2 (language.translations.translate).",
      method: "POST",
      path: "/v2",
      operationId: "language.translations.translate",
      inputSchema: translateTextSchema,
      handler: (input) =>
        run(translateTextSchema, input, (parsed): Promise<TranslationsListResponse> =>
          client.translateText(parsed)
        ),
    },
    {
      name: "list_detections",
      description:
        "Detects the language of text within a request via GET /v2/detect (language.detections.list).",
      method: "GET",
      path: "/v2/detect",
      operationId: "language.detections.list",
      inputSchema: detectionsListSchema,
      handler: (input) =>
        run(detectionsListSchema, input, (parsed): Promise<DetectionsListResponse> =>
          client.listDetections(parsed)
        ),
    },
    {
      name: "detect_language",
      description:
        "Detects the language of text within a request via POST /v2/detect (language.detections.detect).",
      method: "POST",
      path: "/v2/detect",
      operationId: "language.detections.detect",
      inputSchema: detectLanguageSchema,
      handler: (input) =>
        run(detectLanguageSchema, input, (parsed): Promise<DetectionsListResponse> =>
          client.detectLanguage(parsed)
        ),
    },
    {
      name: "list_languages",
      description:
        "Returns a list of supported languages for translation via GET /v2/languages (language.languages.list).",
      method: "GET",
      path: "/v2/languages",
      operationId: "language.languages.list",
      inputSchema: languagesListSchema,
      handler: (input) =>
        run(languagesListSchema, input, (parsed): Promise<LanguagesListResponse> =>
          client.listLanguages(parsed)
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
