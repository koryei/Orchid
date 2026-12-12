---
name: apisguru-apis-googleapis-com-gmail-v1-openapi
description: Call the Gmail API API (version v1, 79 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gmail-v1-openapi. Use when a task mentions Gmail API or operations such as gmail.users.drafts.list, gmail.users.drafts.create, gmail.users.drafts.send.
---

# Gmail API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gmail API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gmail-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gmail-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gmail.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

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

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gmail-v1-openapi/`.
