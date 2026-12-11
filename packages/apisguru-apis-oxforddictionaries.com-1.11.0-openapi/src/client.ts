/**
 * Zero-dependency TypeScript SDK for the Oxford Dictionaries API
 * (`apisguru-apis-oxforddictionaries.com-1.11.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Metadata block shared by every OUP response envelope. */
export interface OupMetadata {
  readonly [key: string]: unknown;
}

/** A phonetic or audio pronunciation. */
export interface Pronunciation {
  readonly audioFile?: string;
  readonly dialects?: readonly string[];
  readonly phoneticNotation?: string;
  readonly phoneticSpelling?: string;
  readonly regions?: readonly string[];
}

/** One grammatical feature label. */
export interface GrammaticalFeature {
  readonly text: string;
  readonly type: string;
}

/** Categorized note text. */
export interface CategorizedText {
  readonly id?: string;
  readonly text: string;
  readonly type: string;
}

/** A translation of a word or sense. */
export interface Translation {
  readonly text: string;
  readonly language: string;
  readonly domains?: readonly string[];
  readonly regions?: readonly string[];
  readonly registers?: readonly string[];
  readonly grammaticalFeatures?: readonly GrammaticalFeature[];
  readonly notes?: readonly CategorizedText[];
}

/** An example of use. */
export interface Example {
  readonly text: string;
  readonly definitions?: readonly string[];
  readonly domains?: readonly string[];
  readonly notes?: readonly CategorizedText[];
  readonly regions?: readonly string[];
  readonly registers?: readonly string[];
  readonly senseIds?: readonly string[];
  readonly translations?: readonly Translation[];
}

/** Link to a thesaurus sense. */
export interface ThesaurusLink {
  readonly entry_id: string;
  readonly sense_id: string;
}

/** A cross reference to a related word. */
export interface CrossReference {
  readonly id: string;
  readonly text: string;
  readonly type: string;
}

/** An alternative written form of a word. */
export interface VariantForm {
  readonly text: string;
  readonly regions?: readonly string[];
}

/** A related word (derivative, base form, and so on). */
export interface RelatedEntry {
  readonly id: string;
  readonly text: string;
  readonly language?: string;
  readonly domains?: readonly string[];
  readonly regions?: readonly string[];
  readonly registers?: readonly string[];
}

/** A lexical sense of an entry. */
export interface Sense {
  readonly id?: string;
  readonly crossReferenceMarkers?: readonly string[];
  readonly crossReferences?: readonly CrossReference[];
  readonly definitions?: readonly string[];
  readonly domains?: readonly string[];
  readonly examples?: readonly Example[];
  readonly notes?: readonly CategorizedText[];
  readonly pronunciations?: readonly Pronunciation[];
  readonly regions?: readonly string[];
  readonly registers?: readonly string[];
  readonly short_definitions?: readonly string[];
  readonly subsenses?: readonly Sense[];
  readonly thesaurusLinks?: readonly ThesaurusLink[];
  readonly translations?: readonly Translation[];
  readonly variantForms?: readonly VariantForm[];
}

/** A dictionary entry for a part of speech. */
export interface Entry {
  readonly etymologies?: readonly string[];
  readonly grammaticalFeatures?: readonly GrammaticalFeature[];
  readonly homographNumber?: string;
  readonly notes?: readonly CategorizedText[];
  readonly pronunciations?: readonly Pronunciation[];
  readonly senses?: readonly Sense[];
  readonly variantForms?: readonly VariantForm[];
}

/** A lexical entry grouping senses of one part of speech. */
export interface LexicalEntry {
  readonly language: string;
  readonly lexicalCategory: string;
  readonly text: string;
  readonly derivativeOf?: readonly RelatedEntry[];
  readonly derivatives?: readonly RelatedEntry[];
  readonly entries?: readonly Entry[];
  readonly grammaticalFeatures?: readonly GrammaticalFeature[];
  readonly notes?: readonly CategorizedText[];
  readonly pronunciations?: readonly Pronunciation[];
  readonly variantForms?: readonly VariantForm[];
}

