---
name: apisguru-apis-wordnik-com-4-0-openapi
description: Call the Wordnik API (version 4.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wordnik.com-4.0-openapi. Use when a task mentions Wordnik or operations such as getAudio, getDefinitions, getEtymologies.
---

# Wordnik

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wordnik API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wordnik.com-4.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wordnik.com-4.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.wordnik.com/v4`.
4. Authentication: API key (`apikey`).

## Operations (16)

- `getAudio` — `GET /word.json/{word}/audio`: Fetches audio metadata for a word.
- `getDefinitions` — `GET /word.json/{word}/definitions`: Return definitions for a word
- `getEtymologies` — `GET /word.json/{word}/etymologies`: Fetches etymology data
- `getExamples` — `GET /word.json/{word}/examples`: Returns examples for a word
- `getWordFrequency` — `GET /word.json/{word}/frequency`: Returns word usage over time
- `getHyphenation` — `GET /word.json/{word}/hyphenation`: Returns syllable information for a word
- `getPhrases` — `GET /word.json/{word}/phrases`: Fetches bi-gram phrases for a word
- `getTextPronunciations` — `GET /word.json/{word}/pronunciations`: Returns text pronunciations for a given word
- `getRelatedWords` — `GET /word.json/{word}/relatedWords`: Given a word as a string, returns relationships from the Word Graph
- `getScrabbleScore` — `GET /word.json/{word}/scrabbleScore`: Returns the Scrabble score for a word
- `getTopExample` — `GET /word.json/{word}/topExample`: Returns a top example for a word
- `getRandomWord` — `GET /words.json/randomWord`: Returns a single random WordObject
- `getRandomWords` — `GET /words.json/randomWords`: Returns an array of random WordObjects
- `reverseDictionary` — `GET /words.json/reverseDictionary`: Reverse dictionary search
- `searchWords` — `GET /words.json/search/{query}`: Searches words
- `getWordOfTheDay` — `GET /words.json/wordOfTheDay`: Returns a specific WordOfTheDay

## Verify

Run `bun test` inside `packages/apisguru-apis-wordnik.com-4.0-openapi/`.
