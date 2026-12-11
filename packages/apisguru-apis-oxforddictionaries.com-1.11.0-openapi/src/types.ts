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
  /** Async bearer-token provider, awaited before every request attempt. */
  accessToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
