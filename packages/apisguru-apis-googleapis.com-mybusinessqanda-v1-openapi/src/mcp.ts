import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Answer,
  type ClientOptions,
  type Question,
  type StandardParams,
  type UpsertAnswerRequest,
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

/** Semantic MCP server exposing every operation of the My Business Q&A API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mybusinessqanda-v1-openapi";
const SERVER_VERSION = "0.0.1";

const authorSchema = z
  .object({
    displayName: z.string().optional().describe("Display name of the user"),
    profilePhotoUri: z.string().optional().describe("Profile photo URI of the user"),
    type: z
      .enum(["AUTHOR_TYPE_UNSPECIFIED", "REGULAR_USER", "LOCAL_GUIDE", "MERCHANT"])
      .optional()
      .describe("Type of user the author is"),
  })
  .strict();

const answerSchema = z
  .object({
    author: authorSchema.optional().describe("Output only. Author of the answer"),
    createTime: z.string().optional().describe("Output only. Timestamp for when the answer was written"),
    name: z.string().optional().describe("Output only. Unique name locations/*/questions/*/answers/*"),
    text: z.string().optional().describe("The text of the answer, at most 4096 characters"),
    updateTime: z.string().optional().describe("Output only. Timestamp for when the answer was last modified"),
    upvoteCount: z.number().int().optional().describe("Output only. Number of upvotes for the answer"),
  })
  .strict();

const questionSchema = z
  .object({
    author: authorSchema.optional().describe("Output only. Author of the question"),
    createTime: z.string().optional().describe("Output only. Timestamp for when the question was written"),
    name: z.string().optional().describe("Immutable. Unique name locations/*/questions/*"),
    text: z.string().optional().describe("The text of the question, at most 4096 characters"),
    topAnswers: z.array(answerSchema).optional().describe("Output only. Answers sorted by upvotes"),
    totalAnswerCount: z.number().int().optional().describe("Output only. Total number of answers posted"),
    updateTime: z.string().optional().describe("Output only. Timestamp for when the question was last modified"),
    upvoteCount: z.number().int().optional().describe("Output only. Number of upvotes for the question"),
  })
  .strict();

const upsertAnswerRequestSchema = z
  .object({
    answer: answerSchema.optional().describe("Required. The new answer"),
  })
  .strict();

const standardFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Quota bucket for the request"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests"),
};

const deleteQuestionSchema = z
  .object({
    name: z.string().min(1).describe("Required. The name of the question to delete, e.g. locations/1/questions/2"),
    ...standardFields,
  })
  .strict();

const updateQuestionSchema = z
  .object({
    name: z.string().min(1).describe("Immutable. The unique name for the question: locations/*/questions/*"),
    updateMask: z.string().optional().describe("Required. The specific fields to update; only question text"),
    body: questionSchema.describe("The question resource with the new text"),
    ...standardFields,
  })
  .strict();

const deleteAnswerSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. The name of the question to delete an answer for: locations/*/questions/*"),
    ...standardFields,
  })
  .strict();

const listQuestionsSchema = z
  .object({
    parent: z.string().min(1).describe("Required. The name of the location to fetch questions for"),
    answersPerQuestion: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Optional. How many answers to fetch per question (default and maximum 10)"),
    filter: z.string().optional().describe('Optional. Filter; only "ignore_answered=true" is supported'),
    orderBy: z
      .string()
      .optional()
      .describe("Optional. 'update_time desc' (default) or 'upvote_count desc'"),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Optional. How many questions to fetch per page (default and maximum 10)"),
    pageToken: z.string().optional().describe("Optional. Token for the next page of questions"),
    ...standardFields,
  })
  .strict();

const createQuestionSchema = z
  .object({
    parent: z.string().min(1).describe("Required. The name of the location to write a question for"),
    body: questionSchema.describe("The question to create"),
    ...standardFields,
  })
  .strict();

const listAnswersSchema = z
  .object({
    parent: z.string().min(1).describe("Required. The name of the question to fetch answers for"),
    orderBy: z
      .string()
      .optional()
      .describe("Optional. 'update_time desc' (default) or 'upvote_count desc'"),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Optional. How many answers to fetch per page (default and maximum 10)"),
    pageToken: z.string().optional().describe("Optional. Token for the next page of answers"),
    ...standardFields,
  })
  .strict();

const upsertAnswerSchema = z
  .object({
    parent: z.string().min(1).describe("Required. The name of the question to write an answer for"),
    body: upsertAnswerRequestSchema.describe("The answer to create or update"),
    ...standardFields,
  })
  .strict();

/** Subset of a parsed tool input carrying the Google API system parameters. */
interface StandardInput {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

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

function standardParams(parsed: StandardInput): StandardParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_question",
      description: "Deletes a specific question written by the current user. DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "mybusinessqanda.locations.questions.delete",
      inputSchema: deleteQuestionSchema,
      handler: (input) =>
        run(deleteQuestionSchema, input, async (parsed) =>
          client.deleteQuestion(parsed.name, standardParams(parsed))
        ),
    },
    {
      name: "update_question",
      description: "Updates a specific question written by the current user. PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "mybusinessqanda.locations.questions.patch",
      inputSchema: updateQuestionSchema,
      handler: (input) =>
        run(updateQuestionSchema, input, async (parsed) =>
          client.updateQuestion(parsed.name, parsed.body as Question, {
            ...standardParams(parsed),
            updateMask: parsed.updateMask,
          })
        ),
    },
    {
      name: "delete_answer",
      description:
        "Deletes the answer written by the current user to a question. DELETE /v1/{name}/answers:delete.",
      method: "DELETE",
      path: "/v1/{name}/answers:delete",
      operationId: "mybusinessqanda.locations.questions.answers.delete",
      inputSchema: deleteAnswerSchema,
      handler: (input) =>
        run(deleteAnswerSchema, input, async (parsed) =>
          client.deleteAnswer(parsed.name, standardParams(parsed))
        ),
    },
    {
      name: "list_questions",
      description:
        "Returns the paginated list of questions and some of their answers for a verified location. GET /v1/{parent}.",
      method: "GET",
      path: "/v1/{parent}",
      operationId: "mybusinessqanda.locations.questions.list",
      inputSchema: listQuestionsSchema,
      handler: (input) =>
        run(listQuestionsSchema, input, async (parsed) =>
          client.listQuestions(parsed.parent, {
            ...standardParams(parsed),
            answersPerQuestion: parsed.answersPerQuestion,
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_question",
      description: "Adds a question for the specified location. POST /v1/{parent}.",
      method: "POST",
      path: "/v1/{parent}",
      operationId: "mybusinessqanda.locations.questions.create",
      inputSchema: createQuestionSchema,
      handler: (input) =>
        run(createQuestionSchema, input, async (parsed) =>
          client.createQuestion(parsed.parent, parsed.body as Question, standardParams(parsed))
        ),
    },
    {
      name: "list_answers",
      description: "Returns the paginated list of answers for a specified question. GET /v1/{parent}/answers.",
      method: "GET",
      path: "/v1/{parent}/answers",
      operationId: "mybusinessqanda.locations.questions.answers.list",
      inputSchema: listAnswersSchema,
      handler: (input) =>
        run(listAnswersSchema, input, async (parsed) =>
          client.listAnswers(parsed.parent, {
            ...standardParams(parsed),
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "upsert_answer",
      description:
        "Creates an answer or updates the existing answer written by the user for a question. POST /v1/{parent}/answers:upsert.",
      method: "POST",
      path: "/v1/{parent}/answers:upsert",
      operationId: "mybusinessqanda.locations.questions.answers.upsert",
      inputSchema: upsertAnswerSchema,
      handler: (input) =>
        run(upsertAnswerSchema, input, async (parsed) =>
          client.upsertAnswer(parsed.parent, parsed.body as UpsertAnswerRequest, standardParams(parsed))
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

export type { Answer, ClientOptions };