/** A headword with its lexical entries. */
export interface HeadwordEntry {
  readonly id: string;
  readonly language: string;
  readonly word: string;
  readonly type?: string;
  readonly lexicalEntries: readonly LexicalEntry[];
  readonly pronunciations?: readonly Pronunciation[];
}

/** Response of the entries endpoints. */
export interface RetrieveEntry {
  readonly metadata?: OupMetadata;
  readonly results?: readonly HeadwordEntry[];
}

/** Synonym or antonym of a thesaurus sense. */
export interface SynonymsAntonyms {
  readonly id: string;
  readonly text: string;
  readonly language?: string;
  readonly domains?: readonly string[];
  readonly regions?: readonly string[];
  readonly registers?: readonly string[];
}

/** A thesaurus sense. */
export interface ThesaurusSense {
  readonly id?: string;
  readonly antonyms?: readonly SynonymsAntonyms[];
  readonly domains?: readonly string[];
  readonly examples?: readonly Example[];
  readonly regions?: readonly string[];
  readonly registers?: readonly string[];
  readonly subsenses?: readonly ThesaurusSense[];
  readonly synonyms?: readonly SynonymsAntonyms[];
}

/** A thesaurus entry. */
export interface ThesaurusEntry {
  readonly homographNumber?: string;
  readonly senses?: readonly ThesaurusSense[];
  readonly variantForms?: readonly VariantForm[];
}

/** A thesaurus lexical entry. */
export interface ThesaurusLexicalEntry {
  readonly language: string;
  readonly lexicalCategory: string;
  readonly text: string;
  readonly entries?: readonly ThesaurusEntry[];
  readonly variantForms?: readonly VariantForm[];
}

/** A thesaurus headword. */
export interface HeadwordThesaurus {
  readonly word: string;
  readonly id: string;
  readonly language: string;
  readonly type?: string;
  readonly lexicalEntries: readonly ThesaurusLexicalEntry[];
}

/** Response of the thesaurus endpoints. */
export interface Thesaurus {
  readonly metadata?: OupMetadata;
  readonly results?: readonly HeadwordThesaurus[];
}

/** An inflected form reference. */
export interface Inflection {
  readonly id: string;
  readonly text: string;
}

/** A lemmatron lexical entry. */
export interface LemmatronLexicalEntry {
  readonly inflectionOf: readonly Inflection[];
  readonly language: string;
  readonly lexicalCategory: string;
  readonly text: string;
  readonly grammaticalFeatures?: readonly GrammaticalFeature[];
}

/** A lemmatron headword. */
export interface HeadwordLemmatron {
  readonly id: string;
  readonly language: string;
  readonly word: string;
  readonly type?: string;
  readonly lexicalEntries: readonly LemmatronLexicalEntry[];
}

/** Response of the inflections endpoint. */
export interface Lemmatron {
  readonly metadata?: OupMetadata;
  readonly results?: readonly HeadwordLemmatron[];
}

/** A sentences lexical entry. */
export interface SentencesLexicalEntry {
  readonly language: string;
  readonly text: string;
  readonly sentences: readonly Example[];
  readonly grammaticalFeatures?: readonly GrammaticalFeature[];
  readonly lexicalCategory?: string;
}

/** A sentences headword. */
export interface SentencesEntry {
  readonly id: string;
  readonly language: string;
  readonly word: string;
  readonly type?: string;
  readonly lexicalEntries: readonly SentencesLexicalEntry[];
}

/** Response of the sentences endpoint. */
export interface SentencesResults {
  readonly metadata?: OupMetadata;
  readonly results?: readonly SentencesEntry[];
}

/** One word of a wordlist result. */
export interface WordlistEntry {
  readonly id: string;
  readonly word: string;
  readonly matchString?: string | null;
  readonly matchType?: string;
  readonly region?: string;
}

/** Response of the wordlist and search endpoints. */
export interface Wordlist {
  readonly metadata?: OupMetadata;
  readonly results?: readonly WordlistEntry[];
}

