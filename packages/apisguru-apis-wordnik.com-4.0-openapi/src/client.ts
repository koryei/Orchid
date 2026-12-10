/**
 * Zero-dependency TypeScript SDK for the Wordnik API
 * (`apisguru-apis-wordnik.com-4.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/word.json/{word}/audio", operationId: "getAudio" },
  { method: "GET", path: "/word.json/{word}/definitions", operationId: "getDefinitions" },
  { method: "GET", path: "/word.json/{word}/etymologies", operationId: "getEtymologies" },
  { method: "GET", path: "/word.json/{word}/examples", operationId: "getExamples" },
  { method: "GET", path: "/word.json/{word}/frequency", operationId: "getWordFrequency" },
  { method: "GET", path: "/word.json/{word}/hyphenation", operationId: "getHyphenation" },
  { method: "GET", path: "/word.json/{word}/phrases", operationId: "getPhrases" },
  { method: "GET", path: "/word.json/{word}/pronunciations", operationId: "getTextPronunciations" },
  { method: "GET", path: "/word.json/{word}/relatedWords", operationId: "getRelatedWords" },
  { method: "GET", path: "/word.json/{word}/scrabbleScore", operationId: "getScrabbleScore" },
  { method: "GET", path: "/word.json/{word}/topExample", operationId: "getTopExample" },
  { method: "GET", path: "/words.json/randomWord", operationId: "getRandomWord" },
  { method: "GET", path: "/words.json/randomWords", operationId: "getRandomWords" },
  { method: "GET", path: "/words.json/reverseDictionary", operationId: "reverseDictionary" },
  { method: "GET", path: "/words.json/search/{query}", operationId: "searchWords" },
  { method: "GET", path: "/words.json/wordOfTheDay", operationId: "getWordOfTheDay" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string map accepted by the internal request helper. */
export type QueryRecord = Record<string, QueryValue>;

/** `"true"` / `"false"` flags used across the Wordnik API. */
export type BooleanFlag = "true" | "false";

/** Anything decoded from a JSON response object. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Audio metadata for a word. */
export interface AudioFile extends JsonObject {
  readonly id?: number;
  readonly word?: string;
  readonly fileUrl?: string;
  readonly audioType?: string;
  readonly duration?: number;
}

/** A dictionary definition. */
export interface Definition extends JsonObject {
  readonly word?: string;
  readonly text?: string;
  readonly partOfSpeech?: string;
  readonly sourceDictionary?: string;
  readonly score?: number;
}

/** One hyphenation syllable. */
export interface Syllable extends JsonObject {
  readonly seq?: number;
  readonly text?: string;
  readonly type?: string;
}

/** A text pronunciation entry. */
export interface TextPron extends JsonObject {
  readonly seq?: number;
  readonly raw?: string;
  readonly rawType?: string;
}

/** A bi-gram phrase with mutual-information scores. */
export interface Bigram extends JsonObject {
  readonly gram1?: string;
  readonly gram2?: string;
  readonly count?: number;
  readonly mi?: number;
  readonly wlmi?: number;
}

/** A word-graph relationship entry. */
export interface Related extends JsonObject {
  readonly relationshipType?: string;
  readonly words?: readonly string[];
}

/** An example sentence for a word. */
export interface Example extends JsonObject {
  readonly id?: number;
  readonly word?: string;
  readonly text?: string;
  readonly title?: string;
  readonly url?: string;
}

/** Word usage frequency over time. */
export interface FrequencySummary extends JsonObject {
  readonly word?: string;
  readonly totalCount?: number;
  readonly frequencyString?: string;
}

/** A word with its canonical form. */
export interface WordObject extends JsonObject {
  readonly id?: number;
  readonly word?: string;
  readonly canonicalForm?: string;
  readonly vulgar?: string;
}

/** Search result entry. */
export interface WordSearchResult extends JsonObject {
  readonly word?: string;
  readonly count?: number;
  readonly lexicality?: number;
}

/** Search result envelope. */
export interface WordSearchResults extends JsonObject {
  readonly totalResults?: number;
  readonly searchResults?: readonly WordSearchResult[];
}

/** Reverse-dictionary result envelope. */
export interface DefinitionSearchResults extends JsonObject {
  readonly totalResults?: number;
  readonly results?: readonly Definition[];
}

