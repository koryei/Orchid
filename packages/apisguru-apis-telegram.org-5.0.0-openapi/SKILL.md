---
name: apisguru-apis-telegram-org-5-0-0-openapi
description: Call the Telegram Bot API API (version 5.0.0, 74 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-telegram.org-5.0.0-openapi. Use when a task mentions Telegram Bot API or operations such as POST /addStickerToSet, POST /answerCallbackQuery, POST /answerInlineQuery.
---

# Telegram Bot API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Telegram Bot API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-telegram.org-5.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-telegram.org-5.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.telegram.org/bot{token}`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 74 shown)

- `POST /addStickerToSet`: Use this method to add a new sticker to a set created by the bot.
- `POST /answerCallbackQuery`: Use this method to send answers to callback queries sent from inline…
- `POST /answerInlineQuery`: Use this method to send answers to an inline query.
- `POST /answerPreCheckoutQuery`: Once the user has confirmed their payment and shipping details, the Bot API sends the final…
- `POST /answerShippingQuery`: If you sent an invoice requesting a shipping address and the parameter is\flexible was specified…
- `POST /close`: Use this method to close the bot instance before moving it from one local server to another.
- `POST /copyMessage`: Use this method to copy messages of any kind.
- `POST /createNewStickerSet`: Use this method to create a new sticker set owned by a user.
- `POST /deleteChatPhoto`: Use this method to delete a chat photo.
- `POST /deleteChatStickerSet`: Use this method to delete a group sticker set from a supergroup.
- `POST /deleteMessage`: Use this method to delete a message, including service messages, with the following limitations…
- `POST /deleteStickerFromSet`: Use this method to delete a sticker from a set created by the bot.
- `POST /deleteWebhook`: Use this method to remove webhook integration if you decide to switch back to…
- `POST /editMessageCaption`: Use this method to edit captions of messages.
- `POST /editMessageLiveLocation`: Use this method to edit live location messages.
- `POST /editMessageMedia`: Use this method to edit animation, audio, document, photo, or video messages.
- `POST /editMessageReplyMarkup`: Use this method to edit only the reply markup of messages.
- `POST /editMessageText`: Use this method to edit text and game(https://core.telegram.org/bots/api/games) messages.
- `POST /exportChatInviteLink`: Use this method to generate a new invite link for a chat; any previously generated link is revoked.
- `POST /forwardMessage`: Use this method to forward messages of any kind.
- `POST /getChat`: Use this method to get up to date information about the chat (current name of the user for…
- `POST /getChatAdministrators`: Use this method to get a list of administrators in a chat.
- `POST /getChatMember`: Use this method to get information about a member of a chat.
- `POST /getChatMembersCount`: Use this method to get the number of members in a chat.
- `POST /getFile`: Use this method to get basic info about a file and prepare it for downloading.

## Verify

Run `bun test` inside `packages/apisguru-apis-telegram.org-5.0.0-openapi/`.