/** Filters available per endpoint. */
export interface FiltersResults {
  readonly entries?: readonly string[];
  readonly inflections?: readonly string[];
  readonly translations?: readonly string[];
  readonly wordlist?: readonly string[];
}

/** Response of the filters endpoints. */
export interface Filters {
  readonly metadata?: OupMetadata;
  readonly results?: FiltersResults;
}

/** Response of the regions endpoint. */
export interface Regions {
  readonly metadata?: OupMetadata;
  readonly results?: Record<string, readonly string[]>;
}

/** Mapping of labels returned by the utility endpoints. */
export interface UtilityLabels {
  readonly metadata?: OupMetadata;
  readonly results?: Record<string, { readonly en?: string }>;
}

/** One language dataset description. */
export interface LanguageInfo {
  readonly id?: string;
  readonly language?: string;
}

/** One available monolingual or bilingual dataset. */
export interface LanguageDataset {
  readonly region?: string;
  readonly source?: string;
  readonly sourceLanguage?: LanguageInfo;
  readonly targetLanguage?: LanguageInfo;
  readonly type?: "monolingual" | "bilingual";
}

/** Response of the languages endpoint. */
export interface Languages {
  readonly metadata?: OupMetadata;
  readonly results?: readonly LanguageDataset[];
}

/** One ngram with its corpus frequency. */
export interface Ngram {
  readonly tokens: readonly string[];
  readonly frequency: number;
}

/** Response of the ngrams endpoint. */
export interface NgramsResult {
  readonly metadata?: OupMetadata;
  readonly results?: readonly Ngram[];
}

/** Frequency information for a single word. */
export interface StatsWordEntry {
  readonly frequency: number;
  readonly normalizedFrequency: number;
  readonly matchCount: number;
  readonly lemma?: string;
  readonly lexicalCategory?: string;
  readonly trueCase?: string;
  readonly wordform?: string;
}

/** Response of the word frequency endpoint. */
export interface StatsWordResult {
  readonly metadata?: OupMetadata;
  readonly result?: StatsWordEntry;
}

/** One row of the word frequencies list endpoint. */
export interface StatsWordListItem {
  readonly wordform: string;
  readonly trueCase: string;
  readonly lemma: string;
  readonly lexicalCategory: string;
  readonly frequency: number;
  readonly normalizedFrequency: number;
}

/** Response of the word frequencies list endpoint. */
export interface StatsWordResultList {
  readonly metadata?: OupMetadata;
  readonly results?: readonly StatsWordListItem[];
}

/** Query parameters of the search endpoints. */
export type SearchParams = {
  readonly q?: string;
  readonly prefix?: boolean | string;
  readonly regions?: string;
  readonly limit?: string | number;
  readonly offset?: string | number;
};

/** Query parameters of the languages endpoint. */
export type LanguagesParams = {
  readonly sourceLanguage?: string;
  readonly targetLanguage?: string;
};

/** Query parameters of the ngrams endpoint. */
export type NgramParams = {
  readonly tokens?: string;
  readonly contains?: string;
  readonly punctuation?: string;
  readonly format?: string;
  readonly minFrequency?: number;
  readonly maxFrequency?: number;
  readonly minDocumentFrequency?: number;
  readonly maxDocumentFrequency?: number;
  readonly collate?: string;
  readonly sort?: string;
  readonly offset?: number;
  readonly limit?: number;
};

/** Query parameters of the word frequency endpoint. */
export type WordFrequencyParams = {
  readonly corpus?: string;
  readonly wordform?: string;
  readonly trueCase?: string;
  readonly lemma?: string;
  readonly lexicalCategory?: string;
};

/** Query parameters of the word frequencies list endpoint. */
export type WordsFrequencyParams = {
  readonly corpus?: string;
  readonly wordform?: string;
  readonly trueCase?: string;
  readonly lemma?: string;
  readonly lexicalCategory?: string;
  readonly grammaticalFeatures?: string;
  readonly sort?: string;
  readonly collate?: string;
  readonly minFrequency?: number;
  readonly maxFrequency?: number;
  readonly minNormalizedFrequency?: number;
  readonly maxNormalizedFrequency?: number;
  readonly offset?: number;
  readonly limit?: number;
};

