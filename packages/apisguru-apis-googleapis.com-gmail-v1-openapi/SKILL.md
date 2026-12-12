---
name: apisguru-apis-googleapis-com-gmail-v1-openapi
description: Call the Gmail API (version v1, 79 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gmail-v1-openapi. Use when a task mentions Gmail, Gmail mailbox data, or operations such as gmail.users.messages.send, gmail.users.drafts.list, gmail.users.labels.create.
---

# Gmail API

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task needs to read or change a Gmail mailbox: messages, drafts, threads, labels, attachments, or account settings. It gives you a typed, dependency-free client and ready-made MCP tools instead of hand-written HTTP calls.

Trigger phrases that should bring you here:

- "Send an email from Gmail" or "send a draft" → `gmail.users.messages.send`, `gmail.users.drafts.send`.
- "List my unread messages", "search the mailbox", "read a message" → `gmail.users.messages.list`, `gmail.users.messages.get`.
- "Move this message to the trash", "restore it" → `gmail.users.messages.trash`, `gmail.users.messages.untrash`.
- "Delete these messages", "label them in bulk" → `gmail.users.messages.batchDelete`, `gmail.users.messages.batchModify`.
- "Create a draft", "update a draft" → `gmail.users.drafts.create`, `gmail.users.drafts.update`.
- "Create or rename a label" → `gmail.users.labels.create`, `gmail.users.labels.update`, `gmail.users.labels.patch`.
- "What changed in the mailbox since..." → `gmail.users.history.list`.
- "Who am I signed in as", "how many messages do I have" → `gmail.users.getProfile`.
- "Download an attachment" → `gmail.users.messages.attachments.get`.
- "Set up a vacation responder", "change my send-as alias", "add a filter", "forward mail" → `gmail.users.settings.updateVacation`, `gmail.users.settings.sendAs.list`, `gmail.users.settings.filters.create`, `gmail.users.settings.updateAutoForwarding`.
- "Watch the mailbox for new mail" or "stop watching" → `gmail.users.watch`, `gmail.users.stop`.

Do not use it for calendar, drive or contacts work: this package covers only the Gmail API.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gmail-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one typed method per operation, such as `messagesSend(userId, body)`.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gmail-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names replace dots with underscores, so `gmail.users.messages.send` becomes `gmail_users_messages_send`.
3. Base URL: `https://gmail.googleapis.com/`. Use `me` as `userId` for the signed-in account.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`). Pass `accessToken` or `tokenProvider` to `OrchidClient`.
5. Failures throw `ApiError` with `status` and `body`. 429, 502, 503 and 504 responses are retried, and hostile path parameters, headers or payloads throw `SecurityError`.

## Operations (25 of 79 shown)

- `gmail.users.drafts.list` — `GET /gmail/v1/users/{userId}/drafts`: Lists the drafts in the user's mailbox.
- `gmail.users.drafts.create` — `POST /gmail/v1/users/{userId}/drafts`: Creates a new draft with the DRAFT label.
- `gmail.users.drafts.send` — `POST /gmail/v1/users/{userId}/drafts/send`: Sends the specified, existing draft to the recipients in the To, Cc, and Bcc headers.
- `gmail.users.drafts.get` — `GET /gmail/v1/users/{userId}/drafts/{id}`: Gets the specified draft.
- `gmail.users.drafts.update` — `PUT /gmail/v1/users/{userId}/drafts/{id}`: Replaces a draft's content.
- `gmail.users.drafts.delete` — `DELETE /gmail/v1/users/{userId}/drafts/{id}`: Immediately and permanently deletes the specified draft.
- `gmail.users.history.list` — `GET /gmail/v1/users/{userId}/history`: Lists the history of all changes to the given mailbox.
- `gmail.users.labels.list` — `GET /gmail/v1/users/{userId}/labels`: Lists all labels in the user's mailbox.
- `gmail.users.labels.create` — `POST /gmail/v1/users/{userId}/labels`: Creates a new label.
- `gmail.users.labels.get` — `GET /gmail/v1/users/{userId}/labels/{id}`: Gets the specified label.
- `gmail.users.labels.update` — `PUT /gmail/v1/users/{userId}/labels/{id}`: Updates the specified label.
- `gmail.users.labels.delete` — `DELETE /gmail/v1/users/{userId}/labels/{id}`: Immediately and permanently deletes the specified label and removes it from any messages and…
- `gmail.users.labels.patch` — `PATCH /gmail/v1/users/{userId}/labels/{id}`: Patch the specified label.
- `gmail.users.messages.list` — `GET /gmail/v1/users/{userId}/messages`: Lists the messages in the user's mailbox.
- `gmail.users.messages.insert` — `POST /gmail/v1/users/{userId}/messages`: Directly inserts a message into only this user's mailbox similar to IMAP APPEND, bypassing most…
- `gmail.users.messages.batchDelete` — `POST /gmail/v1/users/{userId}/messages/batchDelete`: Deletes many messages by message ID.
- `gmail.users.messages.batchModify` — `POST /gmail/v1/users/{userId}/messages/batchModify`: Modifies the labels on the specified messages.
- `gmail.users.messages.import` — `POST /gmail/v1/users/{userId}/messages/import`: Imports a message into only this user's mailbox, with standard email delivery scanning and…
- `gmail.users.messages.send` — `POST /gmail/v1/users/{userId}/messages/send`: Sends the specified message to the recipients in the To, Cc, and Bcc headers.
- `gmail.users.messages.get` — `GET /gmail/v1/users/{userId}/messages/{id}`: Gets the specified message.
- `gmail.users.messages.delete` — `DELETE /gmail/v1/users/{userId}/messages/{id}`: Immediately and permanently deletes the specified message.
- `gmail.users.messages.modify` — `POST /gmail/v1/users/{userId}/messages/{id}/modify`: Modifies the labels on the specified message.
- `gmail.users.messages.trash` — `POST /gmail/v1/users/{userId}/messages/{id}/trash`: Moves the specified message to the trash.
- `gmail.users.messages.untrash` — `POST /gmail/v1/users/{userId}/messages/{id}/untrash`: Removes the specified message from the trash.
- `gmail.users.messages.attachments.get` — `GET /gmail/v1/users/{userId}/messages/{messageId}/attachments/{id}`: Gets the specified message attachment.

The other operations are listed in `SDK_ENDPOINTS`.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gmail-v1-openapi/`.