/** Example search envelope. */
export interface ExampleSearchResults extends JsonObject {
  readonly examples?: readonly Example[];
  readonly facets?: readonly JsonObject[];
}

/** Word of the day entry. */
export interface WordOfTheDay extends JsonObject {
  readonly id?: number;
  readonly word?: string;
  readonly publishDate?: string;
  readonly definitions?: readonly JsonObject[];
}

/** Parameters shared by every word-scoped operation. */
export interface WordParams {
  readonly word: string;
}

/** Parameters of `GET /word.json/{word}/audio`. */
export interface AudioParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
  readonly limit?: number;
}

/** Part-of-speech values accepted by Wordnik. */
export type PartOfSpeechValue =
  | "noun"
  | "adjective"
  | "verb"
  | "adverb"
  | "interjection"
  | "pronoun"
  | "preposition"
  | "abbreviation"
  | "affix"
  | "article"
  | "auxiliary-verb"
  | "conjunction"
  | "definite-article"
  | "family-name"
  | "given-name"
  | "idiom"
  | "imperative"
  | "noun-plural"
  | "noun-posessive"
  | "past-participle"
  | "phrasal-prefix"
  | "proper-noun"
  | "proper-noun-plural"
  | "proper-noun-posessive"
  | "suffix"
  | "verb-intransitive"
  | "verb-transitive";

/** Source dictionaries accepted by Wordnik. */
export type SourceDictionary =
  | "all"
  | "ahd-5"
  | "century"
  | "wiktionary"
  | "webster"
  | "wordnet";

/** Parameters of `GET /word.json/{word}/definitions`. */
export interface DefinitionsParams extends WordParams {
  readonly limit?: number;
  readonly partOfSpeech?: PartOfSpeechValue;
  readonly includeRelated?: BooleanFlag;
  readonly sourceDictionaries?: readonly SourceDictionary[];
  readonly useCanonical?: BooleanFlag;
  readonly includeTags?: BooleanFlag;
}

/** Parameters of `GET /word.json/{word}/etymologies`. */
export interface EtymologiesParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
}

/** Parameters of `GET /word.json/{word}/examples`. */
export interface ExamplesParams extends WordParams {
  readonly includeDuplicates?: BooleanFlag;
  readonly useCanonical?: BooleanFlag;
  readonly skip?: number;
  readonly limit?: number;
}

/** Parameters of `GET /word.json/{word}/frequency`. */
export interface FrequencyParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
  readonly startYear?: number;
  readonly endYear?: number;
}

/** Parameters of `GET /word.json/{word}/hyphenation`. */
export interface HyphenationParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
  readonly sourceDictionary?: "ahd-5" | "century" | "wiktionary" | "webster" | "wordnet";
  readonly limit?: number;
}

/** Parameters of `GET /word.json/{word}/phrases`. */
export interface PhrasesParams extends WordParams {
  readonly limit?: number;
  readonly wlmi?: number;
  readonly useCanonical?: BooleanFlag;
}

/** Parameters of `GET /word.json/{word}/pronunciations`. */
export interface PronunciationsParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
  readonly sourceDictionary?: "ahd-5" | "century" | "cmu" | "macmillan" | "wiktionary" | "webster" | "wordnet";
  readonly typeFormat?: "ahd-5" | "arpabet" | "gcide-diacritical" | "IPA";
  readonly limit?: number;
}

/** Relationship types accepted by `relatedWords`. */
export type RelationshipType =
  | "synonym"
  | "antonym"
  | "variant"
  | "equivalent"
  | "cross-reference"
  | "related-word"
  | "rhyme"
  | "form"
  | "etymologically-related-term"
  | "hypernym"
  | "hyponym"
  | "inflected-form"
  | "primary"
  | "same-context"
  | "verb-form"
  | "verb-stem"
  | "has_topic";

/** Parameters of `GET /word.json/{word}/relatedWords`. */
export interface RelatedWordsParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
  readonly relationshipTypes?: RelationshipType;
  readonly limitPerRelationshipType?: number;
}

/** Parameters of `GET /word.json/{word}/scrabbleScore`. */
export interface ScrabbleScoreParams extends WordParams {}

/** Parameters of `GET /word.json/{word}/topExample`. */
export interface TopExampleParams extends WordParams {
  readonly useCanonical?: BooleanFlag;
}

