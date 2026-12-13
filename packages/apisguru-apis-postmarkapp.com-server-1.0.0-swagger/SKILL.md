---
name: apisguru-apis-postmarkapp-com-server-1-0-0-swagger
description: Send email and read Postmark account data (bounces, messages, stats, templates, inbound rules) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-postmarkapp.com-server-1.0.0-swagger. Use when a task mentions Postmark, transactional email, email bounces, email templates or inbound email rules.
---

# Postmark API

<!-- orchid-docs: polished -->

A typed TypeScript client and an MCP (Model Context Protocol) server for the
Postmark API, version 1.0.0. It covers all 43 operations of the API.

- SDK: `src/client.ts`. `SDK_ENDPOINTS` lists every operation.
- MCP tools: `src/mcp.ts`. `MCP_TOOLS` has one tool per operation.
- Base URL: `https://api.postmarkapp.com` by default (the OpenAPI document
  lists `//api.postmarkapp.com`).
- Authentication: a server token, passed as `serverToken` and sent in the
  `X-Postmark-Server-Token` header.

## When to use this

Use this package when a task needs to talk to Postmark instead of writing raw
HTTP calls. Typical trigger phrases:

- "Send a transactional email" or "send a welcome email" → `sendEmail`,
  `sendEmailWithTemplate`.
- "Send the same email to a list of recipients" → `sendEmailBatch`,
  `sendEmailBatchWithTemplates`.
- "Why did this address bounce?" or "reactivate a bounced address" →
  `getBounces`, `getSingleBounce`, `activateBounce`, `getBounceDump`.
- "Search inbound mail" or "retry a failed inbound message" →
  `searchInboundMessages`, `getInboundMessageDetails`,
  `retryInboundMessageProcessing`, `bypassRulesForInboundMessage`.
- "Search sent messages" or "who opened my email" → `searchOutboundMessages`,
  `searchOpensForOutboundMessages`, `getOpensForSingleOutboundMessage`.
- "Who clicked a link in my email" → `searchClicksForOutboundMessages`,
  `getClicksForSingleOutboundMessage`.
- "Show delivery, open, click, bounce or spam statistics" →
  `getOutboundOverviewStatistics`, `getBounceCounts`,
  `getOutboundOpenCounts`, `getSpamComplaints` and the other `get*Counts`
  methods.
- "Create or update an email template" → `listTemplates`, `createTemplate`,
  `getSingleTemplate`, `updateTemplate`, `deleteTemplate`,
  `testTemplateContent`.
- "Change the server settings or webhook URLs" →
  `getCurrentServerConfiguration`, `editCurrentServerConfiguration`.
- "Allow an inbound address" → `listInboundRules`, `createInboundRule`,
  `deleteInboundRule`.

## How to use it

SDK:

```ts
import { createClient } from "@orchid/apisguru-apis-postmarkapp.com-server-1.0.0-swagger";

const client = createClient({ serverToken: process.env.POSTMARK_SERVER_TOKEN });
const sent = await client.sendEmail({
  From: "sender@example.com",
  To: "recipient@example.com",
  Subject: "Hello",
  TextBody: "Hello from Orchid.",
});
console.log(sent.MessageID);
```

MCP:

```ts
import { createClient, createMcpServer } from "@orchid/apisguru-apis-postmarkapp.com-server-1.0.0-swagger";

const server = createMcpServer(createClient({ serverToken: process.env.POSTMARK_SERVER_TOKEN }));
const tools = server.listTools(); // one tool per operation
const result = await server.callTool("get_bounces", { count: 50, offset: 0 });
console.log(result.content[0]?.text);
```

Tool names are operation names in snake case (`get_bounces`, `send_email`).
Inputs are strict: path parameters are flat fields, query endpoints take the
query fields flat, and body endpoints take `{ body: ... }`.

## Things to know

- Non-2xx responses throw `ApiError` with `status` and `body`.
- `429`, `502`, `503` and `504` responses are retried (default 2 retries), and
  `Retry-After` is honoured up to 2 seconds.
- Each call accepts a last `options` argument with an `AbortSignal`.
- `count` and `offset` are required by the paging endpoints, for example
  `getBounces` and `listTemplates`.

## Verify

Run `bun test` inside
`packages/apisguru-apis-postmarkapp.com-server-1.0.0-swagger/`.
