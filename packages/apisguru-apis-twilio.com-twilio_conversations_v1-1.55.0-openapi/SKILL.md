---
name: apisguru-apis-twilio-com-twilio-conversations-v1-1-55-0-openapi
description: Call the Twilio - Conversations API (version 1.55.0, 101 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioconversationsv1-1.55.0-openapi. Use when a task mentions Twilio - Conversations or operations such as FetchConfiguration, UpdateConfiguration, ListConfigurationAddress.
---

# Twilio - Conversations

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Conversations API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_conversations_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_conversations_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://conversations.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 101 shown)

- `FetchConfiguration` — `GET /v1/Configuration`: Fetch the global configuration of conversations on your account
- `UpdateConfiguration` — `POST /v1/Configuration`: Update the global configuration of conversations on your account
- `ListConfigurationAddress` — `GET /v1/Configuration/Addresses`: Retrieve a list of address configurations for an account
- `CreateConfigurationAddress` — `POST /v1/Configuration/Addresses`: Create a new address configuration
- `FetchConfigurationAddress` — `GET /v1/Configuration/Addresses/{Sid}`: Fetch an address configuration
- `UpdateConfigurationAddress` — `POST /v1/Configuration/Addresses/{Sid}`: Update an existing address configuration
- `DeleteConfigurationAddress` — `DELETE /v1/Configuration/Addresses/{Sid}`: Remove an existing address configuration
- `FetchConfigurationWebhook` — `GET /v1/Configuration/Webhooks`
- `UpdateConfigurationWebhook` — `POST /v1/Configuration/Webhooks`
- `ListConversation` — `GET /v1/Conversations`: Retrieve a list of conversations in your account's default service
- `CreateConversation` — `POST /v1/Conversations`: Create a new conversation in your account's default service
- `ListConversationMessage` — `GET /v1/Conversations/{ConversationSid}/Messages`: Retrieve a list of all messages in the conversation
- `CreateConversationMessage` — `POST /v1/Conversations/{ConversationSid}/Messages`: Add a new message to the conversation
- `ListConversationMessageReceipt` — `GET /v1/Conversations/{ConversationSid}/Messages/{MessageSid}/Receipts`: Retrieve a list of all delivery and read receipts of the conversation message
- `FetchConversationMessageReceipt` — `GET /v1/Conversations/{ConversationSid}/Messages/{MessageSid}/Receipts/{Sid}`: Fetch the delivery and read receipts of the conversation message
- `FetchConversationMessage` — `GET /v1/Conversations/{ConversationSid}/Messages/{Sid}`: Fetch a message from the conversation
- `UpdateConversationMessage` — `POST /v1/Conversations/{ConversationSid}/Messages/{Sid}`: Update an existing message in the conversation
- `DeleteConversationMessage` — `DELETE /v1/Conversations/{ConversationSid}/Messages/{Sid}`: Remove a message from the conversation
- `ListConversationParticipant` — `GET /v1/Conversations/{ConversationSid}/Participants`: Retrieve a list of all participants of the conversation
- `CreateConversationParticipant` — `POST /v1/Conversations/{ConversationSid}/Participants`: Add a new participant to the conversation
- `FetchConversationParticipant` — `GET /v1/Conversations/{ConversationSid}/Participants/{Sid}`: Fetch a participant of the conversation
- `UpdateConversationParticipant` — `POST /v1/Conversations/{ConversationSid}/Participants/{Sid}`: Update an existing participant in the conversation
- `DeleteConversationParticipant` — `DELETE /v1/Conversations/{ConversationSid}/Participants/{Sid}`: Remove a participant from the conversation
- `ListConversationScopedWebhook` — `GET /v1/Conversations/{ConversationSid}/Webhooks`: Retrieve a list of all webhooks scoped to the conversation
- `CreateConversationScopedWebhook` — `POST /v1/Conversations/{ConversationSid}/Webhooks`: Create a new webhook scoped to the conversation

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_conversations_v1-1.55.0-openapi/`.
