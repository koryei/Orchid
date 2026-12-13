---
name: apisguru-apis-googleapis-com-forms-v1-openapi
description: Call the Google Forms API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-forms-v1-openapi. Use when a task mentions Google Forms API or operations such as forms.forms.create, forms.forms.get, forms.forms.responses.list.
---

# Google Forms API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Forms API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-forms-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-forms-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://forms.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `forms.forms.create` — `POST /v1/forms`: Create a new form using the title given in the provided form message in the request.
- `forms.forms.get` — `GET /v1/forms/{formId}`: Get a form.
- `forms.forms.responses.list` — `GET /v1/forms/{formId}/responses`: List a form's responses.
- `forms.forms.responses.get` — `GET /v1/forms/{formId}/responses/{responseId}`: Get one response from the form.
- `forms.forms.watches.list` — `GET /v1/forms/{formId}/watches`: Return a list of the watches owned by the invoking project.
- `forms.forms.watches.create` — `POST /v1/forms/{formId}/watches`: Create a new watch.
- `forms.forms.watches.delete` — `DELETE /v1/forms/{formId}/watches/{watchId}`: Delete a watch.
- `forms.forms.watches.renew` — `POST /v1/forms/{formId}/watches/{watchId}:renew`: Renew an existing watch for seven days.
- `forms.forms.batchUpdate` — `POST /v1/forms/{formId}:batchUpdate`: Change the form with a batch of updates.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-forms-v1-openapi/`.
