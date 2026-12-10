import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzeCommentResponse,
  type ClientOptions,
  type SuggestCommentScoreResponse,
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

/** Semantic MCP server exposing every operation of the Perspective Comment Analyzer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-commentanalyzer-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const scoreTypeSchema = z.enum(["SCORE_TYPE_UNSPECIFIED", "PROBABILITY", "STD_DEV_SCORE", "PERCENTILE", "RAW"]);

const textEntrySchema = z
  .object({
    text: z.string().describe("UTF-8 encoded text.").optional(),
    type: z
      .enum(["TEXT_TYPE_UNSPECIFIED", "PLAIN_TEXT", "HTML"])
      .describe("Type of the text field.")
      .optional(),
  })
  .strict();

const attributeParametersSchema = z
  .object({
    scoreThreshold: z
      .number()
      .describe("Don't return scores for this attribute that are below this threshold.")
      .optional(),
    scoreType: scoreTypeSchema.describe("What type of scores to return.").optional(),
  })
  .strict();

const scoreSchema = z
  .object({
    type: scoreTypeSchema.describe("The type of the value.").optional(),
    value: z.number().describe("Score value.").optional(),
  })
  .strict();

const spanScoreSchema = z
  .object({
    begin: z.number().int().describe("UTF-16 codepoint begin of the annotated span.").optional(),
    end: z.number().int().describe("UTF-16 codepoint end (exclusive) of the annotated span.").optional(),
    score: scoreSchema.describe("The score value.").optional(),
  })
  .strict();

const attributeScoresSchema = z
  .object({
    spanScores: z.array(spanScoreSchema).describe("Per-span scores.").optional(),
    summaryScore: scoreSchema.describe("Overall score for the comment as a whole.").optional(),
  })
  .strict();

const contextSchema = z
  .object({
    articleAndParentComment: z
      .object({
        article: textEntrySchema.describe("The source content about which the comment was made.").optional(),
        parentComment: textEntrySchema.describe("Text that is a direct parent of the comment.").optional(),
      })
      .strict()
      .describe("Information about the source and any parent comment info.")
      .optional(),
    entries: z
      .array(textEntrySchema)
      .describe("A list of messages, e.g. a linear comments section or forum thread.")
      .optional(),
  })
  .strict();

const systemFields = {
  alt: z.enum(["json", "media", "proto"]).describe("Data format for response.").optional(),
  fields: z.string().describe("Selector specifying which fields to include in a partial response.").optional(),
  key: z.string().min(1).describe("API key identifying the calling project.").optional(),
  oauthToken: z.string().min(1).describe("OAuth 2.0 token for the current user.").optional(),
  prettyPrint: z.boolean().describe("Returns response with indentations and line breaks.").optional(),
  quotaUser: z.string().max(40).describe("Opaque quota identifier (max 40 characters).").optional(),
  uploadType: z.string().describe("Legacy upload protocol for media.").optional(),
  uploadProtocol: z.string().describe("Upload protocol for media (raw, multipart).").optional(),
  callback: z.string().describe("JSONP callback name.").optional(),
  accessToken: z.string().min(1).describe("OAuth access token.").optional(),
  xgafv: z.enum(["1", "2"]).describe("V1 error format.").optional(),
};

const analyzeSchema = z
  .object({
    body: z
      .object({
        clientToken: z
          .string()
          .describe("Opaque token that is echoed from the request to the response.")
          .optional(),
        comment: textEntrySchema.describe("The comment to analyze.").optional(),
        communityId: z.string().describe("Optional identifier associating the request with a community.").optional(),
        context: contextSchema.describe("The context of the comment.").optional(),
        doNotStore: z
          .boolean()
          .describe("Do not store the comment or context sent in this request.")
          .optional(),
        dropUnsupportedAttributes: z
          .boolean()
          .describe("Drop requested attributes unsupported for the detected language instead of erroring.")
          .optional(),
        languages: z
          .array(z.string())
          .describe("The language(s) of the comment and context; auto-detected when omitted.")
          .optional(),
        requestedAttributes: z
          .record(attributeParametersSchema)
          .describe("Specification of requested attributes keyed by attribute name.")
          .optional(),
        sessionId: z.string().describe("Session ID used to join related RPCs into a single session.").optional(),
        spanAnnotations: z
          .boolean()
          .describe("Return span annotations when the model supports sub-comment resolution.")
          .optional(),
      })
      .strict()
      .describe("The comment analysis request message."),
    ...systemFields,
  })
  .strict();

const suggestScoreSchema = z
  .object({
    body: z
      .object({
        attributeScores: z
          .record(attributeScoresSchema)
          .describe("Attribute scores for the comment keyed by attribute name.")
          .optional(),
        clientToken: z
          .string()
          .describe("Opaque token that is echoed from the request to the response.")
          .optional(),
        comment: textEntrySchema.describe("The comment being scored.").optional(),
        communityId: z.string().describe("Optional identifier associating this suggestion with a sub-community.").optional(),
        context: contextSchema.describe("The context of the comment.").optional(),
        languages: z
          .array(z.string())
          .describe("The language(s) of the comment and context; auto-detected when omitted.")
          .optional(),
        sessionId: z.string().describe("Session ID used to join related RPCs into a single session.").optional(),
      })
      .strict()
      .describe("The comment score suggestion request message."),
    ...systemFields,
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
      name: "analyze_comment",
      description:
        "Analyzes the provided text and returns scores for requested attributes via POST /v1alpha1/comments:analyze.",
      method: "POST",
      path: "/v1alpha1/comments:analyze",
      operationId: "commentanalyzer.comments.analyze",
      inputSchema: analyzeSchema,
      handler: (input) =>
        run(analyzeSchema, input, async (parsed): Promise<AnalyzeCommentResponse> => {
          const { body, ...system } = parsed;
          return client.analyzeComment({ body, ...system });
        }),
    },
    {
      name: "suggest_comment_score",
      description:
        "Suggest comment scores as training data via POST /v1alpha1/comments:suggestscore.",
      method: "POST",
      path: "/v1alpha1/comments:suggestscore",
      operationId: "commentanalyzer.comments.suggestscore",
      inputSchema: suggestScoreSchema,
      handler: (input) =>
        run(suggestScoreSchema, input, async (parsed): Promise<SuggestCommentScoreResponse> => {
          const { body, ...system } = parsed;
          return client.suggestCommentScore({ body, ...system });
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
