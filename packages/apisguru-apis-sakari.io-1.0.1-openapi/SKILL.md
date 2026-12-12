---
name: apisguru-apis-sakari-io-1-0-1-openapi
description: Call the Sakari API (version 1.0.1, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sakari.io-1.0.1-openapi. Use when a task mentions Sakari or operations such as auth.token, campaigns.fetchAll, campaigns.create.
---

# Sakari

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sakari API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sakari.io-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sakari.io-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.sakari.io`.
4. Authentication: OAuth 2.0 (`sakariauth`).

## Operations (25 of 26 shown)

- `auth.token` — `POST /oauth2/token`: Get token for accessing APIs
- `campaigns.fetchAll` — `GET /v1/accounts/{accountId}/campaigns`: Fetch campaigns
- `campaigns.create` — `POST /v1/accounts/{accountId}/campaigns`: Create campaign
- `campaigns.fetch` — `GET /v1/accounts/{accountId}/campaigns/{campaignId}`: Fetch campaign by ID
- `campaigns.update` — `PUT /v1/accounts/{accountId}/campaigns/{campaignId}`: Updates a campaign
- `campaigns.remove` — `DELETE /v1/accounts/{accountId}/campaigns/{campaignId}`: Deletes a campaign
- `contacts.fetchAll` — `GET /v1/accounts/{accountId}/contacts`: Fetch contacts
- `contacts.create` — `POST /v1/accounts/{accountId}/contacts`: Create contact
- `contacts.fetch` — `GET /v1/accounts/{accountId}/contacts/{contactId}`: Fetch contact by ID
- `contacts.update` — `PUT /v1/accounts/{accountId}/contacts/{contactId}`: Updates a contact
- `contacts.remove` — `DELETE /v1/accounts/{accountId}/contacts/{contactId}`: Deletes a contact
- `conversations.fetchAll` — `GET /v1/accounts/{accountId}/conversations`: Fetch conversations
- `conversations.fetch` — `GET /v1/accounts/{accountId}/conversations/{conversationId}`: Fetch conversation by ID
- `conversations.close` — `PUT /v1/accounts/{accountId}/conversations/{conversationId}/close`: Closes a conversation
- `messages.fetchAll` — `GET /v1/accounts/{accountId}/messages`: Fetch messages
- `messages.send` — `POST /v1/accounts/{accountId}/messages`: Send Messages
- `messages.fetch` — `GET /v1/accounts/{accountId}/messages/{messageId}`: Fetch message by id
- `templates.fetchAll` — `GET /v1/accounts/{accountId}/templates`: Fetch templates
- `templates.create` — `POST /v1/accounts/{accountId}/templates`: Create template
- `templates.fetch` — `GET /v1/accounts/{accountId}/templates/{templateId}`: Fetch template by ID
- `templates.update` — `PUT /v1/accounts/{accountId}/templates/{templateId}`: Updates a template
- `templates.remove` — `DELETE /v1/accounts/{accountId}/templates/{templateId}`: Deletes a template
- `webhooks.fetchAll` — `GET /v1/accounts/{accountId}/webhooks`: Fetch active webhooks
- `webhooks.subscribe` — `POST /v1/accounts/{accountId}/webhooks`: Subscribe to message events
- `webhooks.unsubscribe` — `DELETE /v1/accounts/{accountId}/webhooks/{url}`: Unsubscribe to message events

## Verify

Run `bun test` inside `packages/apisguru-apis-sakari.io-1.0.1-openapi/`.
