---
name: apisguru-apis-funtranslations-com-index-2-3-swagger
description: Call the FunTranslations API API (version 2.3, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-funtranslations.com-index-2.3-swagger. Use when a task mentions FunTranslations API or operations such as GET /translate/braille, GET /translate/braille/dots, GET /translate/braille/html.
---

# FunTranslations API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FunTranslations API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-funtranslations.com-index-2.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-funtranslations.com-index-2.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.funtranslations.com`.
4. Authentication: API key (`X-Funtranslations-Api-Secret`).

## Operations (25 of 36 shown)

- `GET /translate/braille`: Translate from English to Braille.
- `GET /translate/braille/dots`: Use this to see which dots are enabled for each Braille letters.
- `GET /translate/braille/html`: Translate from English to Braille Image characters.
- `GET /translate/braille/image`: Translate from English to Braille image characters.
- `GET /translate/braille/unicode`: Translate from English to Braille Unicode characters.
- `GET /translate/brooklyn`: Translate from English to Brooklyn Speak.
- `GET /translate/chef`: Translate from English to Swedish Chef speak.
- `GET /translate/cheunh`: Translate from English to Starwars cheunh.
- `GET /translate/cockney`: Translate from English to Cockney Speak.
- `GET /translate/dolan`: Translate from English to Dolan Speak.
- `GET /translate/dothraki`: Translate from English to Dothraki.
- `GET /translate/ermahgerd`: Translate from English to ERMAHGERD.
- `GET /translate/ferblatin`: Translate from English to Ferb Latin.
- `GET /translate/fudd`: Translate from English to Fudd Speak.
- `GET /translate/gungan`: Translate from English to Starwars Gungan Language.
- `GET /translate/huttese`: Translate from English to Starwars Huttese Language.
- `GET /translate/jive`: Translate from normal English to Jive Speak.
- `GET /translate/klingon`: Translate from English to Startrek Klingon Language.
- `GET /translate/mandalorian`: Translate from English to Starwars Mandalorian Language.
- `GET /translate/minion`: Translate from English to Minion Speak.
- `GET /translate/morse`: Translate from English to morse code.
- `GET /translate/morse/audio`: Translate from English to morse code and get the result as an audio file.
- `GET /translate/morse2english`: Translate from Morse code to English.
- `GET /translate/oldenglish`: Translate from English to Old English.
- `GET /translate/piglatin`: Translate from English to Pig Latin.

## Verify

Run `bun test` inside `packages/apisguru-apis-funtranslations.com-index-2.3-swagger/`.
