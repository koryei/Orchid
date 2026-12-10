import { z } from "zod";
import {
  SemanticClient,
  type ClientOptions,
  type ConceptListResponse,
  type ConceptRelationListResponse,
} from "./client.js";

const ConceptTypeSchema = z
  .enum(["nytd_geo", "nytd_per", "nytd_org", "nytd_des"])
  .describe("Concept type: geography, person, organization or descriptor.");

const ConceptFieldsSchema = z
  .enum([
    "all",
    "pages",
    "ticker_symbol",
    "links",
    "taxonomy",
    "combinations",
    "geocodes",
    "article_list",
    "scope_notes",
    "search_api_query",
  ])
  .optional()
  .describe(
    "Either all or a comma-separated list of optional fields: pages, ticker_symbol, links, taxonomy, combinations, geocodes, article_list, scope_notes, search_api_query."
  );

const ApiKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("New York Times API key. Falls back to the key configured on the client.");

export const ConceptByNameInput = z
  .object({
    conceptType: ConceptTypeSchema,
    specificConcept: z
      .string()
      .min(1)
      .describe("Concept name placed in the path immediately before .json, for example Baseball."),
    query: z
      .string()
      .min(1)
      .describe("Search term string that precedes the concept in a search query."),
    fields: ConceptFieldsSchema,
    apiKey: ApiKeySchema,
  })
  .strict();

export type ConceptByNameInput = z.infer<typeof ConceptByNameInput>;

export const SearchConceptsInput = z
  .object({
    query: z.string().min(1).describe("Search term string used to look up matching concepts."),
    offset: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "Index offset into the alphabetically sorted concept list. Returns up to 10 concepts."
      ),
    fields: ConceptFieldsSchema,
    apiKey: ApiKeySchema,
  })
  .strict();

export type SearchConceptsInput = z.infer<typeof SearchConceptsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createConceptByNameTool(
  options: ClientOptions = {}
): McpTool<ConceptByNameInput, ConceptListResponse> {
  return {
    name: "get_concept_by_name",
    description:
      "Fetch a New York Times controlled-vocabulary concept by concept type and specific concept name, optionally expanding pages, links, taxonomy, combinations, geocodes, article lists, scope notes and search API queries.",
    method: "GET",
    path: "/name/{concept-type}/{specific-concept}.json",
    operationId: "get_concept_by_name",
    inputSchema: ConceptByNameInput,
    handler: async (input: ConceptByNameInput): Promise<ConceptListResponse> => {
      const parsed = ConceptByNameInput.parse(input);
      const client = new SemanticClient(options);
      return client.getConceptByName(
        {
          conceptType: parsed.conceptType,
          specificConcept: parsed.specificConcept,
          query: parsed.query,
          fields: parsed.fields,
        },
        parsed.apiKey
      );
    },
  };
}

export function createSearchConceptsTool(
  options: ClientOptions = {}
): McpTool<SearchConceptsInput, ConceptRelationListResponse> {
  return {
    name: "search_concepts",
    description:
      "Search the New York Times controlled vocabulary used as Times Tags and Times Topics metadata, returning up to 10 concept relations per page with optional pagination and expanded fields.",
    method: "GET",
    path: "/search.json",
    operationId: "search_concepts",
    inputSchema: SearchConceptsInput,
    handler: async (input: SearchConceptsInput): Promise<ConceptRelationListResponse> => {
      const parsed = SearchConceptsInput.parse(input);
      const client = new SemanticClient(options);
      return client.searchConcepts(
        { query: parsed.query, offset: parsed.offset, fields: parsed.fields },
        parsed.apiKey
      );
    },
  };
}

export type AnyMcpTool =
  | McpTool<ConceptByNameInput, ConceptListResponse>
  | McpTool<SearchConceptsInput, ConceptRelationListResponse>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createConceptByNameTool(),
  createSearchConceptsTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
