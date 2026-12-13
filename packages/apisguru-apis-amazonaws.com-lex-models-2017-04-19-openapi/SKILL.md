---
name: apisguru-apis-amazonaws-com-lex-models-2017-04-19-openapi
description: Call the Amazon Lex Model Building Service API (version 2017-04-19, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lex-models-2017-04-19-openapi. Use when a task mentions Amazon Lex Model Building Service or operations such as CreateBotVersion, CreateIntentVersion, CreateSlotTypeVersion.
---

# Amazon Lex Model Building Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lex Model Building Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lex-models-2017-04-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lex-models-2017-04-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://models.lex.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 42 shown)

- `CreateBotVersion` — `POST /bots/{name}/versions`: Creates a new version of the bot based on the $LATEST version.
- `CreateIntentVersion` — `POST /intents/{name}/versions`: Creates a new version of an intent based on the $LATEST version of the intent.
- `CreateSlotTypeVersion` — `POST /slottypes/{name}/versions`: Creates a new version of a slot type based on the $LATEST version of the specified slot type.
- `DeleteBot` — `DELETE /bots/{name}`: Deletes all versions of the bot, including the $LATEST version.
- `GetBotAlias` — `GET /bots/{botName}/aliases/{name}`: Returns information about an Amazon Lex bot alias.
- `PutBotAlias` — `PUT /bots/{botName}/aliases/{name}`: Creates an alias for the specified version of the bot or replaces an alias for the specified bot.
- `DeleteBotAlias` — `DELETE /bots/{botName}/aliases/{name}`: Deletes an alias for the specified bot.
- `GetBotChannelAssociation` — `GET /bots/{botName}/aliases/{aliasName}/channels/{name}`: Returns information about the association between an Amazon Lex bot and a messaging platform.
- `DeleteBotChannelAssociation` — `DELETE /bots/{botName}/aliases/{aliasName}/channels/{name}`: Deletes the association between an Amazon Lex bot and a messaging platform.
- `DeleteBotVersion` — `DELETE /bots/{name}/versions/{version}`: Deletes a specific version of a bot.
- `DeleteIntent` — `DELETE /intents/{name}`: Deletes all versions of the intent, including the $LATEST version.
- `GetIntent` — `GET /intents/{name}/versions/{version}`: Returns information about an intent.
- `DeleteIntentVersion` — `DELETE /intents/{name}/versions/{version}`: Deletes a specific version of an intent.
- `DeleteSlotType` — `DELETE /slottypes/{name}`: Deletes all versions of the slot type, including the $LATEST version.
- `DeleteSlotTypeVersion` — `DELETE /slottypes/{name}/version/{version}`: Deletes a specific version of a slot type.
- `DeleteUtterances` — `DELETE /bots/{botName}/utterances/{userId}`: Deletes stored utterances.
- `GetBot` — `GET /bots/{name}/versions/{versionoralias}`: Returns metadata information for a specific bot.
- `GetBotAliases` — `GET /bots/{botName}/aliases/`: Returns a list of aliases for a specified Amazon Lex bot.
- `GetBotChannelAssociations` — `GET /bots/{botName}/aliases/{aliasName}/channels/`: Returns a list of all of the channels associated with the specified bot.
- `GetBotVersions` — `GET /bots/{name}/versions/`: Gets information about all of the versions of a bot.
- `GetBots` — `GET /bots/`: Returns bot information as follows: If you provide the nameContains field, the response includes…
- `GetBuiltinIntent` — `GET /builtins/intents/{signature}`: Returns information about a built-in intent.
- `GetBuiltinIntents` — `GET /builtins/intents/`: Gets a list of built-in intents that meet the specified criteria.
- `GetBuiltinSlotTypes` — `GET /builtins/slottypes/`: Gets a list of built-in slot types that meet the specified criteria.
- `GetExport` — `GET /exports/#name&version&resourceType&exportType`: Exports the contents of a Amazon Lex resource in a specified format.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lex-models-2017-04-19-openapi/`.
