---
name: apisguru-apis-surevoip-co-uk-9dcb0dc8-openapi
description: Call the The SureVoIP RESTful API API (version 9dcb0dc8, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi. Use when a task mentions The SureVoIP RESTful API or operations such as GET /, GET /announcements, POST /announcements.
---

# The SureVoIP RESTful API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The SureVoIP RESTful API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.surevoip.co.uk`.
4. Authentication: HTTP Basic (`BasicAuth`), OAuth 2.0 (`OAuth2`), OpenID Connect (`OpenIDConnect`).

## Operations (25 of 28 shown)

- `GET /`: List global resources
- `GET /announcements`: List global announcements
- `POST /announcements`: Add a new announcement audio file
- `GET /areacodes`: List areacodes
- `GET /billing`: List global billing detail
- `GET /calls`: Validate a phone number by calling it once
- `POST /calls`: Create phone calls with or without announcements and scheduled hangups
- `GET /charges`: List charges
- `POST /charges`: Create charges for invoices
- `GET /contacts`: List contacts
- `GET /customers`: List all customers or find your own account
- `getCustomer` — `GET /customers/{account}`: Represents a customer
- `GET /customers/{account}/announcements`: List of announcement audio files
- `GET /customers/{account}/announcements/{announcement_id}`: Represents an announcement audio file
- `DELETE /customers/{account}/announcements/{announcement_id}`: Delete an announcement audio file
- `GET /faxes`: List global ongoing faxes
- `GET /hosted`: List Hosted VoIP domains
- `GET /ip-address`: Return the IP address from where your API request originated
- `GET /mobile`: List mobile accounts
- `GET /numbers`: List available SureVoIP Ofcom number allocations for purchase
- `GET /numbers/areacodes`: Search available numbers by areacode
- `GET /partners`: List SureVoIP Partner accounts
- `GET /porting`: List ported numbers
- `GET /service-status`: List all Service Status messages
- `GET /sip`: List all SIP accounts

## Verify

Run `bun test` inside `packages/apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi/`.
