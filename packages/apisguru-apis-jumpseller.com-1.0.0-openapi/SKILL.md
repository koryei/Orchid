---
name: apisguru-apis-jumpseller-com-1-0-0-openapi
description: Call the Jumpseller API API (version 1.0.0, 142 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-jumpseller.com-1.0.0-openapi. Use when a task mentions Jumpseller API or operations such as GET /categories.json, POST /categories.json, GET /categories/count.json.
---

# Jumpseller API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Jumpseller API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-jumpseller.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-jumpseller.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.jumpseller.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 142 shown)

- `GET /categories.json`: Retrieve all Categories.
- `POST /categories.json`: Create a new Category.
- `GET /categories/count.json`: Count all Categories.
- `GET /categories/{id}.json`: Retrieve a single Category.
- `PUT /categories/{id}.json`: Modify an existing Category.
- `DELETE /categories/{id}.json`: Delete an existing Category.
- `GET /checkout_custom_fields.json`: Retrieve all Checkout Custom Fields.
- `POST /checkout_custom_fields.json`: Create a new CheckoutCustomField.
- `GET /checkout_custom_fields/{id}.json`: Retrieve a single CheckoutCustomField.
- `PUT /checkout_custom_fields/{id}.json`: Update a CheckoutCustomField.
- `DELETE /checkout_custom_fields/{id}.json`: Delete an existing CheckoutCustomField.
- `GET /countries.json`: Retrieve all Countries.
- `GET /countries/{country_code}.json`: Retrieve a single Country information.
- `GET /countries/{country_code}/regions.json`: Retrieve all Regions from a single Country.
- `GET /countries/{country_code}/regions/{region_code}.json`: Retrieve a single Region information object.
- `GET /custom_fields.json`: Retrieve all Store's Custom Fields.
- `POST /custom_fields.json`: Create a new Custom Field.
- `GET /custom_fields/{id}.json`: Retrieve a single CustomField.
- `PUT /custom_fields/{id}.json`: Update a CustomField.
- `DELETE /custom_fields/{id}.json`: Delete an existing CustomField.
- `GET /custom_fields/{id}/select_options.json`: Retrieve all Store's Custom Fields.
- `POST /custom_fields/{id}/select_options.json`: Create a new Custom Field Select Option.
- `GET /custom_fields/{id}/select_options/{custom_field_select_option_id}.json`: Retrieve a single SelectOption from a CustomField.
- `PUT /custom_fields/{id}/select_options/{custom_field_select_option_id}.json`: Update a SelectOption from a CustomField.
- `DELETE /custom_fields/{id}/select_options/{custom_field_select_option_id}.json`: Delete an existing CustomFieldSelectOption.

## Verify

Run `bun test` inside `packages/apisguru-apis-jumpseller.com-1.0.0-openapi/`.
