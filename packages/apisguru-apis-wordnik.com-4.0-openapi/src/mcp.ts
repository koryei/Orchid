import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AudioFile,
  type Bigram,
  type Definition,
  type DefinitionSearchResults,
  type Example,
  type ExampleSearchResults,
  type FrequencySummary,
  type Related,
  type Syllable,
  type TextPron,
  type WordObject,
  type WordOfTheDay,
  type WordSearchResults,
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

/** Semantic MCP server exposing every operation of the Wordnik API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wordnik.com-4.0-openapi";
const SERVER_VERSION = "4.0.0";

const flag = z.enum(["true", "false"]);

const word = z.string().min(1).describe("Word to look up");

const sourceDictionary = z.enum(["ahd-5", "century", "cmu", "macmillan", "wiktionary", "webster", "wordnet"]);

const sortBy = z.enum(["alpha", "count"]);

const sortOrder = z.enum(["asc", "desc"]);

const audioSchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    limit: z.number().int().positive().max(500).optional().describe("Maximum number of results"),
  })
  .strict();

const definitionsSchema = z
  .object({
    word,
    limit: z.number().int().positive().max(500).optional().describe("Maximum number of results"),
    partOfSpeech: z.string().min(1).optional().describe("CSV list of part-of-speech types"),
    includeRelated: flag.optional().describe("Return related words with definitions"),
    sourceDictionaries: z
      .array(z.enum(["all", "ahd-5", "century", "wiktionary", "webster", "wordnet"]))
      .min(1)
      .optional()
      .describe("Source dictionaries to search, in priority order"),
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    includeTags: flag.optional().describe("Return a closed set of XML tags in the response"),
  })
  .strict();

const etymologiesSchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
  })
  .strict();

const examplesSchema = z
  .object({
    word,
    includeDuplicates: flag.optional().describe("Show duplicate examples from different sources"),
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    skip: z.number().int().min(0).optional().describe("Results to skip"),
    limit: z.number().int().positive().max(500).optional().describe("Maximum number of results"),
  })
  .strict();

const frequencySchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    startYear: z.number().int().min(1500).max(2100).optional().describe("Starting year"),
    endYear: z.number().int().min(1500).max(2100).optional().describe("Ending year"),
  })
  .strict();

const hyphenationSchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    sourceDictionary: z
      .enum(["ahd-5", "century", "wiktionary", "webster", "wordnet"])
      .optional()
      .describe("Single dictionary to read syllables from"),
    limit: z.number().int().positive().max(500).optional().describe("Maximum number of results"),
  })
  .strict();

const phrasesSchema = z
  .object({
    word,
    limit: z.number().int().positive().max(500).optional().describe("Maximum number of results"),
    wlmi: z.number().int().min(0).optional().describe("Minimum weighted mutual information"),
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
  })
  .strict();

const pronunciationsSchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    sourceDictionary: sourceDictionary.optional().describe("Single dictionary to read pronunciations from"),
    typeFormat: z
      .enum(["ahd-5", "arpabet", "gcide-diacritical", "IPA"])
      .optional()
      .describe("Text pronunciation format"),
    limit: z.number().int().positive().max(500).optional().describe("Maximum number of results"),
  })
  .strict();

const relatedWordsSchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
    relationshipTypes: z
      .enum([
        "synonym",
        "antonym",
        "variant",
        "equivalent",
        "cross-reference",
        "related-word",
        "rhyme",
        "form",
        "etymologically-related-term",
        "hypernym",
        "hyponym",
        "inflected-form",
        "primary",
        "same-context",
        "verb-form",
        "verb-stem",
        "has_topic",
      ])
      .optional()
      .describe("Relationship type to restrict results to"),
    limitPerRelationshipType: z
      .number()
      .int()
      .positive()
      .max(500)
      .optional()
      .describe("Maximum results per relationship type"),
  })
  .strict();

const scrabbleScoreSchema = z.object({ word }).strict();

const topExampleSchema = z
  .object({
    word,
    useCanonical: flag.optional().describe("Resolve to the canonical word root when true"),
  })
  .strict();

const randomWordFields = {
  hasDictionaryDef: flag.optional().describe("Only return words with dictionary definitions"),
  includePartOfSpeech: z.string().min(1).optional().describe("CSV part-of-speech values to include"),
  excludePartOfSpeech: z.string().min(1).optional().describe("CSV part-of-speech values to exclude"),
  minCorpusCount: z.number().int().optional().describe("Minimum corpus frequency"),
  maxCorpusCount: z.number().int().optional().describe("Maximum corpus frequency"),
  minDictionaryCount: z.number().int().optional().describe("Minimum dictionary count"),
  maxDictionaryCount: z.number().int().optional().describe("Maximum dictionary count"),
  minLength: z.number().int().min(1).optional().describe("Minimum word length"),
  maxLength: z.number().int().optional().describe("Maximum word length"),
};

const randomWordSchema = z.object(randomWordFields).strict();

const randomWordsSchema = z
  .object({
    ...randomWordFields,
    sortBy: sortBy.optional().describe("Attribute to sort by"),
    sortOrder: sortOrder.optional().describe("Sort direction"),
    limit: z.number().int().positive().max(100).optional().describe("Maximum number of results"),
  })
  .strict();

const reverseDictionarySchema = z
  .object({
    query: z.string().min(1).describe("Search term describing the wanted meaning"),
    findSenseForWord: z.string().min(1).optional().describe("Restrict words and find closest sense"),
    includeSourceDictionaries: z.string().min(1).optional().describe("Comma-delimited source dictionaries to include"),
    excludeSourceDictionaries: z.string().min(1).optional().describe("Comma-delimited source dictionaries to exclude"),
    includePartOfSpeech: z.string().min(1).optional().describe("Comma-delimited parts of speech to include"),
    excludePartOfSpeech: z.string().min(1).optional().describe("Comma-delimited parts of speech to exclude"),
    minCorpusCount: z.number().int().optional().describe("Minimum corpus frequency"),
    maxCorpusCount: z.number().int().optional().describe("Maximum corpus frequency"),
    minLength: z.number().int().min(1).optional().describe("Minimum word length"),
    maxLength: z.number().int().optional().describe("Maximum word length"),
    expandTerms: z.string().min(1).optional().describe("Expand terms before searching"),
    includeTags: flag.optional().describe("Return a closed set of XML tags in the response"),
    sortBy: sortBy.optional().describe("Attribute to sort by"),
    sortOrder: sortOrder.optional().describe("Sort direction"),
    skip: z.string().optional().describe("Results to skip"),
    limit: z.number().int().positive().max(100).optional().describe("Maximum number of results"),
  })
  .strict();

const searchWordsSchema = z
  .object({
    query: z.string().min(1).describe("Search query"),
    allowRegex: flag.optional().describe("Treat the query as a regular expression"),
    caseSensitive: flag.optional().describe("Search case sensitively"),
    includePartOfSpeech: z.string().min(1).optional().describe("Comma-delimited parts of speech to include"),
    excludePartOfSpeech: z.string().min(1).optional().describe("Comma-delimited parts of speech to exclude"),
    minCorpusCount: z.number().int().optional().describe("Minimum corpus frequency"),
    maxCorpusCount: z.number().int().optional().describe("Maximum corpus frequency"),
    minDictionaryCount: z.number().int().optional().describe("Minimum dictionary entries"),
    maxDictionaryCount: z.number().int().optional().describe("Maximum dictionary definitions"),
    minLength: z.number().int().min(1).optional().describe("Minimum word length"),
    maxLength: z.number().int().optional().describe("Maximum word length"),
    skip: z.number().int().min(0).optional().describe("Results to skip"),
    limit: z.number().int().positive().max(100).optional().describe("Maximum number of results"),
  })
  .strict();

const wordOfTheDaySchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Fetch by date in yyyy-MM-dd"),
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
      name: "get_audio",
      description: "Fetch audio pronunciation metadata for a word from GET /word.json/{word}/audio.",
      method: "GET",
      path: "/word.json/{word}/audio",
      operationId: "getAudio",
      inputSchema: audioSchema,
      handler: (input) =>
        run(audioSchema, input, async (parsed): Promise<AudioFile[]> =>
          client.getAudio({ word: parsed.word, useCanonical: parsed.useCanonical, limit: parsed.limit })
        ),
    },
    {
      name: "get_definitions",
      description: "Return dictionary definitions for a word from GET /word.json/{word}/definitions.",
      method: "GET",
      path: "/word.json/{word}/definitions",
      operationId: "getDefinitions",
      inputSchema: definitionsSchema,
      handler: (input) =>
        run(definitionsSchema, input, async (parsed): Promise<Definition[]> =>
          client.getDefinitions({
            word: parsed.word,
            limit: parsed.limit,
            partOfSpeech: parsed.partOfSpeech as DefinitionsParamsPartOfSpeech,
            includeRelated: parsed.includeRelated,
            sourceDictionaries: parsed.sourceDictionaries,
            useCanonical: parsed.useCanonical,
            includeTags: parsed.includeTags,
          })
        ),
    },
    {
      name: "get_etymologies",
      description: "Fetch etymology data for a word from GET /word.json/{word}/etymologies.",
      method: "GET",
      path: "/word.json/{word}/etymologies",
      operationId: "getEtymologies",
      inputSchema: etymologiesSchema,
      handler: (input) =>
        run(etymologiesSchema, input, async (parsed): Promise<string[]> =>
          client.getEtymologies({ word: parsed.word, useCanonical: parsed.useCanonical })
        ),
    },
    {
      name: "get_examples",
      description: "Return usage examples for a word from GET /word.json/{word}/examples.",
      method: "GET",
      path: "/word.json/{word}/examples",
      operationId: "getExamples",
      inputSchema: examplesSchema,
      handler: (input) =>
        run(examplesSchema, input, async (parsed): Promise<ExampleSearchResults> =>
          client.getExamples({
            word: parsed.word,
            includeDuplicates: parsed.includeDuplicates,
            useCanonical: parsed.useCanonical,
            skip: parsed.skip,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_word_frequency",
      description: "Return word usage frequency over time from GET /word.json/{word}/frequency.",
      method: "GET",
      path: "/word.json/{word}/frequency",
      operationId: "getWordFrequency",
      inputSchema: frequencySchema,
      handler: (input) =>
        run(frequencySchema, input, async (parsed): Promise<FrequencySummary> =>
          client.getWordFrequency({
            word: parsed.word,
            useCanonical: parsed.useCanonical,
            startYear: parsed.startYear,
            endYear: parsed.endYear,
          })
        ),
    },
    {
      name: "get_hyphenation",
      description: "Return syllable/hyphenation information for a word from GET /word.json/{word}/hyphenation.",
      method: "GET",
      path: "/word.json/{word}/hyphenation",
      operationId: "getHyphenation",
      inputSchema: hyphenationSchema,
      handler: (input) =>
        run(hyphenationSchema, input, async (parsed): Promise<Syllable[]> =>
          client.getHyphenation({
            word: parsed.word,
            useCanonical: parsed.useCanonical,
            sourceDictionary: parsed.sourceDictionary,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_phrases",
      description: "Fetch bi-gram phrases for a word from GET /word.json/{word}/phrases.",
      method: "GET",
      path: "/word.json/{word}/phrases",
      operationId: "getPhrases",
      inputSchema: phrasesSchema,
      handler: (input) =>
        run(phrasesSchema, input, async (parsed): Promise<Bigram[]> =>
          client.getPhrases({
            word: parsed.word,
            limit: parsed.limit,
            wlmi: parsed.wlmi,
            useCanonical: parsed.useCanonical,
          })
        ),
    },
    {
      name: "get_text_pronunciations",
      description: "Return text pronunciations for a word from GET /word.json/{word}/pronunciations.",
      method: "GET",
      path: "/word.json/{word}/pronunciations",
      operationId: "getTextPronunciations",
      inputSchema: pronunciationsSchema,
      handler: (input) =>
        run(pronunciationsSchema, input, async (parsed): Promise<TextPron[]> =>
          client.getTextPronunciations({
            word: parsed.word,
            useCanonical: parsed.useCanonical,
            sourceDictionary: parsed.sourceDictionary,
            typeFormat: parsed.typeFormat,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_related_words",
      description: "Return word-graph relationships for a word from GET /word.json/{word}/relatedWords.",
      method: "GET",
      path: "/word.json/{word}/relatedWords",
      operationId: "getRelatedWords",
      inputSchema: relatedWordsSchema,
      handler: (input) =>
        run(relatedWordsSchema, input, async (parsed): Promise<Related[]> =>
          client.getRelatedWords({
            word: parsed.word,
            useCanonical: parsed.useCanonical,
            relationshipTypes: parsed.relationshipTypes,
            limitPerRelationshipType: parsed.limitPerRelationshipType,
          })
        ),
    },
    {
      name: "get_scrabble_score",
      description: "Return the Scrabble score for a word from GET /word.json/{word}/scrabbleScore.",
      method: "GET",
      path: "/word.json/{word}/scrabbleScore",
      operationId: "getScrabbleScore",
      inputSchema: scrabbleScoreSchema,
      handler: (input) =>
        run(scrabbleScoreSchema, input, async (parsed): Promise<number> =>
          client.getScrabbleScore({ word: parsed.word })
        ),
    },
    {
      name: "get_top_example",
      description: "Return the top example sentence for a word from GET /word.json/{word}/topExample.",
      method: "GET",
      path: "/word.json/{word}/topExample",
      operationId: "getTopExample",
      inputSchema: topExampleSchema,
      handler: (input) =>
        run(topExampleSchema, input, async (parsed): Promise<Example> =>
          client.getTopExample({ word: parsed.word, useCanonical: parsed.useCanonical })
        ),
    },
    {
      name: "get_random_word",
      description: "Return a single random WordObject from GET /words.json/randomWord.",
      method: "GET",
      path: "/words.json/randomWord",
      operationId: "getRandomWord",
      inputSchema: randomWordSchema,
      handler: (input) =>
        run(randomWordSchema, input, async (parsed): Promise<WordObject> => client.getRandomWord(parsed)),
    },
    {
      name: "get_random_words",
      description: "Return an array of random WordObjects from GET /words.json/randomWords.",
      method: "GET",
      path: "/words.json/randomWords",
      operationId: "getRandomWords",
      inputSchema: randomWordsSchema,
      handler: (input) =>
        run(randomWordsSchema, input, async (parsed): Promise<WordObject[]> => client.getRandomWords(parsed)),
    },
    {
      name: "reverse_dictionary",
      description: "Search words by meaning from GET /words.json/reverseDictionary.",
      method: "GET",
      path: "/words.json/reverseDictionary",
      operationId: "reverseDictionary",
      inputSchema: reverseDictionarySchema,
      handler: (input) =>
        run(reverseDictionarySchema, input, async (parsed): Promise<DefinitionSearchResults> =>
          client.reverseDictionary(parsed)
        ),
    },
    {
      name: "search_words",
      description: "Search the word index from GET /words.json/search/{query}.",
      method: "GET",
      path: "/words.json/search/{query}",
      operationId: "searchWords",
      inputSchema: searchWordsSchema,
      handler: (input) =>
        run(searchWordsSchema, input, async (parsed): Promise<WordSearchResults> =>
          client.searchWords(parsed)
        ),
    },
    {
      name: "get_word_of_the_day",
      description: "Return the Wordnik word of the day from GET /words.json/wordOfTheDay.",
      method: "GET",
      path: "/words.json/wordOfTheDay",
      operationId: "getWordOfTheDay",
      inputSchema: wordOfTheDaySchema,
      handler: (input) =>
        run(wordOfTheDaySchema, input, async (parsed): Promise<WordOfTheDay> =>
          client.getWordOfTheDay({ date: parsed.date })
        ),
    },
  ];
}

/** Part-of-speech union accepted by the definitions SDK method. */
type DefinitionsParamsPartOfSpeech = Parameters<OrchidClient["getDefinitions"]>[0]["partOfSpeech"];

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
