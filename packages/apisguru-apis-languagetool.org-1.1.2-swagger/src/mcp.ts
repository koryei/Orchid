import { z } from "zod";
import {
  LanguageToolClient,
  type AddWordResult,
  type CheckResult,
  type ClientOptions,
  type DeleteWordResult,
  type SupportedLanguage,
  type WordsResult,
} from "./client.js";

export const CheckTextInput = z
  .object({
    language: z
      .string()
      .min(1)
      .describe("Language code like en-US, de-DE, fr, or auto to guess the language automatically."),
    text: z.string().min(1).optional().describe("The plain text to be checked. This or data is required."),
    data: z
      .string()
      .min(1)
      .optional()
      .describe("Markup-aware JSON document describing text and markup. This or text is required."),
    username: z.string().min(1).optional().describe("Username for Premium API access."),
    apiKey: z.string().min(1).optional().describe("API key for Premium API access."),
    dicts: z.string().min(1).optional().describe("Comma-separated list of dictionaries to include words from."),
    motherTongue: z.string().min(1).optional().describe("Language code of the user's native language."),
    preferredVariants: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated preferred language variants used with language=auto, e.g. en-GB,de-AT."),
    enabledRules: z.string().min(1).optional().describe("Comma-separated rule IDs to enable."),
    disabledRules: z.string().min(1).optional().describe("Comma-separated rule IDs to disable."),
    enabledCategories: z.string().min(1).optional().describe("Comma-separated category IDs to enable."),
    disabledCategories: z.string().min(1).optional().describe("Comma-separated category IDs to disable."),
    enabledOnly: z
      .boolean()
      .optional()
      .describe("When true, only rules and categories named by enabledRules/enabledCategories are active."),
    level: z
      .enum(["default", "picky"])
      .optional()
      .describe("Set to picky to activate additional rules useful for formal text."),
  })
  .strict();

export const ListLanguagesInput = z.object({}).strict();

export const ListWordsInput = z
  .object({
    username: z.string().min(1).describe("Your username as used to log in at languagetool.org."),
    apiKey: z.string().min(1).describe("Your LanguageTool API key."),
    offset: z.number().int().min(0).optional().describe("Offset of where to start in the list of words. Defaults to 0."),
    limit: z.number().int().min(1).optional().describe("Maximum number of words to return. Defaults to 10."),
    dicts: z.string().min(1).optional().describe("Comma-separated list of dictionaries to include words from."),
  })
  .strict();

export const AddWordInput = z
  .object({
    word: z.string().min(1).describe("The word to add. Must not be a phrase, i.e. cannot contain white space."),
    username: z.string().min(1).describe("Your username as used to log in at languagetool.org."),
    apiKey: z.string().min(1).describe("Your LanguageTool API key."),
    dict: z
      .string()
      .min(1)
      .optional()
      .describe("Name of the dictionary to add the word to; created when it does not exist."),
  })
  .strict();

export const DeleteWordInput = z
  .object({
    word: z.string().min(1).describe("The word to remove."),
    username: z.string().min(1).describe("Your username as used to log in at languagetool.org."),
    apiKey: z.string().min(1).describe("Your LanguageTool API key."),
    dict: z
      .string()
      .min(1)
      .optional()
      .describe("Name of the dictionary to remove the word from; deleted when empty afterwards."),
  })
  .strict();

export type CheckTextInput = z.infer<typeof CheckTextInput>;
export type ListLanguagesInput = z.infer<typeof ListLanguagesInput>;
export type ListWordsInput = z.infer<typeof ListWordsInput>;
export type AddWordInput = z.infer<typeof AddWordInput>;
export type DeleteWordInput = z.infer<typeof DeleteWordInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type AnyMcpTool =
  | McpTool<CheckTextInput, CheckResult>
  | McpTool<ListLanguagesInput, SupportedLanguage[]>
  | McpTool<ListWordsInput, WordsResult>
  | McpTool<AddWordInput, AddWordResult>
  | McpTool<DeleteWordInput, DeleteWordResult>;

export function createCheckTextTool(options: ClientOptions = {}): McpTool<CheckTextInput, CheckResult> {
  return {
    name: "check_text",
    description:
      "Check a text for grammar, style and spelling issues, returning matches with offsets, messages and suggested replacements.",
    method: "POST",
    path: "/check",
    operationId: "checkText",
    inputSchema: CheckTextInput,
    handler: async (input: CheckTextInput): Promise<CheckResult> => {
      const parsed = CheckTextInput.parse(input);
      return new LanguageToolClient(options).checkText(parsed);
    },
  };
}

export function createListLanguagesTool(
  options: ClientOptions = {}
): McpTool<ListLanguagesInput, SupportedLanguage[]> {
  return {
    name: "list_languages",
    description: "Get the list of languages supported by LanguageTool with their short, long and display codes.",
    method: "GET",
    path: "/languages",
    operationId: "listLanguages",
    inputSchema: ListLanguagesInput,
    handler: async (input: ListLanguagesInput): Promise<SupportedLanguage[]> => {
      ListLanguagesInput.parse(input);
      return new LanguageToolClient(options).listLanguages();
    },
  };
}

export function createListWordsTool(options: ClientOptions = {}): McpTool<ListWordsInput, WordsResult> {
  return {
    name: "list_words",
    description: "List words in the user's personal dictionaries, paginated with offset and limit.",
    method: "GET",
    path: "/words",
    operationId: "listWords",
    inputSchema: ListWordsInput,
    handler: async (input: ListWordsInput): Promise<WordsResult> => {
      const parsed = ListWordsInput.parse(input);
      return new LanguageToolClient(options).listWords(parsed);
    },
  };
}

export function createAddWordTool(options: ClientOptions = {}): McpTool<AddWordInput, AddWordResult> {
  return {
    name: "add_word",
    description: "Add a single word to one of the user's personal dictionaries.",
    method: "POST",
    path: "/words/add",
    operationId: "addWord",
    inputSchema: AddWordInput,
    handler: async (input: AddWordInput): Promise<AddWordResult> => {
      const parsed = AddWordInput.parse(input);
      return new LanguageToolClient(options).addWord(parsed);
    },
  };
}

export function createDeleteWordTool(options: ClientOptions = {}): McpTool<DeleteWordInput, DeleteWordResult> {
  return {
    name: "delete_word",
    description: "Remove a single word from one of the user's personal dictionaries.",
    method: "POST",
    path: "/words/delete",
    operationId: "deleteWord",
    inputSchema: DeleteWordInput,
    handler: async (input: DeleteWordInput): Promise<DeleteWordResult> => {
      const parsed = DeleteWordInput.parse(input);
      return new LanguageToolClient(options).deleteWord(parsed);
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createCheckTextTool(),
  createListLanguagesTool(),
  createListWordsTool(),
  createAddWordTool(),
  createDeleteWordTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
