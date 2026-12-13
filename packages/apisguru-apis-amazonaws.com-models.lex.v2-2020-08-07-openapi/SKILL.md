---
name: apisguru-apis-amazonaws-com-models-lex-v2-2020-08-07-openapi
description: Call the Amazon Lex Model Building V2 API (version 2020-08-07, 92 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi. Use when a task mentions Amazon Lex Model Building V2 or operations such as BatchCreateCustomVocabularyItem, BatchDeleteCustomVocabularyItem, BatchUpdateCustomVocabularyItem.
---

# Amazon Lex Model Building V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lex Model Building V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://models-v2-lex.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 92 shown)

- `BatchCreateCustomVocabularyItem` — `PUT /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/customvocabulary/DEFAULT/batchcreate`: Create a batch of custom vocabulary items for a given bot locale's custom vocabulary.
- `BatchDeleteCustomVocabularyItem` — `POST /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/customvocabulary/DEFAULT/batchdelete`: Delete a batch of custom vocabulary items for a given bot locale's custom vocabulary.
- `BatchUpdateCustomVocabularyItem` — `PUT /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/customvocabulary/DEFAULT/batchupdate`: Update a batch of custom vocabulary items for a given bot locale's custom vocabulary.
- `DescribeBotLocale` — `GET /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/`: Describes the settings that a bot has for a specific locale.
- `UpdateBotLocale` — `PUT /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/`: Updates the settings that a bot has for a specific locale.
- `BuildBotLocale` — `POST /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/`: Builds a bot, its intents, and its slot types into a specific locale.
- `DeleteBotLocale` — `DELETE /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/`: Removes a locale from a bot.
- `CreateBot` — `PUT /bots/`: Creates an Amazon Lex conversational bot.
- `ListBots` — `POST /bots/`: Gets a list of available bots.
- `CreateBotAlias` — `PUT /bots/{botId}/botaliases/`: Creates an alias for the specified version of a bot.
- `ListBotAliases` — `POST /bots/{botId}/botaliases/`: Gets a list of aliases for the specified bot.
- `CreateBotLocale` — `PUT /bots/{botId}/botversions/{botVersion}/botlocales/`: Creates a locale in the bot.
- `ListBotLocales` — `POST /bots/{botId}/botversions/{botVersion}/botlocales/`: Gets a list of locales for the specified bot.
- `CreateBotVersion` — `PUT /bots/{botId}/botversions/`: Creates a new version of the bot based on the DRAFT version.
- `ListBotVersions` — `POST /bots/{botId}/botversions/`: Gets information about all of the versions of a bot.
- `CreateExport` — `PUT /exports/`: Creates a zip archive containing the contents of a bot or a bot locale.
- `ListExports` — `POST /exports/`: Lists the exports for a bot, bot locale, or custom vocabulary.
- `CreateIntent` — `PUT /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/intents/`: Creates an intent.
- `ListIntents` — `POST /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/intents/`: Get a list of intents that meet the specified criteria.
- `DescribeResourcePolicy` — `GET /policy/{resourceArn}/`: Gets the resource policy and policy revision for a bot or bot alias.
- `UpdateResourcePolicy` — `PUT /policy/{resourceArn}/`: Replaces the existing resource policy for a bot or bot alias with a new one.
- `CreateResourcePolicy` — `POST /policy/{resourceArn}/`: Creates a new resource policy with the specified policy statements.
- `DeleteResourcePolicy` — `DELETE /policy/{resourceArn}/`: Removes an existing policy from a bot or bot alias.
- `CreateResourcePolicyStatement` — `POST /policy/{resourceArn}/statements/`: Adds a new resource policy statement to a bot or bot alias.
- `CreateSlot` — `PUT /bots/{botId}/botversions/{botVersion}/botlocales/{localeId}/intents/{intentId}/slots/`: Creates a slot in an intent.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi/`.
