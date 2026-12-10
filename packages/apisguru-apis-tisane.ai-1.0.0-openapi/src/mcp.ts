import { z } from "zod";
import {
  TisaneClient,
  type ClientOptions,
  type FamilyDetails,
  type HypernymEntry,
  type InflectedForm,
  type WordSense,
} from "./client.js";

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const familyId = z.string().min(1).describe("Numeric identifier of a Tisane family, e.g. 68126.");
const maxLevel = z.string().min(1).describe("Maximum distance from the family, as a decimal number.");
const languageCode = z
  .string()
  .min(1)
  .describe("ISO-639 language code with optional country extension, e.g. en or en-US.");

export const ListHypernymsInput = z
  .object({ family: familyId, maxLevel })
  .strict()
  .describe("Parameters for listing the hypernyms of a family.");

export const ListHyponymsInput = z
  .object({ family: familyId, maxLevel })
  .strict()
  .describe("Parameters for listing the hyponyms of a family.");

export const ListInflectedFormsInput = z
  .object({
    language: languageCode,
    lexeme: z.string().min(1).describe("Lexeme identifier to inspect."),
    family: familyId,
  })
  .strict()
  .describe("Parameters for listing the inflected forms of a lexeme.");

export const GetFamilyDetailsInput = z
  .object({ id: familyId })
  .strict()
  .describe("Parameters for fetching the metadata of a family.");

export const ListWordSensesInput = z
  .object({ language: languageCode, word: z.string().min(1).describe("The word to inspect.") })
  .strict()
  .describe("Parameters for listing every sense of a word.");

export const ListFeatureValuesInput = z
  .object({
    language: languageCode,
    type: z.string().min(1).describe("Feature type: Grammar, Style or Semantics."),
    description: z.string().min(1).describe("Localized feature list name, e.g. entity subtype."),
  })
  .strict()
  .describe("Parameters for listing the values of a feature category.");

export type ListHypernymsInput = z.infer<typeof ListHypernymsInput>;
export type ListHyponymsInput = z.infer<typeof ListHyponymsInput>;
export type ListInflectedFormsInput = z.infer<typeof ListInflectedFormsInput>;
export type GetFamilyDetailsInput = z.infer<typeof GetFamilyDetailsInput>;
export type ListWordSensesInput = z.infer<typeof ListWordSensesInput>;
export type ListFeatureValuesInput = z.infer<typeof ListFeatureValuesInput>;

function clientFor(options: ClientOptions): TisaneClient {
  return new TisaneClient(options);
}

export function createListHypernymsTool(
  options: ClientOptions = {}
): McpTool<ListHypernymsInput, HypernymEntry[]> {
  return {
    name: "list_hypernyms",
    description: "List every hypernym (parent concept) of a Tisane family up to a maximum distance.",
    method: "GET",
    path: "/hypernyms",
    operationId: "listHypernyms",
    inputSchema: ListHypernymsInput,
    handler: async (input) => clientFor(options).listHypernyms(ListHypernymsInput.parse(input)),
  };
}

export function createListHyponymsTool(options: ClientOptions = {}): McpTool<ListHyponymsInput, string> {
  return {
    name: "list_hyponyms",
    description: "List every hyponym (child concept) of a Tisane family up to a maximum distance.",
    method: "GET",
    path: "/hyponyms",
    operationId: "listHyponyms",
    inputSchema: ListHyponymsInput,
    handler: async (input) => clientFor(options).listHyponyms(ListHyponymsInput.parse(input)),
  };
}

export function createListInflectedFormsTool(
  options: ClientOptions = {}
): McpTool<ListInflectedFormsInput, InflectedForm[]> {
  return {
    name: "list_inflected_forms",
    description: "List the inflected forms of a lexeme with their grammatical features.",
    method: "GET",
    path: "/inflections",
    operationId: "listInflectedForms",
    inputSchema: ListInflectedFormsInput,
    handler: async (input) => clientFor(options).listInflectedForms(ListInflectedFormsInput.parse(input)),
  };
}

export function createGetFamilyDetailsTool(
  options: ClientOptions = {}
): McpTool<GetFamilyDetailsInput, FamilyDetails> {
  return {
    name: "get_family_details",
    description: "Fetch the definition, hypernyms and external identifiers of a Tisane family.",
    method: "GET",
    path: "/lm/family",
    operationId: "getFamilyDetails",
    inputSchema: GetFamilyDetailsInput,
    handler: async (input) => clientFor(options).getFamilyDetails(GetFamilyDetailsInput.parse(input)),
  };
}

export function createListWordSensesTool(
  options: ClientOptions = {}
): McpTool<ListWordSensesInput, WordSense[]> {
  return {
    name: "list_word_senses",
    description: "List every sense of a word together with its families and features.",
    method: "GET",
    path: "/senses",
    operationId: "listWordSenses",
    inputSchema: ListWordSensesInput,
    handler: async (input) => clientFor(options).listWordSenses(ListWordSensesInput.parse(input)),
  };
}

export function createListFeatureValuesTool(
  options: ClientOptions = {}
): McpTool<ListFeatureValuesInput, string[]> {
  return {
    name: "list_feature_values",
    description: "List the values of a feature category such as entity subtypes or abuse tags.",
    method: "GET",
    path: "/values",
    operationId: "listFeatureValues",
    inputSchema: ListFeatureValuesInput,
    handler: async (input) => clientFor(options).listFeatureValues(ListFeatureValuesInput.parse(input)),
  };
}

export const MCP_TOOLS = [
  createListHypernymsTool(),
  createListHyponymsTool(),
  createListInflectedFormsTool(),
  createGetFamilyDetailsTool(),
  createListWordSensesTool(),
  createListFeatureValuesTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function createTools(options: ClientOptions): McpToolEntry[] {
  return [
    createListHypernymsTool(options),
    createListHyponymsTool(options),
    createListInflectedFormsTool(options),
    createGetFamilyDetailsTool(options),
    createListWordSensesTool(options),
    createListFeatureValuesTool(options),
  ];
}
