import { z } from "zod";
import { ApiError, OxfordDictionariesClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Oxford Dictionaries API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-oxforddictionaries.com-1.11.0-openapi";
const SERVER_VERSION = "1.11.0";

const unsafeSegment = (value: string): boolean =>
  value.includes("/") || value.includes("\\") || value.includes("..") || /%2e|%2f|%5c/i.test(value);

/** Generic single path segment (language codes, word ids, endpoint names, ...). */
const segmentSchema = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => !unsafeSegment(value), "must not contain path separators or traversal sequences")
  .describe("Path segment, for example en or ace");

/** IANA language code path segment. */
const languageSchema = z
  .string()
  .min(2)
  .max(12)
  .regex(/^[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})?$/, "language must be an IANA code like en or en-gb")
  .describe("IANA language code, for example en");

/** Filter expression path segment, e.g. `grammaticalFeatures=singular,past;lexicalCategory=noun`. */
const filtersSchema = z
  .string()
  .min(1)
  .max(500)
  .refine((value) => !unsafeSegment(value), "must not contain path separators or traversal sequences")
  .describe("Semicolon separated conditions, e.g. grammaticalFeatures=singular,past;lexicalCategory=noun");

const wordIdSchema = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => !unsafeSegment(value), "must not contain path separators or traversal sequences")
  .describe("Entry identifier, case-sensitive, for example ace");

const paginationShape = {
  limit: z.union([z.string(), z.number()]).optional().describe("Maximum number of results"),
  offset: z.union([z.string(), z.number()]).optional().describe("Offset of the first result"),
};

const searchParamsShape = {
  q: z.string().optional().describe("Search string"),
  prefix: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .describe("Return only results starting with the search string"),
  regions: z.string().optional().describe("Region filter such as us or gb"),
  ...paginationShape,
};