/** Parameters of `GET /words.json/randomWord`. */
export interface RandomWordParams {
  readonly hasDictionaryDef?: BooleanFlag;
  readonly includePartOfSpeech?: string;
  readonly excludePartOfSpeech?: string;
  readonly minCorpusCount?: number;
  readonly maxCorpusCount?: number;
  readonly minDictionaryCount?: number;
  readonly maxDictionaryCount?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
}

/** Parameters of `GET /words.json/randomWords`. */
export interface RandomWordsParams extends RandomWordParams {
  readonly sortBy?: "alpha" | "count";
  readonly sortOrder?: "asc" | "desc";
  readonly limit?: number;
}

/** Parameters of `GET /words.json/reverseDictionary`. */
export interface ReverseDictionaryParams {
  readonly query: string;
  readonly findSenseForWord?: string;
  readonly includeSourceDictionaries?: string;
  readonly excludeSourceDictionaries?: string;
  readonly includePartOfSpeech?: string;
  readonly excludePartOfSpeech?: string;
  readonly minCorpusCount?: number;
  readonly maxCorpusCount?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly expandTerms?: string;
  readonly includeTags?: BooleanFlag;
  readonly sortBy?: "alpha" | "count";
  readonly sortOrder?: "asc" | "desc";
  readonly skip?: string;
  readonly limit?: number;
}

/** Parameters of `GET /words.json/search/{query}`. */
export interface SearchWordsParams {
  readonly query: string;
  readonly allowRegex?: BooleanFlag;
  readonly caseSensitive?: BooleanFlag;
  readonly includePartOfSpeech?: string;
  readonly excludePartOfSpeech?: string;
  readonly minCorpusCount?: number;
  readonly maxCorpusCount?: number;
  readonly minDictionaryCount?: number;
  readonly maxDictionaryCount?: number;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly skip?: number;
  readonly limit?: number;
}

/** Parameters of `GET /words.json/wordOfTheDay`. */
export interface WordOfTheDayParams {
  readonly date?: string;
}

const DEFAULT_BASE_URL = "https://api.wordnik.com/v4";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function segment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encoded;
}

function csv(values: readonly string[] | undefined): string | undefined {
  if (values === undefined) {
    return undefined;
  }
  return values.join(",");
}

