import { ApiError, RETRYABLE_STATUS, abortError, asError, parseBody, parseRetryAfter, sleep } from "./http";
import { PARAM, ROUTES } from "./routes";
import { appendQuery, assertSafeBaseUrl, encodePathValue, sanitizeAccessToken, sanitizeHeaderValue } from "./security";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  FilterEndpoint,
  Filters,
  Languages,
  LanguagesParams,
  Lemmatron,
  NgramParams,
  NgramsResult,
  PathValue,
  QueryValue,
  Region,
  Regions,
  RequestOptions,
  RetrieveEntry,
  SearchParams,
  SentencesResults,
  StatsWordResult,
  StatsWordResultList,
  Thesaurus,
  UtilityLabels,
  WordFrequencyParams,
  Wordlist,
  WordlistAdvancedParams,
  WordlistBasicParams,
  WordsFrequencyParams,
} from "./types";

export * from "./types";
export { ApiError, parseRetryAfter } from "./http";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://od-api-demo.oxforddictionaries.com/api/v1";

/**
 * Typed client for the Oxford Dictionaries API.
 *
 * Every path parameter is encoded and checked for traversal, every header value
 * is checked for CRLF injection, the request origin is pinned to the configured
 * base URL, and the bearer token is validated before it is sent.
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
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    assertSafeBaseUrl(base);
    const resolved = path.replace(PARAM, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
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
      const token = sanitizeAccessToken(await this.tokenProvider());
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  /**
   * Resolve a route row into a URL, execute it, and retry transient failures.
   * The per-attempt timeout and the caller abort signal are composed into one
   * signal, and a failure is classified as retryable or terminal.
   */
  private async request<T>(
    route: number,
    values: readonly PathValue[],
    options?: RequestOptions,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const path = (ROUTES[route] as readonly [string, string])[0];
    const pathParams: Record<string, PathValue> = {};
    let index = 0;
    path.replace(PARAM, (_match, key: string) => {
      pathParams[key] = values[index] as PathValue;
      index += 1;
      return "";
    });
    const url = this.buildUrl(path, pathParams, query);
    const caller = options?.signal;

    for (let attempt = 0; ; attempt += 1) {
      if (caller?.aborted) {
        throw abortError(caller);
      }
      const timeout = AbortSignal.timeout(this.timeoutMs);
      const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
      try {
        const response = await this.fetchFn(url, { method: "GET", headers: await this.buildHeaders(), signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        throw new ApiError(
          `HTTP ${response.status} for GET ${path}`,
          response.status,
          parsed,
          parseRetryAfter(response.headers.get("Retry-After"))
        );
      } catch (error) {
        if (timeout.aborted && !caller?.aborted) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        const aborted = caller?.aborted === true;
        const retryable = !aborted && (error instanceof ApiError ? RETRYABLE_STATUS.has(error.status) : true);
        if (!retryable || attempt >= this.maxRetries) {
          throw aborted ? abortError(caller as AbortSignal) : asError(error);
        }
        const retryAfterMs = error instanceof ApiError ? error.retryAfterMs : null;
        await sleep(Math.min(retryAfterMs ?? this.baseDelayMs * (attempt + 1), this.maxDelayMs));
      }
    }
  }

  /** `GET /domains/{source_domains_language}/{target_domains_language}` */
  getBilingualDomains(
    sourceDomainsLanguage: string,
    targetDomainsLanguage: string,
    options?: RequestOptions
  ): Promise<UtilityLabels> {
    return this.request(0, [sourceDomainsLanguage, targetDomainsLanguage], options);
  }

  /** `GET /domains/{source_language}` */
  getMonolingualDomains(sourceLanguage: string, options?: RequestOptions): Promise<UtilityLabels> {
    return this.request(1, [sourceLanguage], options);
  }

  /** `GET /entries/{source_language}/{word_id}/sentences` */
  getSentences(sourceLanguage: string, wordId: string, options?: RequestOptions): Promise<SentencesResults> {
    return this.request(2, [sourceLanguage, wordId], options);
  }

  /** `GET /entries/{source_lang}/{word_id}` */
  getEntry(sourceLang: string, wordId: string, options?: RequestOptions): Promise<RetrieveEntry> {
    return this.request(3, [sourceLang, wordId], options);
  }

  /** `GET /entries/{source_lang}/{word_id}/antonyms` */
  getAntonyms(sourceLang: string, wordId: string, options?: RequestOptions): Promise<Thesaurus> {
    return this.request(4, [sourceLang, wordId], options);
  }

  /** `GET /entries/{source_lang}/{word_id}/regions={region}` */
  getEntryByRegion(sourceLang: string, wordId: string, region: Region, options?: RequestOptions): Promise<RetrieveEntry> {
    return this.request(5, [sourceLang, wordId, region], options);
  }

  /** `GET /entries/{source_lang}/{word_id}/synonyms` */
  getSynonyms(sourceLang: string, wordId: string, options?: RequestOptions): Promise<Thesaurus> {
    return this.request(6, [sourceLang, wordId], options);
  }

  /** `GET /entries/{source_lang}/{word_id}/synonyms;antonyms` */
  getSynonymsAndAntonyms(sourceLang: string, wordId: string, options?: RequestOptions): Promise<Thesaurus> {
    return this.request(7, [sourceLang, wordId], options);
  }

  /** `GET /entries/{source_lang}/{word_id}/{filters}` */
  getEntryWithFilters(
    sourceLang: string,
    wordId: string,
    filters: string,
    options?: RequestOptions
  ): Promise<RetrieveEntry> {
    return this.request(8, [sourceLang, wordId, filters], options);
  }

  /** `GET /entries/{source_translation_language}/{word_id}/translations={target_translation_language}` */
  getTranslations(
    sourceTranslationLanguage: string,
    wordId: string,
    targetTranslationLanguage: string,
    options?: RequestOptions
  ): Promise<RetrieveEntry> {
    return this.request(9, [sourceTranslationLanguage, wordId, targetTranslationLanguage], options);
  }

  /** `GET /filters` */
  getFilters(options?: RequestOptions): Promise<Filters> {
    return this.request(10, [], options);
  }

  /** `GET /filters/{endpoint}` */
  getFiltersForEndpoint(endpoint: FilterEndpoint, options?: RequestOptions): Promise<Filters> {
    return this.request(11, [endpoint], options);
  }

  /** `GET /grammaticalFeatures/{source_language}` */
  getGrammaticalFeatures(sourceLanguage: string, options?: RequestOptions): Promise<UtilityLabels> {
    return this.request(12, [sourceLanguage], options);
  }

  /** `GET /inflections/{source_lang}/{word_id}/{filters}` */
  getInflections(sourceLang: string, wordId: string, filters: string, options?: RequestOptions): Promise<Lemmatron> {
    return this.request(13, [sourceLang, wordId, filters], options);
  }

  /** `GET /languages` */
  getLanguages(params: LanguagesParams = {}, options?: RequestOptions): Promise<Languages> {
    return this.request(14, [], options, params);
  }

  /** `GET /lexicalcategories/{language}` */
  getLexicalCategories(language: string, options?: RequestOptions): Promise<UtilityLabels> {
    return this.request(15, [language], options);
  }

  /** `GET /regions/{source_language}` */
  getRegions(sourceLanguage: string, options?: RequestOptions): Promise<Regions> {
    return this.request(16, [sourceLanguage], options);
  }

  /** `GET /registers/{source_language}` */
  getRegisters(sourceLanguage: string, options?: RequestOptions): Promise<UtilityLabels> {
    return this.request(17, [sourceLanguage], options);
  }

  /** `GET /registers/{source_register_language}/{target_register_language}` */
  getBilingualRegisters(
    sourceRegisterLanguage: string,
    targetRegisterLanguage: string,
    options?: RequestOptions
  ): Promise<UtilityLabels> {
    return this.request(18, [sourceRegisterLanguage, targetRegisterLanguage], options);
  }

  /** `GET /search/{source_lang}` */
  search(sourceLang: string, params: SearchParams = {}, options?: RequestOptions): Promise<Wordlist> {
    return this.request(19, [sourceLang], options, params);
  }

  /** `GET /search/{source_search_language}/translations={target_search_language}` */
  searchTranslations(
    sourceSearchLanguage: string,
    targetSearchLanguage: string,
    params: SearchParams = {},
    options?: RequestOptions
  ): Promise<Wordlist> {
    return this.request(20, [sourceSearchLanguage, targetSearchLanguage], options, params);
  }

  /** `GET /stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/` */
  getNgramFrequencies(
    sourceLang: string,
    corpus: string,
    ngramSize: string | number,
    params: NgramParams = {},
    options?: RequestOptions
  ): Promise<NgramsResult> {
    return this.request(21, [sourceLang, corpus, ngramSize], options, params);
  }

  /** `GET /stats/frequency/word/{source_lang}/` */
  getWordFrequency(
    sourceLang: string,
    params: WordFrequencyParams = {},
    options?: RequestOptions
  ): Promise<StatsWordResult> {
    return this.request(22, [sourceLang], options, params);
  }

  /** `GET /stats/frequency/words/{source_lang}/` */
  getWordFrequencies(
    sourceLang: string,
    params: WordsFrequencyParams = {},
    options?: RequestOptions
  ): Promise<StatsWordResultList> {
    return this.request(23, [sourceLang], options, params);
  }

  /** `GET /wordlist/{source_lang}/{filters_advanced}` */
  getWordlistAdvanced(
    sourceLang: string,
    filtersAdvanced: string,
    params: WordlistAdvancedParams = {},
    options?: RequestOptions
  ): Promise<Wordlist> {
    return this.request(24, [sourceLang, filtersAdvanced], options, params);
  }

  /** `GET /wordlist/{source_lang}/{filters_basic}` */
  getWordlistBasic(
    sourceLang: string,
    filtersBasic: string,
    params: WordlistBasicParams = {},
    options?: RequestOptions
  ): Promise<Wordlist> {
    return this.request(25, [sourceLang, filtersBasic], options, params);
  }
}

/** Convenience factory mirroring `new OxfordDictionariesClient(options)`. */
export function createClient(options: ClientOptions = {}): OxfordDictionariesClient {
  return new OxfordDictionariesClient(options);
}