const segment = (name: string, schema: z.ZodTypeAny = segmentSchema) =>
  z.object({ [name]: schema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: OxfordDictionariesClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "get_bilingual_domains",
      description:
        "List the domains (subject areas) available for a bilingual language pair, e.g. en to es (GET /domains/{source_domains_language}/{target_domains_language}).",
      method: "GET",
      path: "/domains/{source_domains_language}/{target_domains_language}",
      operationId: "getBilingualDomains",
      inputSchema: z
        .object({
          sourceDomainsLanguage: languageSchema,
          targetDomainsLanguage: languageSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ sourceDomainsLanguage: languageSchema, targetDomainsLanguage: languageSchema }).strict(),
          input,
          (parsed) => client.getBilingualDomains(parsed.sourceDomainsLanguage, parsed.targetDomainsLanguage)
        ),
    },
    {
      name: "get_monolingual_domains",
      description:
        "List the domains (subject areas) available for a monolingual language dataset (GET /domains/{source_language}).",
      method: "GET",
      path: "/domains/{source_language}",
      operationId: "getMonolingualDomains",
      inputSchema: segment("sourceLanguage", languageSchema),
      handler: (input) =>
        run(segment("sourceLanguage", languageSchema), input, (parsed) => client.getMonolingualDomains(parsed.sourceLanguage)),
    },
    {
      name: "get_sentences",
      description:
        "Retrieve corpus sentences showing how a word is used in context; available for English and Spanish (GET /entries/{source_language}/{word_id}/sentences).",
      method: "GET",
      path: "/entries/{source_language}/{word_id}/sentences",
      operationId: "getSentences",
      inputSchema: z.object({ sourceLanguage: languageSchema, wordId: wordIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLanguage: languageSchema, wordId: wordIdSchema }).strict(),
          input,
          (parsed) => client.getSentences(parsed.sourceLanguage, parsed.wordId)
        ),
    },
    {
      name: "get_entry",
      description:
        "Retrieve definitions, pronunciations, examples, grammatical information and origins for a headword (GET /entries/{source_lang}/{word_id}).",
      method: "GET",
      path: "/entries/{source_lang}/{word_id}",
      operationId: "getEntry",
      inputSchema: z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
          input,
          (parsed) => client.getEntry(parsed.sourceLang, parsed.wordId)
        ),
    },
    {
      name: "get_antonyms",
      description: "Retrieve words opposite in meaning to the input word (GET /entries/{source_lang}/{word_id}/antonyms).",
      method: "GET",
      path: "/entries/{source_lang}/{word_id}/antonyms",
      operationId: "getAntonyms",
      inputSchema: z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
          input,
          (parsed) => client.getAntonyms(parsed.sourceLang, parsed.wordId)
        ),
    },
    {
      name: "get_entry_by_region",
      description:
        "Look an English entry up in the GB (Oxford Dictionary of English) or US (New Oxford American Dictionary) dictionary (GET /entries/{source_lang}/{word_id}/regions={region}).",
      method: "GET",
      path: "/entries/{source_lang}/{word_id}/regions={region}",
      operationId: "getEntryByRegion",
      inputSchema: z
        .object({ sourceLang: languageSchema, wordId: wordIdSchema, region: z.enum(["gb", "us"]) })
        .strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema, region: z.enum(["gb", "us"]) }).strict(),
          input,
          (parsed) => client.getEntryByRegion(parsed.sourceLang, parsed.wordId, parsed.region)
        ),
    },
    {
      name: "get_synonyms",
      description: "Retrieve words similar in meaning to the input word (GET /entries/{source_lang}/{word_id}/synonyms).",
      method: "GET",
      path: "/entries/{source_lang}/{word_id}/synonyms",
      operationId: "getSynonyms",
      inputSchema: z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
          input,
          (parsed) => client.getSynonyms(parsed.sourceLang, parsed.wordId)
        ),
    },
    {
      name: "get_synonyms_and_antonyms",
      description:
        "Retrieve both synonyms and antonyms for a word (GET /entries/{source_lang}/{word_id}/synonyms;antonyms).",
      method: "GET",
      path: "/entries/{source_lang}/{word_id}/synonyms;antonyms",
      operationId: "getSynonymsAndAntonyms",
      inputSchema: z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema }).strict(),
          input,
          (parsed) => client.getSynonymsAndAntonyms(parsed.sourceLang, parsed.wordId)
        ),
    },
    {
      name: "get_entry_with_filters",
      description:
        "Retrieve an entry limited to the requested filters, e.g. only definitions or pronunciations (GET /entries/{source_lang}/{word_id}/{filters}).",
      method: "GET",
      path: "/entries/{source_lang}/{word_id}/{filters}",
      operationId: "getEntryWithFilters",
      inputSchema: z.object({ sourceLang: languageSchema, wordId: wordIdSchema, filters: filtersSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema, filters: filtersSchema }).strict(),
          input,
          (parsed) => client.getEntryWithFilters(parsed.sourceLang, parsed.wordId, parsed.filters)
        ),
    },
    {
      name: "get_translations",
      description:
        "Translate a word from one language into another; falls back to a definition when no direct translation exists (GET /entries/{source_translation_language}/{word_id}/translations={target_translation_language}).",
      method: "GET",
      path: "/entries/{source_translation_language}/{word_id}/translations={target_translation_language}",
      operationId: "getTranslations",
      inputSchema: z
        .object({
          sourceTranslationLanguage: languageSchema,
          wordId: wordIdSchema,
          targetTranslationLanguage: languageSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              sourceTranslationLanguage: languageSchema,
              wordId: wordIdSchema,
              targetTranslationLanguage: languageSchema,
            })
            .strict(),
          input,
          (parsed) =>
            client.getTranslations(parsed.sourceTranslationLanguage, parsed.wordId, parsed.targetTranslationLanguage)
        ),
    },
    {
      name: "get_filters",
      description: "List every valid filter usable when constructing API calls (GET /filters).",
      method: "GET",
      path: "/filters",
      operationId: "getFilters",
      inputSchema: z.object({}).strict(),
      handler: (input) => run(z.object({}).strict(), input, () => client.getFilters()),
    },
    {
      name: "get_filters_for_endpoint",
      description:
        "List the valid filters for one endpoint: entries, inflections or translations (GET /filters/{endpoint}).",
      method: "GET",
      path: "/filters/{endpoint}",
      operationId: "getFiltersForEndpoint",
      inputSchema: z.object({ endpoint: z.enum(["entries", "inflections", "translations"]) }).strict(),
      handler: (input) =>
        run(
          z.object({ endpoint: z.enum(["entries", "inflections", "translations"]) }).strict(),
          input,
          (parsed) => client.getFiltersForEndpoint(parsed.endpoint)
        ),
    },
    {
      name: "get_grammatical_features",
      description:
        "List the grammatical features available in a language dataset (GET /grammaticalFeatures/{source_language}).",
      method: "GET",
      path: "/grammaticalFeatures/{source_language}",
      operationId: "getGrammaticalFeatures",
      inputSchema: segment("sourceLanguage", languageSchema),
      handler: (input) =>
        run(segment("sourceLanguage", languageSchema), input, (parsed) =>
          client.getGrammaticalFeatures(parsed.sourceLanguage)
        ),
    },
    {
      name: "get_inflections",
      description:
        "Lemmatron: check that a word exists and retrieve its root form, e.g. swimming returns swim (GET /inflections/{source_lang}/{word_id}/{filters}).",
      method: "GET",
      path: "/inflections/{source_lang}/{word_id}/{filters}",
      operationId: "getInflections",
      inputSchema: z.object({ sourceLang: languageSchema, wordId: wordIdSchema, filters: filtersSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, wordId: wordIdSchema, filters: filtersSchema }).strict(),
          input,
          (parsed) => client.getInflections(parsed.sourceLang, parsed.wordId, parsed.filters)
        ),
    },
    {
      name: "get_languages",
      description:
        "List the monolingual and bilingual language datasets available, optionally filtered by source or target language (GET /languages).",
      method: "GET",
      path: "/languages",
      operationId: "getLanguages",
      inputSchema: z
        .object({ sourceLanguage: languageSchema.optional(), targetLanguage: languageSchema.optional() })
        .strict(),
      handler: (input) =>
        run(
          z.object({ sourceLanguage: languageSchema.optional(), targetLanguage: languageSchema.optional() }).strict(),
          input,
          (parsed) =>
            client.getLanguages({
              ...(parsed.sourceLanguage ? { sourceLanguage: parsed.sourceLanguage } : {}),
              ...(parsed.targetLanguage ? { targetLanguage: parsed.targetLanguage } : {}),
            })
        ),
    },
    {
      name: "get_lexical_categories",
      description: "List the lexical categories available in a language dataset (GET /lexicalcategories/{language}).",
      method: "GET",
      path: "/lexicalcategories/{language}",
      operationId: "getLexicalCategories",
      inputSchema: segment("language", languageSchema),
      handler: (input) =>
        run(segment("language", languageSchema), input, (parsed) => client.getLexicalCategories(parsed.language)),
    },
    {
      name: "get_regions",
      description: "List the regions available in a monolingual dataset (GET /regions/{source_language}).",
      method: "GET",
      path: "/regions/{source_language}",
      operationId: "getRegions",
      inputSchema: segment("sourceLanguage", languageSchema),
      handler: (input) =>
        run(segment("sourceLanguage", languageSchema), input, (parsed) => client.getRegions(parsed.sourceLanguage)),
    },
    {
      name: "get_registers",
      description: "List the registers available in a monolingual dataset (GET /registers/{source_language}).",
      method: "GET",
      path: "/registers/{source_language}",
      operationId: "getRegisters",
      inputSchema: segment("sourceLanguage", languageSchema),
      handler: (input) =>
        run(segment("sourceLanguage", languageSchema), input, (parsed) => client.getRegisters(parsed.sourceLanguage)),
    },
    {
      name: "get_bilingual_registers",
      description:
        "List the registers available for a bilingual dataset (GET /registers/{source_register_language}/{target_register_language}).",
      method: "GET",
      path: "/registers/{source_register_language}/{target_register_language}",
      operationId: "getBilingualRegisters",
      inputSchema: z.object({ sourceRegisterLanguage: languageSchema, targetRegisterLanguage: languageSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceRegisterLanguage: languageSchema, targetRegisterLanguage: languageSchema }).strict(),
          input,
          (parsed) => client.getBilingualRegisters(parsed.sourceRegisterLanguage, parsed.targetRegisterLanguage)
        ),
    },
    {
      name: "search",
      description:
        "Retrieve possible headword matches for a string using headword, fuzzy and lemmatized matching (GET /search/{source_lang}).",
      method: "GET",
      path: "/search/{source_lang}",
      operationId: "search",
      inputSchema: z.object({ sourceLang: languageSchema, ...searchParamsShape }).strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, ...searchParamsShape }).strict(),
          input,
          (parsed) =>
            client.search(parsed.sourceLang, {
              q: parsed.q,
              prefix: parsed.prefix,
              regions: parsed.regions,
              limit: parsed.limit,
              offset: parsed.offset,
            })
        ),
    },
    {
      name: "search_translations",
      description:
        "Find matches in the translation dictionaries for a language pair (GET /search/{source_search_language}/translations={target_search_language}).",
      method: "GET",
      path: "/search/{source_search_language}/translations={target_search_language}",
      operationId: "searchTranslations",
      inputSchema: z
        .object({ sourceSearchLanguage: languageSchema, targetSearchLanguage: languageSchema, ...searchParamsShape })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ sourceSearchLanguage: languageSchema, targetSearchLanguage: languageSchema, ...searchParamsShape })
            .strict(),
          input,
          (parsed) =>
            client.searchTranslations(parsed.sourceSearchLanguage, parsed.targetSearchLanguage, {
              q: parsed.q,
              prefix: parsed.prefix,
              regions: parsed.regions,
              limit: parsed.limit,
              offset: parsed.offset,
            })
        ),
    },
    {
      name: "get_ngram_frequencies",
      description:
        "Retrieve the frequency of ngrams of size 1 to 4 in a corpus, with filtering, collation, sorting and pagination (GET /stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/).",
      method: "GET",
      path: "/stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/",
      operationId: "getNgramFrequencies",
      inputSchema: z
        .object({
          sourceLang: languageSchema,
          corpus: segmentSchema.describe("Corpus name, for example nmc"),
          ngramSize: z.union([z.string().min(1), z.number().int().min(1).max(4)]),
          tokens: z.string().optional(),
          contains: z.string().optional(),
          punctuation: z.enum(["true", "false"]).optional(),
          format: z.enum(["oup", "google"]).optional(),
          minFrequency: z.number().int().optional(),
          maxFrequency: z.number().int().optional(),
          minDocumentFrequency: z.number().int().optional(),
          maxDocumentFrequency: z.number().int().optional(),
          collate: z.string().optional(),
          sort: z.string().optional(),
          offset: z.number().int().min(0).optional(),
          limit: z.number().int().min(1).optional(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            sourceLang: languageSchema,
            corpus: segmentSchema,
            ngramSize: z.union([z.string().min(1), z.number().int().min(1).max(4)]),
            tokens: z.string().optional(),
            contains: z.string().optional(),
            punctuation: z.enum(["true", "false"]).optional(),
            format: z.enum(["oup", "google"]).optional(),
            minFrequency: z.number().int().optional(),
            maxFrequency: z.number().int().optional(),
            minDocumentFrequency: z.number().int().optional(),
            maxDocumentFrequency: z.number().int().optional(),
            collate: z.string().optional(),
            sort: z.string().optional(),
            offset: z.number().int().min(0).optional(),
            limit: z.number().int().min(1).optional(),
          })
          .strict();
        return run(schema, input, (parsed) =>
          client.getNgramFrequencies(parsed.sourceLang, parsed.corpus, parsed.ngramSize, {
            tokens: parsed.tokens,
            contains: parsed.contains,
            punctuation: parsed.punctuation,
            format: parsed.format,
            minFrequency: parsed.minFrequency,
            maxFrequency: parsed.maxFrequency,
            minDocumentFrequency: parsed.minDocumentFrequency,
            maxDocumentFrequency: parsed.maxDocumentFrequency,
            collate: parsed.collate,
            sort: parsed.sort,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        );
      },
    },
    {
      name: "get_word_frequency",
      description:
        "Retrieve the corpus frequency of a word given its wordform, trueCase, lemma or lexical category (GET /stats/frequency/word/{source_lang}/).",
      method: "GET",
      path: "/stats/frequency/word/{source_lang}/",
      operationId: "getWordFrequency",
      inputSchema: z
        .object({
          sourceLang: languageSchema,
          corpus: z.string().optional(),
          wordform: z.string().optional(),
          trueCase: z.string().optional(),
          lemma: z.string().optional(),
          lexicalCategory: z.string().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              sourceLang: languageSchema,
              corpus: z.string().optional(),
              wordform: z.string().optional(),
              trueCase: z.string().optional(),
              lemma: z.string().optional(),
              lexicalCategory: z.string().optional(),
            })
            .strict(),
          input,
          (parsed) =>
            client.getWordFrequency(parsed.sourceLang, {
              corpus: parsed.corpus,
              wordform: parsed.wordform,
              trueCase: parsed.trueCase,
              lemma: parsed.lemma,
              lexicalCategory: parsed.lexicalCategory,
            })
        ),
    },
    {
      name: "get_word_frequencies",
      description:
        "Retrieve a list of frequencies split into the smallest units for one or many words, with sorting, collation and pagination (GET /stats/frequency/words/{source_lang}/).",
      method: "GET",
      path: "/stats/frequency/words/{source_lang}/",
      operationId: "getWordFrequencies",
      inputSchema: z
        .object({
          sourceLang: languageSchema,
          corpus: z.string().optional(),
          wordform: z.string().optional(),
          trueCase: z.string().optional(),
          lemma: z.string().optional(),
          lexicalCategory: z.string().optional(),
          grammaticalFeatures: z.string().optional(),
          sort: z.string().optional(),
          collate: z.string().optional(),
          minFrequency: z.number().int().optional(),
          maxFrequency: z.number().int().optional(),
          minNormalizedFrequency: z.number().optional(),
          maxNormalizedFrequency: z.number().optional(),
          offset: z.number().int().min(0).optional(),
          limit: z.number().int().min(1).optional(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            sourceLang: languageSchema,
            corpus: z.string().optional(),
            wordform: z.string().optional(),
            trueCase: z.string().optional(),
            lemma: z.string().optional(),
            lexicalCategory: z.string().optional(),
            grammaticalFeatures: z.string().optional(),
            sort: z.string().optional(),
            collate: z.string().optional(),
            minFrequency: z.number().int().optional(),
            maxFrequency: z.number().int().optional(),
            minNormalizedFrequency: z.number().optional(),
            maxNormalizedFrequency: z.number().optional(),
            offset: z.number().int().min(0).optional(),
            limit: z.number().int().min(1).optional(),
          })
          .strict();
        return run(schema, input, (parsed) =>
          client.getWordFrequencies(parsed.sourceLang, {
            corpus: parsed.corpus,
            wordform: parsed.wordform,
            trueCase: parsed.trueCase,
            lemma: parsed.lemma,
            lexicalCategory: parsed.lexicalCategory,
            grammaticalFeatures: parsed.grammaticalFeatures,
            sort: parsed.sort,
            collate: parsed.collate,
            minFrequency: parsed.minFrequency,
            maxFrequency: parsed.maxFrequency,
            minNormalizedFrequency: parsed.minNormalizedFrequency,
            maxNormalizedFrequency: parsed.maxNormalizedFrequency,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        );
      },
    },
    {
      name: "get_wordlist_advanced",
      description:
        "List words for a category with advanced options: exclusion filters, word length and prefix matching (GET /wordlist/{source_lang}/{filters_advanced}).",
      method: "GET",
      path: "/wordlist/{source_lang}/{filters_advanced}",
      operationId: "getWordlistAdvanced",
      inputSchema: z
        .object({
          sourceLang: languageSchema,
          filtersAdvanced: filtersSchema,
          exclude: z.string().optional(),
          exclude_senses: z.string().optional(),
          exclude_prime_senses: z.string().optional(),
          word_length: z.string().optional(),
          prefix: z.string().optional(),
          exact: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
          ...paginationShape,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            sourceLang: languageSchema,
            filtersAdvanced: filtersSchema,
            exclude: z.string().optional(),
            exclude_senses: z.string().optional(),
            exclude_prime_senses: z.string().optional(),
            word_length: z.string().optional(),
            prefix: z.string().optional(),
            exact: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
            ...paginationShape,
          })
          .strict();
        return run(schema, input, (parsed) =>
          client.getWordlistAdvanced(parsed.sourceLang, parsed.filtersAdvanced, {
            exclude: parsed.exclude,
            exclude_senses: parsed.exclude_senses,
            exclude_prime_senses: parsed.exclude_prime_senses,
            word_length: parsed.word_length,
            prefix: parsed.prefix,
            exact: parsed.exact,
            limit: parsed.limit,
            offset: parsed.offset,
          })
        );
      },
    },
    {
      name: "get_wordlist_basic",
      description:
        "List the headwords of a category filtered by domain, lexical category, register and/or region (GET /wordlist/{source_lang}/{filters_basic}).",
      method: "GET",
      path: "/wordlist/{source_lang}/{filters_basic}",
      operationId: "getWordlistBasic",
      inputSchema: z
        .object({ sourceLang: languageSchema, filtersBasic: filtersSchema, ...paginationShape })
        .strict(),
      handler: (input) =>
        run(
          z.object({ sourceLang: languageSchema, filtersBasic: filtersSchema, ...paginationShape }).strict(),
          input,
          (parsed) =>
            client.getWordlistBasic(parsed.sourceLang, parsed.filtersBasic, {
              limit: parsed.limit,
              offset: parsed.offset,
            })
        ),
    },
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OxfordDictionariesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OxfordDictionariesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OxfordDictionariesClient());

export type { ClientOptions };
