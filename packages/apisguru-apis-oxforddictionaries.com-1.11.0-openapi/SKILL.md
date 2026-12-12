---
name: apisguru-apis-oxforddictionaries-com-1-11-0-openapi
description: Call the Oxford Dictionaries API (version 1.11.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-oxforddictionaries.com-1.11.0-openapi. Use when a task mentions Oxford Dictionaries or operations such as GET /domains/{sourcedomainslanguage}/{targetdomainslanguage}, GET /domains/{sourcelanguage}, GET /entries/{sourcelanguage}/{wordid}/sentences.
---

# Oxford Dictionaries

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Oxford Dictionaries API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-oxforddictionaries.com-1.11.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-oxforddictionaries.com-1.11.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://od-api-demo.oxforddictionaries.com:443/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 26 shown)

- `GET /domains/{source_domains_language}/{target_domains_language}`: Lists available domains in a bilingual dataset
- `GET /domains/{source_language}`: Lists available domains in a monolingual dataset
- `GET /entries/{source_language}/{word_id}/sentences`: Retrieve corpus sentences for a given word
- `GET /entries/{source_lang}/{word_id}`: Retrieve dictionary information for a given word
- `GET /entries/{source_lang}/{word_id}/antonyms`: Retrieve words that mean the opposite
- `GET /entries/{source_lang}/{word_id}/regions={region}`: Specify GB or US dictionary for English entry search
- `GET /entries/{source_lang}/{word_id}/synonyms`: Retrieve words that are similar
- `GET /entries/{source_lang}/{word_id}/synonyms;antonyms`: Retrieve synonyms and antonyms for a given word
- `GET /entries/{source_lang}/{word_id}/{filters}`: Apply filters to response
- `GET /entries/{source_translation_language}/{word_id}/translations={target_translation_language}`: Retrieve translation for a given word
- `GET /filters`: Lists available filters
- `GET /filters/{endpoint}`: Lists available filters for specific endpoint
- `GET /grammaticalFeatures/{source_language}`: Lists available grammatical features in a dataset
- `GET /inflections/{source_lang}/{word_id}/{filters}`: Check a word exists in the dictionary and retrieve its root form
- `GET /languages`: Lists available dictionaries
- `GET /lexicalcategories/{language}`: Lists available lexical categories in a dataset
- `GET /regions/{source_language}`: Lists available regions in a monolingual dataset
- `GET /registers/{source_language}`: Lists available registers in a monolingual dataset
- `GET /registers/{source_register_language}/{target_register_language}`: Lists available registers in a bilingual dataset
- `GET /search/{source_lang}`: Retrieve possible matches to input
- `GET /search/{source_search_language}/translations={target_search_language}`: Retrieve possible translation matches to input
- `GET /stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/`: Retrieve the frequency of ngrams (1-4) derived from a corpus
- `GET /stats/frequency/word/{source_lang}/`: Retrieve the frequency of a word derived from a corpus.
- `GET /stats/frequency/words/{source_lang}/`: Retrieve a list of frequencies of a word/words derived from a corpus.
- `GET /wordlist/{source_lang}/{filters_advanced}`: Retrieve list of words for category with advanced options

## Verify

Run `bun test` inside `packages/apisguru-apis-oxforddictionaries.com-1.11.0-openapi/`.
