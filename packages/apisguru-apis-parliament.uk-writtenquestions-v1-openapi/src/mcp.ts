import { z } from "zod";
import {
  WrittenQuestionsClient,
  type ClientOptions,
  type DailyReportViewModelSearchResult,
  type QuestionsViewModelItem,
  type QuestionsViewModelSearchResult,
  type StatementsViewModelItem,
  type StatementsViewModelSearchResult,
} from "./client.js";

const HouseSchema = z.enum(["Bicameral", "Commons", "Lords"]);
const AnsweredSchema = z.enum(["Any", "Answered", "Unanswered"]);
const QuestionStatusSchema = z.enum(["NotAnswered", "AnsweredOnly", "AllQuestions"]);

const SkipSchema = z.number().int().min(0).max(2147483647).optional().describe("Number of records to skip, default is 0.");
const TakeSchema = z.number().int().min(0).max(2147483647).optional().describe("Number of records to take, default is 20.");
const ExpandMemberSchema = z.boolean().optional().describe("Expand the details of Members in the results.");
const DateSchema = z
  .string()
  .min(1)
  .describe("Date in yyyy-mm-dd format, as documented by the Written Questions Service API.");
const IdSchema = z.number().int().min(1).describe("Numeric identifier of the record.");
const MembersSchema = z.array(z.number().int()).optional().describe("Member IDs to filter on.");
const BodiesSchema = z.array(z.number().int()).optional().describe("Answering body IDs to filter on.");

export const DailyReportsInput = z
  .object({
    dateFrom: DateSchema.optional().describe("Daily report with report date on or after this date."),
    dateTo: DateSchema.optional().describe("Daily report with report date on or before this date."),
    house: HouseSchema.optional().describe("House the reports relate to. Defaults to Bicameral."),
    skip: SkipSchema,
    take: TakeSchema,
  })
  .strict();

export const QuestionsInput = z
  .object({
    askingMemberId: z.number().int().min(1).max(2147483647).optional().describe("Questions asked by this member ID."),
    answeringMemberId: z
      .number()
      .int()
      .min(1)
      .max(2147483647)
      .optional()
      .describe("Questions answered by this member ID."),
    tabledWhenFrom: DateSchema.optional().describe("Questions tabled on or after this date."),
    tabledWhenTo: DateSchema.optional().describe("Questions tabled on or before this date."),
    answered: AnsweredSchema.optional().describe("Questions that are answered, unanswered or either."),
    answeredWhenFrom: DateSchema.optional().describe("Questions answered on or after this date."),
    answeredWhenTo: DateSchema.optional().describe("Questions answered on or before this date."),
    questionStatus: QuestionStatusSchema.optional().describe("Questions with this status."),
    includeWithdrawn: z.boolean().optional().describe("Include written questions that have been withdrawn."),
    expandMember: ExpandMemberSchema,
    correctedWhenFrom: DateSchema.optional().describe("Questions corrected on or after this date."),
    correctedWhenTo: DateSchema.optional().describe("Questions corrected on or before this date."),
    searchTerm: z.string().min(1).optional().describe("Search term matched against item content."),
    uIN: z.string().min(1).optional().describe("Unique identifier number of the question or statement."),
    answeringBodies: BodiesSchema,
    members: MembersSchema,
    house: HouseSchema.optional().describe("House the questions relate to."),
    skip: SkipSchema,
    take: TakeSchema,
  })
  .strict();

export const QuestionByUinInput = z
  .object({
    date: DateSchema.describe("Date the written question was tabled."),
    uin: z.string().min(1).describe("Unique identifier number of the written question."),
    expandMember: ExpandMemberSchema,
  })
  .strict();

export const QuestionByIdInput = z
  .object({
    id: IdSchema.describe("Identifier of the written question."),
    expandMember: ExpandMemberSchema,
  })
  .strict();

export const StatementsInput = z
  .object({
    madeWhenFrom: DateSchema.optional().describe("Statements made on or after this date."),
    madeWhenTo: DateSchema.optional().describe("Statements made on or before this date."),
    searchTerm: z.string().min(1).optional().describe("Search term matched against item content."),
    uIN: z.string().min(1).optional().describe("Unique identifier number of the statement."),
    answeringBodies: BodiesSchema,
    members: MembersSchema,
    house: HouseSchema.optional().describe("House the statements relate to."),
    skip: SkipSchema,
    take: TakeSchema,
    expandMember: ExpandMemberSchema,
  })
  .strict();

export const StatementByUinInput = z
  .object({
    date: DateSchema.describe("Date the written statement was made."),
    uin: z.string().min(1).describe("Unique identifier number of the written statement."),
    expandMember: ExpandMemberSchema,
  })
  .strict();

export const StatementByIdInput = z
  .object({
    id: IdSchema.describe("Identifier of the written statement."),
    expandMember: ExpandMemberSchema,
  })
  .strict();

export type DailyReportsInput = z.infer<typeof DailyReportsInput>;
export type QuestionsInput = z.infer<typeof QuestionsInput>;
export type QuestionByUinInput = z.infer<typeof QuestionByUinInput>;
export type QuestionByIdInput = z.infer<typeof QuestionByIdInput>;
export type StatementsInput = z.infer<typeof StatementsInput>;
export type StatementByUinInput = z.infer<typeof StatementByUinInput>;
export type StatementByIdInput = z.infer<typeof StatementByIdInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createListDailyReportsTool(
  options: ClientOptions = {}
): McpTool<DailyReportsInput, DailyReportViewModelSearchResult> {
  return {
    name: "list_daily_reports",
    description:
      "List UK Parliament daily reports (Hansard-style daily bundles) filtered by report date range and House.",
    method: "GET",
    path: "/api/dailyreports/dailyreports",
    operationId: "listDailyReports",
    inputSchema: DailyReportsInput,
    handler: async (input: DailyReportsInput): Promise<DailyReportViewModelSearchResult> => {
      const parsed = DailyReportsInput.parse(input);
      return new WrittenQuestionsClient(options).listDailyReports(parsed);
    },
  };
}

