---
name: apisguru-apis-thesmsworks-co-uk-1-8-0-swagger
description: Call the The SMS Works API API (version 1.8.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-thesmsworks.co.uk-1.8.0-swagger. Use when a task mentions The SMS Works API or operations such as POST /batch/any, POST /batch/schedule, POST /batch/send.
---

# The SMS Works API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The SMS Works API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-thesmsworks.co.uk-1.8.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-thesmsworks.co.uk-1.8.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.thesmsworks.co.uk/v1`.
4. Authentication: API key (`JWT`).

## Operations (18)

- `POST /batch/any`: Sends a collection of unique SMS messages.
- `POST /batch/schedule`: Schedules a batch of SMS messages to be sent at the date time you specify
- `POST /batch/send`: Send a single SMS message to multiple recipients.
- `GET /batch/{batchid}`: Retrieve all messages in a batch with the given batch ID
- `DELETE /batches/schedule/{batchid}`: Cancels a scheduled SMS message
- `GET /credits/balance`: Returns the number of credits currently available on the account
- `sendFlashMessage` — `POST /message/flash`: Sends an SMS flash message, which appears on the recipients lock screen
- `POST /message/schedule`: Schedules an SMS message to be sent at the date-time you specify
- `POST /message/send`: Send an SMS Message
- `POST /messages`: Retrieve up to 1000 messages matching your search criteria
- `POST /messages/failed`: Get failed messages matching your search criteria
- `POST /messages/inbox`: Get unread uncoming messages matching your search criteria
- `GET /messages/schedule`: Returns a list of messages scheduled from your account, comprising any messages scheduled in the…
- `DELETE /messages/schedule/{messageid}`: Cancels a scheduled SMS message
- `GET /messages/{messageid}`: Retrieve a logged message by the message ID
- `DELETE /messages/{messageid}`: Delete the message with the mathcing messageid
- `GET /utils/errors/{errorcode}`: Returns a sample error object for the given error code.
- `GET /utils/test`: Returns the customer ID to the caller

## Verify

Run `bun test` inside `packages/apisguru-apis-thesmsworks.co.uk-1.8.0-swagger/`.
