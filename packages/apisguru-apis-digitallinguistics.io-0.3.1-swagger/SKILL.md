---
name: apisguru-apis-digitallinguistics-io-0-3-1-swagger
description: Call the DLx API (version 0.3.1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-digitallinguistics.io-0.3.1-swagger. Use when a task mentions DLx or operations such as getLanguages, upsertLanguage, addLanguage.
---

# DLx

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DLx API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-digitallinguistics.io-0.3.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-digitallinguistics.io-0.3.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.digitallinguistics.io/v0`.
4. Authentication: API key (`Authorization`).

## Operations (18)

- `getLanguages` — `GET /languages`: Get all Languages
- `upsertLanguage` — `PUT /languages`: Upsert (create or replace) a Language
- `addLanguage` — `POST /languages`: Add a new Language
- `getLanguage` — `GET /languages/{languageID}`: Retrieve a Language by ID
- `deleteLanguage` — `DELETE /languages/{languageID}`: Delete a Language by ID
- `updateLanguage` — `PATCH /languages/{languageID}`: Perform a partial update on a Language
- `getLexemesByLanguage` — `GET /languages/{languageID}/lexemes`: Get all Lexemes for a Language
- `upsertLexemeByLanguage` — `PUT /languages/{languageID}/lexemes`: Upsert (add or replace) a Lexeme
- `addLexemeByLanguage` — `POST /languages/{languageID}/lexemes`: Add a new Lexeme to a Language
- `getLexemeByLanguage` — `GET /languages/{languageID}/lexemes/{lexemeID}`: Get a Lexeme by ID
- `deleteLexemeByLanguage` — `DELETE /languages/{languageID}/lexemes/{lexemeID}`: Delete a Lexeme by ID
- `updateLexemeByLanguage` — `PATCH /languages/{languageID}/lexemes/{lexemeID}`: Perform a partial update on a Lexeme
- `getLexemes` — `GET /lexemes`: Get all Lexemes
- `upsertLexeme` — `PUT /lexemes`: Upsert (add or replace) a Lexeme
- `addLexeme` — `POST /lexemes`: Add a new Lexeme
- `getLexeme` — `GET /lexemes/{lexemeID}`: Get a Lexeme by ID
- `deleteLexeme` — `DELETE /lexemes/{lexemeID}`: Delete a Lexeme by ID
- `updateLexeme` — `PATCH /lexemes/{lexemeID}`: Perform a partial update on a Lexeme

## Verify

Run `bun test` inside `packages/apisguru-apis-digitallinguistics.io-0.3.1-swagger/`.
