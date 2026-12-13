---
name: apisguru-apis-apacta-com-0-0-42-openapi
description: Call the Apacta API (version 0.0.42, 290 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apacta.com-0.0.42-openapi. Use when a task mentions Apacta or operations such as GET /activities, POST /activities, DELETE /activities/bulkDelete.
---

# Apacta

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Apacta API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apacta.com-0.0.42-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apacta.com-0.0.42-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.apacta.com/api/v1`.
4. Authentication: API key (`X-Auth-Token`), API key (`apikey`).

## Operations (25 of 290 shown)

- `GET /activities`: Get a list of activities
- `POST /activities`: Create an activity
- `DELETE /activities/bulkDelete`: Bulk delete activities
- `PUT /activities/{activity_id}`: Edit an activity
- `DELETE /activities/{activity_id}`: Delete an activity
- `GET /cities`: Get list of cities supported in Apacta
- `GET /cities/{city_id}`: Get details about one city
- `GET /clocking_records`: Get a list of clocking records
- `POST /clocking_records`: Create clocking record for authenticated user
- `POST /clocking_records/checkout`: Checkout active clocking record for authenticated user
- `GET /clocking_records/{clocking_record_id}`: Details of 1 clockingrecord
- `PUT /clocking_records/{clocking_record_id}`: Edit a clocking record
- `DELETE /clocking_records/{clocking_record_id}`: Delete a clocking record
- `GET /companies`: Get a list of companies
- `GET /companies/subscription_self_service`: URL for subscription selfservice
- `GET /companies/{company_id}`: Details of 1 company
- `GET /companies/{company_id}/companies_integration_feature_settings`: List a company integration feature settings
- `POST /companies/{company_id}/companies_integration_feature_settings`: Add a company integration feature setting
- `GET /companies/{company_id}/companies_integration_feature_settings/{c_integration_feature_setting_id}`: View a company integration feature setting
- `PUT /companies/{company_id}/companies_integration_feature_settings/{c_integration_feature_setting_id}`: Edit a company integration feature setting
- `GET /companies/{company_id}/form_templates/`: Get a list of company form templates
- `GET /companies/{company_id}/form_templates/{form_template_id}`: Get a company form template
- `DELETE /companies/{company_id}/form_templates/{form_template_id}`: Delete a form template company
- `GET /companies/{company_id}/integration_feature_settings`: Get a list of integration feature settings
- `GET /companies/{company_id}/integration_feature_settings/{integration_feature_setting_id}`: Show details of 1 integration feature setting

## Verify

Run `bun test` inside `packages/apisguru-apis-apacta.com-0.0.42-openapi/`.
