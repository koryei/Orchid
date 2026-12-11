/** One route of the OpenAPI document: `[path template, operationId]`. */
export type RouteRow = readonly [string, string];

/** Matches one `{name}` path parameter of a route template. */
export const PARAM = /\{([^}]+)\}/g;

/** Every operation of the Oxford Dictionaries API, in document order. */
export const ROUTES: readonly RouteRow[] = [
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