/**
 * Typed client for the Wordnik API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const defs = await client.getDefinitions({ word: "cat", limit: 5 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryRecord): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("api_key")) {
      url.searchParams.set("api_key", this.apiKey);
    }
    return url;
  }

  /** `GET /word.json/{word}/audio` — audio metadata for a word. */
  async getAudio(params: AudioParams, options: RequestOptions = {}): Promise<AudioFile[]> {
    return this.request<AudioFile[]>("GET", `/word.json/${segment(params.word)}/audio`, {
      useCanonical: params.useCanonical,
      limit: params.limit,
    }, options);
  }

  /** `GET /word.json/{word}/definitions` — definitions for a word. */
  async getDefinitions(params: DefinitionsParams, options: RequestOptions = {}): Promise<Definition[]> {
    return this.request<Definition[]>("GET", `/word.json/${segment(params.word)}/definitions`, {
      limit: params.limit,
      partOfSpeech: params.partOfSpeech,
      includeRelated: params.includeRelated,
      sourceDictionaries: csv(params.sourceDictionaries),
      useCanonical: params.useCanonical,
      includeTags: params.includeTags,
    }, options);
  }

  /** `GET /word.json/{word}/etymologies` — etymology data for a word. */
  async getEtymologies(params: EtymologiesParams, options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", `/word.json/${segment(params.word)}/etymologies`, {
      useCanonical: params.useCanonical,
    }, options);
  }

  /** `GET /word.json/{word}/examples` — examples for a word. */
  async getExamples(params: ExamplesParams, options: RequestOptions = {}): Promise<ExampleSearchResults> {
    return this.request<ExampleSearchResults>("GET", `/word.json/${segment(params.word)}/examples`, {
      includeDuplicates: params.includeDuplicates,
      useCanonical: params.useCanonical,
      skip: params.skip,
      limit: params.limit,
    }, options);
  }

  /** `GET /word.json/{word}/frequency` — word usage over time. */
  async getWordFrequency(params: FrequencyParams, options: RequestOptions = {}): Promise<FrequencySummary> {
    return this.request<FrequencySummary>("GET", `/word.json/${segment(params.word)}/frequency`, {
      useCanonical: params.useCanonical,
      startYear: params.startYear,
      endYear: params.endYear,
    }, options);
  }

  /** `GET /word.json/{word}/hyphenation` — syllable information for a word. */
  async getHyphenation(params: HyphenationParams, options: RequestOptions = {}): Promise<Syllable[]> {
    return this.request<Syllable[]>("GET", `/word.json/${segment(params.word)}/hyphenation`, {
      useCanonical: params.useCanonical,
      sourceDictionary: params.sourceDictionary,
      limit: params.limit,
    }, options);
  }

  /** `GET /word.json/{word}/phrases` — bi-gram phrases for a word. */
  async getPhrases(params: PhrasesParams, options: RequestOptions = {}): Promise<Bigram[]> {
    return this.request<Bigram[]>("GET", `/word.json/${segment(params.word)}/phrases`, {
      limit: params.limit,
      wlmi: params.wlmi,
      useCanonical: params.useCanonical,
    }, options);
  }

  /** `GET /word.json/{word}/pronunciations` — text pronunciations for a word. */
  async getTextPronunciations(
    params: PronunciationsParams,
    options: RequestOptions = {}
  ): Promise<TextPron[]> {
    return this.request<TextPron[]>("GET", `/word.json/${segment(params.word)}/pronunciations`, {
      useCanonical: params.useCanonical,
      sourceDictionary: params.sourceDictionary,
      typeFormat: params.typeFormat,
      limit: params.limit,
    }, options);
  }

  /** `GET /word.json/{word}/relatedWords` — relationships from the word graph. */
  async getRelatedWords(params: RelatedWordsParams, options: RequestOptions = {}): Promise<Related[]> {
    return this.request<Related[]>("GET", `/word.json/${segment(params.word)}/relatedWords`, {
      useCanonical: params.useCanonical,
      relationshipTypes: params.relationshipTypes,
      limitPerRelationshipType: params.limitPerRelationshipType,
    }, options);
  }

  /** `GET /word.json/{word}/scrabbleScore` — Scrabble score for a word. */
  async getScrabbleScore(params: ScrabbleScoreParams, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", `/word.json/${segment(params.word)}/scrabbleScore`, {}, options);
  }

  /** `GET /word.json/{word}/topExample` — top example for a word. */
  async getTopExample(params: TopExampleParams, options: RequestOptions = {}): Promise<Example> {
    return this.request<Example>("GET", `/word.json/${segment(params.word)}/topExample`, {
      useCanonical: params.useCanonical,
    }, options);
  }

  /** `GET /words.json/randomWord` — a single random word. */
  async getRandomWord(params: RandomWordParams = {}, options: RequestOptions = {}): Promise<WordObject> {
    return this.request<WordObject>("GET", "/words.json/randomWord", { ...params }, options);
  }

  /** `GET /words.json/randomWords` — an array of random words. */
  async getRandomWords(params: RandomWordsParams = {}, options: RequestOptions = {}): Promise<WordObject[]> {
    return this.request<WordObject[]>("GET", "/words.json/randomWords", { ...params }, options);
  }

  /** `GET /words.json/reverseDictionary` — reverse dictionary search. */
  async reverseDictionary(
    params: ReverseDictionaryParams,
    options: RequestOptions = {}
  ): Promise<DefinitionSearchResults> {
    return this.request<DefinitionSearchResults>("GET", "/words.json/reverseDictionary", {
      ...params,
    }, options);
  }

  /** `GET /words.json/search/{query}` — searches words. */
  async searchWords(params: SearchWordsParams, options: RequestOptions = {}): Promise<WordSearchResults> {
    const { query, ...rest } = params;
    return this.request<WordSearchResults>(
      "GET",
      `/words.json/search/${segment(query)}`,
      { ...rest },
      options
    );
  }

  /** `GET /words.json/wordOfTheDay` — the word of the day. */
  async getWordOfTheDay(
    params: WordOfTheDayParams = {},
    options: RequestOptions = {}
  ): Promise<WordOfTheDay> {
    return this.request<WordOfTheDay>("GET", "/words.json/wordOfTheDay", { date: params.date }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryRecord,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