export function createListWrittenQuestionsTool(
  options: ClientOptions = {}
): McpTool<QuestionsInput, QuestionsViewModelSearchResult> {
  return {
    name: "list_written_questions",
    description:
      "Search UK Parliament written questions by member, answering body, tabled/answered/corrected dates, status, House, UIN or free-text content.",
    method: "GET",
    path: "/api/writtenquestions/questions",
    operationId: "listWrittenQuestions",
    inputSchema: QuestionsInput,
    handler: async (input: QuestionsInput): Promise<QuestionsViewModelSearchResult> => {
      const parsed = QuestionsInput.parse(input);
      return new WrittenQuestionsClient(options).listWrittenQuestions(parsed);
    },
  };
}

export function createGetWrittenQuestionByUinTool(
  options: ClientOptions = {}
): McpTool<QuestionByUinInput, QuestionsViewModelItem> {
  return {
    name: "get_written_question_by_uin",
    description: "Fetch a single UK Parliament written question by its tabled date and unique identifier number.",
    method: "GET",
    path: "/api/writtenquestions/questions/{date}/{uin}",
    operationId: "getWrittenQuestionByUin",
    inputSchema: QuestionByUinInput,
    handler: async (input: QuestionByUinInput): Promise<QuestionsViewModelItem> => {
      const parsed = QuestionByUinInput.parse(input);
      return new WrittenQuestionsClient(options).getWrittenQuestionByUin(parsed);
    },
  };
}

export function createGetWrittenQuestionByIdTool(
  options: ClientOptions = {}
): McpTool<QuestionByIdInput, QuestionsViewModelItem> {
  return {
    name: "get_written_question_by_id",
    description: "Fetch a single UK Parliament written question by its numeric identifier.",
    method: "GET",
    path: "/api/writtenquestions/questions/{id}",
    operationId: "getWrittenQuestionById",
    inputSchema: QuestionByIdInput,
    handler: async (input: QuestionByIdInput): Promise<QuestionsViewModelItem> => {
      const parsed = QuestionByIdInput.parse(input);
      return new WrittenQuestionsClient(options).getWrittenQuestionById(parsed);
    },
  };
}

export function createListWrittenStatementsTool(
  options: ClientOptions = {}
): McpTool<StatementsInput, StatementsViewModelSearchResult> {
  return {
    name: "list_written_statements",
    description:
      "Search UK Parliament written ministerial statements by made date range, member, answering body, House, UIN or free-text content.",
    method: "GET",
    path: "/api/writtenstatements/statements",
    operationId: "listWrittenStatements",
    inputSchema: StatementsInput,
    handler: async (input: StatementsInput): Promise<StatementsViewModelSearchResult> => {
      const parsed = StatementsInput.parse(input);
      return new WrittenQuestionsClient(options).listWrittenStatements(parsed);
    },
  };
}

export function createGetWrittenStatementByUinTool(
  options: ClientOptions = {}
): McpTool<StatementByUinInput, StatementsViewModelItem> {
  return {
    name: "get_written_statement_by_uin",
    description: "Fetch a single UK Parliament written ministerial statement by its made date and unique identifier number.",
    method: "GET",
    path: "/api/writtenstatements/statements/{date}/{uin}",
    operationId: "getWrittenStatementByUin",
    inputSchema: StatementByUinInput,
    handler: async (input: StatementByUinInput): Promise<StatementsViewModelItem> => {
      const parsed = StatementByUinInput.parse(input);
      return new WrittenQuestionsClient(options).getWrittenStatementByUin(parsed);
    },
  };
}

export function createGetWrittenStatementByIdTool(
  options: ClientOptions = {}
): McpTool<StatementByIdInput, StatementsViewModelSearchResult> {
  return {
    name: "get_written_statement_by_id",
    description: "Fetch a single UK Parliament written ministerial statement by its numeric identifier.",
    method: "GET",
    path: "/api/writtenstatements/statements/{id}",
    operationId: "getWrittenStatementById",
    inputSchema: StatementByIdInput,
    handler: async (input: StatementByIdInput): Promise<StatementsViewModelSearchResult> => {
      const parsed = StatementByIdInput.parse(input);
      return new WrittenQuestionsClient(options).getWrittenStatementById(parsed);
    },
  };
}

type AnyTool = McpTool<unknown, unknown>;

function widen<TInput, TOutput>(tool: McpTool<TInput, TOutput>): AnyTool {
  return tool as unknown as AnyTool;
}

export const MCP_TOOLS: readonly AnyTool[] = [
  widen(createListDailyReportsTool()),
  widen(createListWrittenQuestionsTool()),
  widen(createGetWrittenQuestionByUinTool()),
  widen(createGetWrittenQuestionByIdTool()),
  widen(createListWrittenStatementsTool()),
  widen(createGetWrittenStatementByUinTool()),
  widen(createGetWrittenStatementByIdTool()),
];

export function findTool(name: string): AnyTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
