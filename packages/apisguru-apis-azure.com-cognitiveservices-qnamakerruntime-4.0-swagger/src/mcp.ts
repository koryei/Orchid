import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FeedbackRecordsDTO,
  type QueryDTO,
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

/** Semantic MCP server exposing every operation of the QnAMaker Runtime API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-qnamakerruntime-4.0-swagger";
const SERVER_VERSION = "4.0";

const metadataSchema = z
  .object({
    name: z.string().min(1).max(100).describe("Metadata name"),
    value: z.string().min(1).max(500).describe("Metadata value"),
  })
  .strict();

const queryContextSchema = z
  .object({
    previousQnaId: z.string().optional().describe("qnaId of the top result of the previous turn"),
    previousUserQuery: z.string().optional().describe("Previous user query"),
  })
  .strict();

const generateAnswerSchema = z
  .object({
    kbId: z.string().min(1).describe("Knowledgebase id"),
    question: z.string().optional().describe("User question to query against the knowledgebase"),
    qnaId: z
      .string()
      .optional()
      .describe("Exact qnaId to fetch, takes priority over the question"),
    top: z.number().int().min(1).optional().describe("Max number of answers to return"),
    scoreThreshold: z.number().optional().describe("Minimum score for returned answers"),
    isTest: z.boolean().optional().describe("Query against the test index"),
    rankerType: z.string().optional().describe("Ranker type, e.g. QuestionOnly"),
    userId: z.string().optional().describe("Unique identifier for the user"),
    strictFilters: z.array(metadataSchema).optional().describe("Only answers containing this metadata"),
    context: queryContextSchema.optional().describe("Context with the previous QnA information"),
  })
  .strict();

const feedbackRecordSchema = z
  .object({
    qnaId: z.number().int().optional().describe("qnaId the suggested question belongs to"),
    userId: z.string().optional().describe("Unique identifier for the user"),
    userQuestion: z.string().max(1000).optional().describe("Suggested question provided as feedback"),
  })
  .strict();

const trainSchema = z
  .object({
    kbId: z.string().min(1).describe("Knowledgebase id"),
    feedbackRecords: z
      .array(feedbackRecordSchema)
      .max(1000)
      .optional()
      .describe("Active learning feedback records"),
  })
  .strict();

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
      name: "generate_answer",
      description:
        "GenerateAnswer call: query a knowledgebase and return ranked answers with scores, metadata and prompts (POST /knowledgebases/{kbId}/generateAnswer).",
      method: "POST",
      path: "/knowledgebases/{kbId}/generateAnswer",
      operationId: "Runtime_GenerateAnswer",
      inputSchema: generateAnswerSchema,
      handler: (input) =>
        run(generateAnswerSchema, input, async (parsed) => {
          const body: QueryDTO = {
            question: parsed.question,
            qnaId: parsed.qnaId,
            top: parsed.top,
            scoreThreshold: parsed.scoreThreshold,
            isTest: parsed.isTest,
            rankerType: parsed.rankerType,
            userId: parsed.userId,
            strictFilters: parsed.strictFilters,
            context: parsed.context,
          };
          return client.generateAnswer(parsed.kbId, body);
        }),
    },
    {
      name: "train_knowledgebase",
      description:
        "Train call: submit active-learning feedback records so the knowledgebase improves (POST /knowledgebases/{kbId}/train).",
      method: "POST",
      path: "/knowledgebases/{kbId}/train",
      operationId: "Runtime_Train",
      inputSchema: trainSchema,
      handler: (input) =>
        run(trainSchema, input, async (parsed) => {
          const body: FeedbackRecordsDTO = { feedbackRecords: parsed.feedbackRecords };
          await client.train(parsed.kbId, body);
          return { trained: true, kbId: parsed.kbId };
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