/** Query parameters of the advanced wordlist endpoint. */
export type WordlistAdvancedParams = {
  readonly exclude?: string;
  readonly exclude_senses?: string;
  readonly exclude_prime_senses?: string;
  readonly word_length?: string;
  readonly prefix?: string;
  readonly exact?: boolean | string;
  readonly limit?: string | number;
  readonly offset?: string | number;
};

/** Query parameters of the basic wordlist endpoint. */
export type WordlistBasicParams = {
  readonly limit?: string | number;
  readonly offset?: string | number;
};

/** Endpoints accepted by `GET /filters/{endpoint}`. */
export type FilterEndpoint = "entries" | "inflections" | "translations";

/** Region filter of the entry endpoints. */
export type Region = "gb" | "us";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OxfordDictionariesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Application id sent as `app_id`. */
  appId?: string;
  /** Application key sent as `app_key`. */
  appKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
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

/** Matches one `{name}` path parameter of a route template. */
const PARAM = /\{([^}]+)\}/g;

/**
 * Route table shared by {@link SDK_ENDPOINTS} and the typed methods: each row is
 * `[path template, operationId]`. Parameter names come from the template, so the
 * methods only pass positional values.
 */
const ROUTES: readonly (readonly [string, string])[] = [
  ["/domains/{source_domains_language}/{target_domains_language}", "getBilingualDomains"],
  ["/domains/{source_language}", "getMonolingualDomains"],
  ["/entries/{source_language}/{word_id}/sentences", "getSentences"],
  ["/entries/{source_lang}/{word_id}", "getEntry"],
  ["/entries/{source_lang}/{word_id}/antonyms", "getAntonyms"],
  ["/entries/{source_lang}/{word_id}/regions={region}", "getEntryByRegion"],
  ["/entries/{source_lang}/{word_id}/synonyms", "getSynonyms"],
  ["/entries/{source_lang}/{word_id}/synonyms;antonyms", "getSynonymsAndAntonyms"],
  ["/entries/{source_lang}/{word_id}/{filters}", "getEntryWithFilters"],
  ["/entries/{source_translation_language}/{word_id}/translations={target_translation_language}", "getTranslations"],
  ["/filters", "getFilters"],
  ["/filters/{endpoint}", "getFiltersForEndpoint"],
  ["/grammaticalFeatures/{source_language}", "getGrammaticalFeatures"],
  ["/inflections/{source_lang}/{word_id}/{filters}", "getInflections"],
  ["/languages", "getLanguages"],
  ["/lexicalcategories/{language}", "getLexicalCategories"],
  ["/regions/{source_language}", "getRegions"],
  ["/registers/{source_language}", "getRegisters"],
  ["/registers/{source_register_language}/{target_register_language}", "getBilingualRegisters"],
  ["/search/{source_lang}", "search"],
  ["/search/{source_search_language}/translations={target_search_language}", "searchTranslations"],
  ["/stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/", "getNgramFrequencies"],
  ["/stats/frequency/word/{source_lang}/", "getWordFrequency"],
  ["/stats/frequency/words/{source_lang}/", "getWordFrequencies"],
  ["/wordlist/{source_lang}/{filters_advanced}", "getWordlistAdvanced"],
  ["/wordlist/{source_lang}/{filters_basic}", "getWordlistBasic"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://od-api-demo.oxforddictionaries.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: PathValue): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw).replace(/%3B/gi, ";").replace(/%3D/gi, "=").replace(/%2C/gi, ",");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function asError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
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

/** Parse `Retry-After` (delta seconds or HTTP date) into milliseconds. */
export function parseRetryAfter(raw: string | null, now: number = Date.now()): number | null {
  if (raw === null || raw.trim().length === 0) {
    return null;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(raw);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - now);
}

interface AttemptOk {
  readonly kind: "ok";
  readonly body: unknown;
}

interface AttemptFailure {
  readonly kind: "failure";
  readonly error: Error;
  readonly retryable: boolean;
  readonly retryAfterMs: number | null;
}

type AttemptOutcome = AttemptOk | AttemptFailure;

/**
 * Typed client for the Oxford Dictionaries API.
 *
 * @example
 * const client = new OxfordDictionariesClient({ appId, appKey });
 * const entry = await client.getEntry("en", "ace");
 */
export class OxfordDictionariesClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.appKey = options.appKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.accessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(PARAM, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async buildHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("app_id", sanitizeHeaderValue(this.appId));
    }
    if (this.appKey !== undefined) {
      headers.set("app_key", sanitizeHeaderValue(this.appKey));
    }
    if (this.tokenProvider !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${await this.tokenProvider()}`));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  /** `GET /domains/{source_domains_language}/{target_domains_language}` */
  async getBilingualDomains(
    sourceDomainsLanguage: string,
    targetDomainsLanguage: string,
    options: RequestOptions = {}
  ): Promise<UtilityLabels> {
    return this.request<UtilityLabels>(0, [sourceDomainsLanguage, targetDomainsLanguage], {}, options);
  }

  /** `GET /domains/{source_language}` */
  async getMonolingualDomains(sourceLanguage: string, options: RequestOptions = {}): Promise<UtilityLabels> {
    return this.request<UtilityLabels>(1, [sourceLanguage], {}, options);
  }

  /** `GET /entries/{source_language}/{word_id}/sentences` */
  async getSentences(sourceLanguage: string, wordId: string, options: RequestOptions = {}): Promise<SentencesResults> {
    return this.request<SentencesResults>(2, [sourceLanguage, wordId], {}, options);
  }

  /** `GET /entries/{source_lang}/{word_id}` */
  async getEntry(sourceLang: string, wordId: string, options: RequestOptions = {}): Promise<RetrieveEntry> {
    return this.request<RetrieveEntry>(3, [sourceLang, wordId], {}, options);
  }

  /** `GET /entries/{source_lang}/{word_id}/antonyms` */
  async getAntonyms(sourceLang: string, wordId: string, options: RequestOptions = {}): Promise<Thesaurus> {
    return this.request<Thesaurus>(4, [sourceLang, wordId], {}, options);
  }

  /** `GET /entries/{source_lang}/{word_id}/regions={region}` */
  async getEntryByRegion(
    sourceLang: string,
    wordId: string,
    region: Region,
    options: RequestOptions = {}
  ): Promise<RetrieveEntry> {
    return this.request<RetrieveEntry>(5, [sourceLang, wordId, region], {}, options);
  }

  /** `GET /entries/{source_lang}/{word_id}/synonyms` */
  async getSynonyms(sourceLang: string, wordId: string, options: RequestOptions = {}): Promise<Thesaurus> {
    return this.request<Thesaurus>(6, [sourceLang, wordId], {}, options);
  }

  /** `GET /entries/{source_lang}/{word_id}/synonyms;antonyms` */
  async getSynonymsAndAntonyms(sourceLang: string, wordId: string, options: RequestOptions = {}): Promise<Thesaurus> {
    return this.request<Thesaurus>(7, [sourceLang, wordId], {}, options);
  }

  /** `GET /entries/{source_lang}/{word_id}/{filters}` */
  async getEntryWithFilters(
    sourceLang: string,
    wordId: string,
    filters: string,
    options: RequestOptions = {}
  ): Promise<RetrieveEntry> {
    return this.request<RetrieveEntry>(8, [sourceLang, wordId, filters], {}, options);
  }

  /** `GET /entries/{source_translation_language}/{word_id}/translations={target_translation_language}` */
  async getTranslations(
    sourceTranslationLanguage: string,
    wordId: string,
    targetTranslationLanguage: string,
    options: RequestOptions = {}
  ): Promise<RetrieveEntry> {
    return this.request<RetrieveEntry>(
      9,
      [sourceTranslationLanguage, wordId, targetTranslationLanguage],
      {},
      options
    );
  }

  /** `GET /filters` */
  async getFilters(options: RequestOptions = {}): Promise<Filters> {
    return this.request<Filters>(10, [], {}, options);
  }

  /** `GET /filters/{endpoint}` */
  async getFiltersForEndpoint(endpoint: FilterEndpoint, options: RequestOptions = {}): Promise<Filters> {
    return this.request<Filters>(11, [endpoint], {}, options);
  }

  /** `GET /grammaticalFeatures/{source_language}` */
  async getGrammaticalFeatures(sourceLanguage: string, options: RequestOptions = {}): Promise<UtilityLabels> {
    return this.request<UtilityLabels>(12, [sourceLanguage], {}, options);
  }

  /** `GET /inflections/{source_lang}/{word_id}/{filters}` */
  async getInflections(
    sourceLang: string,
    wordId: string,
    filters: string,
    options: RequestOptions = {}
  ): Promise<Lemmatron> {
    return this.request<Lemmatron>(13, [sourceLang, wordId, filters], {}, options);
  }

  /** `GET /languages` */
  async getLanguages(params: LanguagesParams = {}, options: RequestOptions = {}): Promise<Languages> {
    return this.request<Languages>(14, [], params, options);
  }

  /** `GET /lexicalcategories/{language}` */
  async getLexicalCategories(language: string, options: RequestOptions = {}): Promise<UtilityLabels> {
    return this.request<UtilityLabels>(15, [language], {}, options);
  }

  /** `GET /regions/{source_language}` */
  async getRegions(sourceLanguage: string, options: RequestOptions = {}): Promise<Regions> {
    return this.request<Regions>(16, [sourceLanguage], {}, options);
  }

  /** `GET /registers/{source_language}` */
  async getRegisters(sourceLanguage: string, options: RequestOptions = {}): Promise<UtilityLabels> {
    return this.request<UtilityLabels>(17, [sourceLanguage], {}, options);
  }

  /** `GET /registers/{source_register_language}/{target_register_language}` */
  async getBilingualRegisters(
    sourceRegisterLanguage: string,
    targetRegisterLanguage: string,
    options: RequestOptions = {}
  ): Promise<UtilityLabels> {
    return this.request<UtilityLabels>(18, [sourceRegisterLanguage, targetRegisterLanguage], {}, options);
  }

  /** `GET /search/{source_lang}` */
  async search(sourceLang: string, params: SearchParams = {}, options: RequestOptions = {}): Promise<Wordlist> {
    return this.request<Wordlist>(19, [sourceLang], params, options);
  }

  /** `GET /search/{source_search_language}/translations={target_search_language}` */
  async searchTranslations(
    sourceSearchLanguage: string,
    targetSearchLanguage: string,
    params: SearchParams = {},
    options: RequestOptions = {}
  ): Promise<Wordlist> {
    return this.request<Wordlist>(20, [sourceSearchLanguage, targetSearchLanguage], params, options);
  }

  /** `GET /stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/` */
  async getNgramFrequencies(
    sourceLang: string,
    corpus: string,
    ngramSize: string | number,
    params: NgramParams = {},
    options: RequestOptions = {}
  ): Promise<NgramsResult> {
    return this.request<NgramsResult>(21, [sourceLang, corpus, ngramSize], params, options);
  }

  /** `GET /stats/frequency/word/{source_lang}/` */
  async getWordFrequency(
    sourceLang: string,
    params: WordFrequencyParams = {},
    options: RequestOptions = {}
  ): Promise<StatsWordResult> {
    return this.request<StatsWordResult>(22, [sourceLang], params, options);
  }

  /** `GET /stats/frequency/words/{source_lang}/` */
  async getWordFrequencies(
    sourceLang: string,
    params: WordsFrequencyParams = {},
    options: RequestOptions = {}
  ): Promise<StatsWordResultList> {
    return this.request<StatsWordResultList>(23, [sourceLang], params, options);
  }

  /** `GET /wordlist/{source_lang}/{filters_advanced}` */
  async getWordlistAdvanced(
    sourceLang: string,
    filtersAdvanced: string,
    params: WordlistAdvancedParams = {},
    options: RequestOptions = {}
  ): Promise<Wordlist> {
    return this.request<Wordlist>(24, [sourceLang, filtersAdvanced], params, options);
  }

  /** `GET /wordlist/{source_lang}/{filters_basic}` */
  async getWordlistBasic(
    sourceLang: string,
    filtersBasic: string,
    params: WordlistBasicParams = {},
    options: RequestOptions = {}
  ): Promise<Wordlist> {
    return this.request<Wordlist>(25, [sourceLang, filtersBasic], params, options);
  }

  /**
   * Auth extension point: merged into {@link ClientOptions} so the single-flight
   * OAuth helper in `./auth` can inject a rotating bearer token without a
   * breaking change to existing callers.
   */
  private async attempt(url: URL, path: string, options: RequestOptions): Promise<AttemptOutcome> {
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      return { kind: "failure", error: abortError(callerSignal), retryable: false, retryAfterMs: null };
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new Error(`Request timed out after ${this.timeoutMs}ms`));
    }, this.timeoutMs);
    const forwardAbort = (): void => {
      if (callerSignal) {
        controller.abort(abortError(callerSignal));
      }
    };
    callerSignal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = await this.buildHeaders();
      const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
      const parsed = parseBody(await response.text(), response.ok);
      if (response.ok) {
        return { kind: "ok", body: parsed };
      }
      return {
        kind: "failure",
        error: new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed),
        retryable: RETRYABLE_STATUS.has(response.status),
        retryAfterMs: parseRetryAfter(response.headers.get("Retry-After")),
      };
    } catch (error) {
      if (error instanceof ApiError) {
        return { kind: "failure", error, retryable: false, retryAfterMs: null };
      }
      if (timedOut) {
        return {
          kind: "failure",
          error: new Error(`Request timed out after ${this.timeoutMs}ms`),
          retryable: false,
          retryAfterMs: null,
        };
      }
      if (callerSignal?.aborted) {
        return { kind: "failure", error: abortError(callerSignal), retryable: false, retryAfterMs: null };
      }
      return { kind: "failure", error: asError(error), retryable: true, retryAfterMs: null };
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener("abort", forwardAbort);
    }
  }

  /** Resolve a route row into a URL, execute it, and retry transient failures. */
  private async request<T>(
    route: number,
    values: readonly PathValue[],
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const row = ROUTES[route];
    if (row === undefined) {
      throw new Error(`Unknown route index: ${route}`);
    }
    const path = row[0];
    const pathParams: Record<string, PathValue> = {};
    let index = 0;
    path.replace(PARAM, (_match, key: string) => {
      const value = values[index];
      index += 1;
      if (value !== undefined) {
        pathParams[key] = value;
      }
      return "";
    });
    const url = this.buildUrl(path, pathParams, query);

    for (let attempt = 0; ; attempt += 1) {
      const outcome = await this.attempt(url, path, options);
      if (outcome.kind === "ok") {
        return outcome.body as T;
      }
      if (!outcome.retryable || attempt >= this.maxRetries) {
        throw outcome.error;
      }
      const wait = outcome.retryAfterMs ?? this.baseDelayMs * (attempt + 1);
      await sleep(Math.min(wait, this.maxDelayMs));
    }
  }
}

/**
 * Additional client options contributed by the OAuth helpers: a bearer token
 * provider awaited before every request attempt.
 */
export interface ClientOptions {
  /** Async bearer-token provider, awaited before every request attempt. */
  accessToken?: () => Promise<string>;
}

/** Convenience factory mirroring `new OxfordDictionariesClient(options)`. */
export function createClient(options: ClientOptions = {}): OxfordDictionariesClient {
  return new OxfordDictionariesClient(options);
}
