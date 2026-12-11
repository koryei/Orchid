import {
  RETRYABLE_STATUS,
  abortError,
  asError,
  parseBody,
  parseRetryAfter,
  sleep,
  ApiError,
} from "./http";
import { PARAM, ROUTES } from "./routes";
import { appendQuery, assertSafeBaseUrl, encodePathValue, sanitizeAccessToken, sanitizeHeaderValue } from "./security";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Filters,
  FilterEndpoint,
  Languages,
  LanguagesParams,
  Lemmatron,
  NgramsResult,
  NgramParams,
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
  Wordlist,
  WordlistAdvancedParams,
  WordlistBasicParams,
  WordsFrequencyParams,
  WordFrequencyParams,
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
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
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
    return this.request<RetrieveEntry>(9, [sourceTranslationLanguage, wordId, targetTranslationLanguage], {}, options);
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

  /** One attempt: timeout, caller abort forwarding, and typed failure classification. */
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

/** Convenience factory mirroring `new OxfordDictionariesClient(options)`. */
export function createClient(options: ClientOptions = {}): OxfordDictionariesClient {
  return new OxfordDictionariesClient(options);
}
