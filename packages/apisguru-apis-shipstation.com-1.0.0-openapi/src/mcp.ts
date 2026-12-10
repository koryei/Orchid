import { z } from "zod";
import {
  ShipStationClient,
  type ClientOptions,
  type Question,
  type RequestOptions,
} from "./client.js";

export const ListQuestionsInput = z.object({}).strict();

export type ListQuestionsInput = z.infer<typeof ListQuestionsInput>;

export const CreateQuestionInput = z
  .object({
    question: z.string().min(1).describe("The question text to publish."),
    choices: z
      .array(z.string().min(1))
      .min(1)
      .describe("Answer choices offered to voters, at least one entry."),
  })
  .strict();

export type CreateQuestionInput = z.infer<typeof CreateQuestionInput>;

export const ListQuestionsOutput = z.array(z.record(z.unknown()));

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly outputSchema: z.ZodType<TOutput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createListQuestionsTool(
  options: ClientOptions = {}
): McpTool<ListQuestionsInput, Question[]> {
  return {
    name: "list_questions",
    description: "List every poll question published on the ShipStation polls API.",
    method: "GET",
    path: "/questions",
    operationId: "List All Questions",
    inputSchema: ListQuestionsInput,
    outputSchema: z.array(z.unknown()) as unknown as z.ZodType<Question[]>,
    handler: async (input: ListQuestionsInput): Promise<Question[]> => {
      ListQuestionsInput.parse(input);
      const client = new ShipStationClient(options);
      return client.listQuestions();
    },
  };
}

export function createCreateQuestionTool(
  options: ClientOptions = {}
): McpTool<CreateQuestionInput, { question: Question; location: string | null }> {
  return {
    name: "create_question",
    description: "Create a new poll question with a set of answer choices.",
    method: "POST",
    path: "/questions",
    operationId: "Create a New Question",
    inputSchema: CreateQuestionInput,
    outputSchema: z.object({
      question: z.record(z.unknown()),
      location: z.string().nullable(),
    }) as unknown as z.ZodType<{ question: Question; location: string | null }>,
    handler: async (
      input: CreateQuestionInput
    ): Promise<{ question: Question; location: string | null }> => {
      const parsed = CreateQuestionInput.parse(input);
      const client = new ShipStationClient(options);
      return client.createQuestion(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createListQuestionsTool() as unknown as McpTool<unknown, unknown>,
  createCreateQuestionTool() as unknown as McpTool<unknown, unknown>,
];

export async function callTool(
  name: string,
  input: unknown,
  options: ClientOptions = {},
  requestOptions: RequestOptions = {}
): Promise<unknown> {
  if (name === "list_questions") {
    const parsed = ListQuestionsInput.parse(input);
    return new ShipStationClient(options).listQuestions(requestOptions);
  }
  if (name === "create_question") {
    const parsed = CreateQuestionInput.parse(input);
    return new ShipStationClient(options).createQuestion(parsed, requestOptions);
  }
  throw new Error(`Unknown MCP tool: ${name}`);
}

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
