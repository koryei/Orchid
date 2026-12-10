import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreatedQuestion,
  type Question,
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

/** Semantic MCP server exposing every operation of the Reloadly Topups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-reloadly.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const listQuestionsSchema = z.object({}).strict();

const createQuestionSchema = z
  .object({
    question: z
      .string()
      .min(1)
      .max(200)
      .describe("The poll question text, e.g. Favourite programming language?"),
    choices: z
      .array(z.string().min(1).max(100))
      .min(1)
      .max(32)
      .describe("One or more answer choices offered by the poll"),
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

function withLocation(created: CreatedQuestion): Record<string, unknown> {
  return {
    question: created.data?.question,
    published_at: created.data?.published_at,
    choices: created.data?.choices,
    location: created.location,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_questions",
      description:
        "List every poll question with its choices and vote counts from GET /questions.",
      method: "GET",
      path: "/questions",
      operationId: "List All Questions",
      inputSchema: listQuestionsSchema,
      handler: (input) =>
        run(listQuestionsSchema, input, async (): Promise<Question[]> => client.listQuestions()),
    },
    {
      name: "create_question",
      description:
        "Create a new poll question with a collection of answer choices from POST /questions.",
      method: "POST",
      path: "/questions",
      operationId: "Create a New Question",
      inputSchema: createQuestionSchema,
      handler: (input) =>
        run(
          createQuestionSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> =>
            withLocation(
              await client.createQuestion({
                question: parsed.question,
                choices: parsed.choices,
              })
            )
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
