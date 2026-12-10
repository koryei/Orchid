import { z } from "zod";
import { ApiError, ParliamentOralQuestionsClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the parliament API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-oralquestions-v1-openapi";
const SERVER_VERSION = "v1";

function textOf(data: unknown): string {
  const encoded = JSON.stringify(data);
  return typeof encoded === "string" ? encoded : String(data);
}

function failure(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

function tool<Schema extends z.ZodTypeAny>(config: {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const where = issue ? issue.path.join(".") : "";
        const detail = issue ? issue.message : "invalid input";
        return {
          content: [{ type: "text", text: `Invalid input${where ? ` at ${where}` : ""}: ${detail}` }],
          isError: true,
        };
      }
      try {
        return { content: [{ type: "text", text: textOf(await config.execute(parsed.data)) }] };
      } catch (error) {
        return failure(error);
      }
    },
  };
}

const id32 = z.number().int().min(1).max(2_147_483_647);
const dateText = z
  .string()
  .min(10)
  .max(40)
  .regex(/^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/, "Expected a YYYY-MM-DD date");
const ids = z.array(id32).max(100);
const skip = z.number().int().min(0).describe("Records to skip, default 0");
const take = z.number().int().min(1).max(100).describe("Records to return, default 25, maximum 100");

const motionStatus = z.enum(["Published", "Withdrawn"]);
const motionOrder = z.enum([
  "DateTabledAsc",
  "DateTabledDesc",
  "TitleAsc",
  "TitleDesc",
  "SignatureCountAsc",
  "SignatureCountDesc",
]);
const questionType = z.enum(["Substantive", "Topical"]);

const earlyDayMotionByIdSchema = z
  .object({ id: id32.describe("Identifier of the Early Day Motion") })
  .strict();

const earlyDayMotionsListSchema = z
  .object({
    edmIds: ids.optional().describe("Early Day Motions with an ID in the list provided"),
    uINWithAmendmentSuffix: z.string().max(40).optional(),
    searchTerm: z.string().max(200).optional(),
    currentStatusDateStart: dateText.optional(),
    currentStatusDateEnd: dateText.optional(),
    isPrayer: z.boolean().optional(),
    memberId: id32.optional(),
    includeSponsoredByMember: z.boolean().optional(),
    tabledStartDate: dateText.optional(),
    tabledEndDate: dateText.optional(),
    statuses: z.array(motionStatus).max(2).optional(),
    orderBy: motionOrder.optional(),
    skip: skip.optional(),
    take: take.optional(),
  })
  .strict();

const oralQuestionsListSchema = z
  .object({
    answeringDateStart: dateText.optional(),
    answeringDateEnd: dateText.optional(),
    questionType: questionType.optional(),
    oralQuestionTimeId: id32.optional(),
    askingMemberIds: ids.optional(),
    uINs: ids.optional(),
    answeringBodyIds: ids.optional(),
    skip: skip.optional(),
    take: take.optional(),
  })
  .strict();

const oralQuestionTimesListSchema = z
  .object({
    answeringDateStart: dateText.optional(),
    answeringDateEnd: dateText.optional(),
    deadlineDateStart: dateText.optional(),
    deadlineDateEnd: dateText.optional(),
    oralQuestionTimeId: id32.optional(),
    answeringBodyIds: ids.optional(),
    skip: skip.optional(),
    take: take.optional(),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ParliamentOralQuestionsClient): readonly McpTool[] {
  return [
    tool({
      name: "get_early_day_motion",
      description: "Return a single Early Day Motion by ID from GET /EarlyDayMotion/{id}.",
      method: "GET",
      path: "/EarlyDayMotion/{id}",
      operationId: "PublishedEarlyDayMotion_Get",
      inputSchema: earlyDayMotionByIdSchema,
      execute: (parsed) => client.getEarlyDayMotion(parsed.id),
    }),
    tool({
      name: "list_early_day_motions",
      description:
        "List Early Day Motions matching the criteria (status, member, dates, order, paging) from GET /EarlyDayMotions/list.",
      method: "GET",
      path: "/EarlyDayMotions/list",
      operationId: "PublishedEarlyDayMotion_List",
      inputSchema: earlyDayMotionsListSchema,
      execute: (parsed) => client.listEarlyDayMotions(parsed),
    }),
    tool({
      name: "list_oral_questions",
      description:
        "List oral questions matching the criteria (dates, type, members, UINs, answering bodies, paging) from GET /oralquestions/list.",
      method: "GET",
      path: "/oralquestions/list",
      operationId: "PublishedOralQuestion_Get",
      inputSchema: oralQuestionsListSchema,
      execute: (parsed) => client.listOralQuestions(parsed),
    }),
    tool({
      name: "list_oral_question_times",
      description:
        "List oral question times matching the criteria (answering and deadline dates, answering bodies, paging) from GET /oralquestiontimes/list.",
      method: "GET",
      path: "/oralquestiontimes/list",
      operationId: "PublishedOralQuestionTime_Get",
      inputSchema: oralQuestionTimesListSchema,
      execute: (parsed) => client.listOralQuestionTimes(parsed),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ParliamentOralQuestionsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ParliamentOralQuestionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ParliamentOralQuestionsClient());

export type { ClientOptions };
