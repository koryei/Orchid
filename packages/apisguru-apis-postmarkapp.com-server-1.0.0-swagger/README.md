# Postmark API

<!-- orchid-docs: polished -->

A small, typed TypeScript client for the Postmark API (version 1.0.0), the email
service at `postmarkapp.com`. It covers all 43 operations of the API: sending
email, reading bounces, searching inbound and outbound messages, message
statistics, templates, server settings and inbound rules.

The SDK has no runtime dependencies. It uses only web standards that already
exist in modern runtimes: `fetch`, `URL`, `Headers` and `AbortController`.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-postmarkapp.com-server-1.0.0-swagger` |
| **API version** | 1.0.0 |
| **Operations** | 43 |
| **Base URL** | `https://api.postmarkapp.com` (the OpenAPI document lists it as `//api.postmarkapp.com`) |
| **Authentication** | a server token, sent as the `X-Postmark-Server-Token` header |

## Install

The package lives in this repository at
`packages/apisguru-apis-postmarkapp.com-server-1.0.0-swagger/` and is marked
`private` in `package.json`, so you use it from the workspace instead of
installing it from a registry:

```ts
import { createClient } from "@orchid/apisguru-apis-postmarkapp.com-server-1.0.0-swagger";
```

The SDK needs nothing else. The MCP server (see below) uses `zod` for its input
schemas.

## Quick start

```ts
import { createClient } from "@orchid/apisguru-apis-postmarkapp.com-server-1.0.0-swagger";

const client = createClient({ serverToken: process.env.POSTMARK_SERVER_TOKEN });

// Send one email.
const sent = await client.sendEmail({
  From: "sender@example.com",
  To: "recipient@example.com",
  Subject: "Hello",
  TextBody: "This is a plain-text message.",
});
console.log(sent.MessageID);

// Read the first page of hard bounces.
const bounces = await client.getBounces({ count: 50, offset: 0, type: "HardBounce" });
console.log(bounces.TotalCount);

// Read the configuration of the server the token belongs to.
const server = await client.getCurrentServerConfiguration();
console.log(server.Name);
```

`createClient(options)` is the same as `new OrchidClient(options)`. Every
operation is a method on the client, and the method names and their arguments
are listed in the table further down.

## Client options

| Option | Default | What it does |
|---|---|---|
| `serverToken` | none | Server token sent as `X-Postmark-Server-Token`. |
| `baseUrl` | `https://api.postmarkapp.com` | API root. |
| `headers` | `{}` | Extra headers added to every request. |
| `timeoutMs` | `15000` | Timeout for one attempt, in milliseconds. |
| `maxRetries` | `2` | Retries for `429`, `502`, `503`, `504` and network failures. |
| `baseDelayMs` | `50` | Base delay between retries, in milliseconds. |
| `fetch` | `globalThis.fetch` | Your own fetch implementation, handy in tests. |

Every method also takes a last `options` argument with an `AbortSignal`:

```ts
const controller = new AbortController();
const stats = await client.getOutboundOverviewStatistics({ tag: "welcome" }, { signal: controller.signal });
```

## Errors and retries

- A non-2xx response throws `ApiError`, which carries `status` (the HTTP code)
  and `body` (the parsed error envelope, usually `{ ErrorCode, Message }`).
- `429`, `502`, `503` and `504` responses and network failures are retried. A
  `Retry-After` header is honoured, capped at 2 seconds.
- Other 4xx responses are not retried.
- A 2xx response with malformed JSON throws `ApiError` with status `200`.

## Safety checks

The client validates input before a request leaves the process:

- Path segments are URL-encoded, so a value such as `../../server` cannot
  escape the configured endpoint.
- The request URL must keep the origin and path prefix of `baseUrl`; other
  protocols and origins are rejected.
- Query names must be simple identifiers, and header values containing CRLF
  are rejected (header injection).
- Request bodies are checked for prototype-pollution keys and for size.

## MCP server

`src/mcp.ts` turns the same operations into Model Context Protocol (MCP) tools,
so an AI assistant can call the API. Tool names are the operation names in
snake case, for example `send_email`, `get_bounces` or `search_outbound_messages`.

```ts
import { createClient, createMcpServer } from "@orchid/apisguru-apis-postmarkapp.com-server-1.0.0-swagger";

const server = createMcpServer(createClient({ serverToken: process.env.POSTMARK_SERVER_TOKEN }));
const result = await server.callTool("get_delivery_stats", {});
console.log(result.content[0]?.text);
```

Each tool has a strict Zod input schema:

- Path parameters are flat fields named after the path, such as `bounceid`.
- Query endpoints take the query fields flat, plus `count` and `offset` for
  paging endpoints.
- Endpoints with a JSON body take it as `{ body: ... }`.

`MCP_TOOLS` is the catalogue bound to a default client, and `MCP_SERVER` is a
ready-made server instance.

## Operations

All 43 operations, in the order they appear in `SDK_ENDPOINTS`.

