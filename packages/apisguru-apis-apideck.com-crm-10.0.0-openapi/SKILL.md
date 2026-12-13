---
name: apisguru-apis-apideck-com-crm-10-0-0-openapi
description: Call the CRM API API (version 10.0.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-crm-10.0.0-openapi. Use when a task mentions CRM API or operations such as activitiesAll, activitiesAdd, activitiesOne.
---

# CRM API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CRM API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-crm-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-crm-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`), API key (`applicationId`), API key (`consumerId`).

## Operations (25 of 40 shown)

- `activitiesAll` — `GET /crm/activities`: List activities
- `activitiesAdd` — `POST /crm/activities`: Create activity
- `activitiesOne` — `GET /crm/activities/{id}`: Get activity
- `activitiesDelete` — `DELETE /crm/activities/{id}`: Delete activity
- `activitiesUpdate` — `PATCH /crm/activities/{id}`: Update activity
- `companiesAll` — `GET /crm/companies`: List companies
- `companiesAdd` — `POST /crm/companies`: Create company
- `companiesOne` — `GET /crm/companies/{id}`: Get company
- `companiesDelete` — `DELETE /crm/companies/{id}`: Delete company
- `companiesUpdate` — `PATCH /crm/companies/{id}`: Update company
- `contactsAll` — `GET /crm/contacts`: List contacts
- `contactsAdd` — `POST /crm/contacts`: Create contact
- `contactsOne` — `GET /crm/contacts/{id}`: Get contact
- `contactsDelete` — `DELETE /crm/contacts/{id}`: Delete contact
- `contactsUpdate` — `PATCH /crm/contacts/{id}`: Update contact
- `leadsAll` — `GET /crm/leads`: List leads
- `leadsAdd` — `POST /crm/leads`: Create lead
- `leadsOne` — `GET /crm/leads/{id}`: Get lead
- `leadsDelete` — `DELETE /crm/leads/{id}`: Delete lead
- `leadsUpdate` — `PATCH /crm/leads/{id}`: Update lead
- `notesAll` — `GET /crm/notes`: List notes
- `notesAdd` — `POST /crm/notes`: Create note
- `notesOne` — `GET /crm/notes/{id}`: Get note
- `notesDelete` — `DELETE /crm/notes/{id}`: Delete note
- `notesUpdate` — `PATCH /crm/notes/{id}`: Update note

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-crm-10.0.0-openapi/`.