| HTTP | Path | Client method | What it does |
|---|---|---|---|
| `GET` | `/bounces` | `getBounces` | Get bounces |
| `GET` | `/bounces/{bounceid}` | `getSingleBounce` | Get a single bounce |
| `PUT` | `/bounces/{bounceid}/activate` | `activateBounce` | Activate a bounce |
| `GET` | `/bounces/{bounceid}/dump` | `getBounceDump` | Get bounce dump |
| `GET` | `/deliverystats` | `getDeliveryStats` | Get delivery stats |
| `POST` | `/email` | `sendEmail` | Send a single email |
| `POST` | `/email/batch` | `sendEmailBatch` | Send a batch of emails |
| `POST` | `/email/batchWithTemplates` | `sendEmailBatchWithTemplates` | Send a batch of email using templates |
| `POST` | `/email/withTemplate` | `sendEmailWithTemplate` | Send an email using a template |
| `GET` | `/messages/inbound` | `searchInboundMessages` | Inbound message search |
| `PUT` | `/messages/inbound/{messageid}/bypass` | `bypassRulesForInboundMessage` | Bypass rules for a blocked inbound message |
| `GET` | `/messages/inbound/{messageid}/details` | `getInboundMessageDetails` | Inbound message details |
| `PUT` | `/messages/inbound/{messageid}/retry` | `retryInboundMessageProcessing` | Retry a failed inbound message |
| `GET` | `/messages/outbound` | `searchOutboundMessages` | Outbound message search |
| `GET` | `/messages/outbound/clicks` | `searchClicksForOutboundMessages` | Clicks for all messages |
| `GET` | `/messages/outbound/clicks/{messageid}` | `getClicksForSingleOutboundMessage` | Retrieve message clicks |
| `GET` | `/messages/outbound/opens` | `searchOpensForOutboundMessages` | Opens for all messages |
| `GET` | `/messages/outbound/opens/{messageid}` | `getOpensForSingleOutboundMessage` | Retrieve message opens |
| `GET` | `/messages/outbound/{messageid}/details` | `getOutboundMessageDetails` | Outbound message details |
| `GET` | `/messages/outbound/{messageid}/dump` | `getOutboundMessageDump` | Outbound message dump |
| `GET` | `/server` | `getCurrentServerConfiguration` | Get server configuration |
| `PUT` | `/server` | `editCurrentServerConfiguration` | Edit server configuration |
| `GET` | `/stats/outbound` | `getOutboundOverviewStatistics` | Get outbound overview |
| `GET` | `/stats/outbound/bounces` | `getBounceCounts` | Get bounce counts |
| `GET` | `/stats/outbound/clicks` | `getOutboundClickCounts` | Get click counts |
| `GET` | `/stats/outbound/clicks/browserfamilies` | `getOutboundClickCountsByBrowserFamily` | Get browser usage by family |
| `GET` | `/stats/outbound/clicks/location` | `getOutboundClickCountsByLocation` | Get clicks by body location |
| `GET` | `/stats/outbound/clicks/platforms` | `getOutboundClickCountsByPlatform` | Get browser platform usage |
| `GET` | `/stats/outbound/opens` | `getOutboundOpenCounts` | Get email open counts |
| `GET` | `/stats/outbound/opens/emailclients` | `getOutboundOpenCountsByEmailClient` | Get email client usage |
| `GET` | `/stats/outbound/opens/platforms` | `getOutboundOpenCountsByPlatform` | Get email platform usage |
| `GET` | `/stats/outbound/sends` | `getSentCounts` | Get sent counts |
| `GET` | `/stats/outbound/spam` | `getSpamComplaints` | Get spam complaints |
| `GET` | `/stats/outbound/tracked` | `getTrackedEmailCounts` | Get tracked email counts |
| `GET` | `/templates` | `listTemplates` | Get the templates of this server |
| `POST` | `/templates` | `createTemplate` | Create a template |
| `POST` | `/templates/validate` | `testTemplateContent` | Test template content |
| `DELETE` | `/templates/{templateIdOrAlias}` | `deleteTemplate` | Delete a template |
| `GET` | `/templates/{templateIdOrAlias}` | `getSingleTemplate` | Get a template |
| `PUT` | `/templates/{templateIdOrAlias}` | `updateTemplate` | Update a template |
| `GET` | `/triggers/inboundrules` | `listInboundRules` | List inbound rule triggers |
| `POST` | `/triggers/inboundrules` | `createInboundRule` | Create an inbound rule trigger |
| `DELETE` | `/triggers/inboundrules/{triggerid}` | `deleteInboundRule` | Delete a single trigger |

## Tests

From this folder run `bun test`. The suite covers the SDK against a mock HTTP
server, the MCP tool handlers, retries, aborts, hostile paths and headers, and a
benchmark of the hot paths.

See also: [`SKILL.md`](SKILL.md), a short guide written for AI assistants.
