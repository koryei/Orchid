---
name: apisguru-apis-amazonaws-com-amplifyuibuilder-2021-08-11-openapi
description: Call the AWS Amplify UI Builder API (version 2021-08-11, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-amplifyuibuilder-2021-08-11-openapi. Use when a task mentions AWS Amplify UI Builder or operations such as ListComponents, CreateComponent, ListForms.
---

# AWS Amplify UI Builder

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Amplify UI Builder API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-amplifyuibuilder-2021-08-11-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-amplifyuibuilder-2021-08-11-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://amplifyuibuilder.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25)

- `ListComponents` — `GET /app/{appId}/environment/{environmentName}/components`: Retrieves a list of components for a specified Amplify app and backend environment.
- `CreateComponent` — `POST /app/{appId}/environment/{environmentName}/components`: Creates a new component for an Amplify app.
- `ListForms` — `GET /app/{appId}/environment/{environmentName}/forms`: Retrieves a list of forms for a specified Amplify app and backend environment.
- `CreateForm` — `POST /app/{appId}/environment/{environmentName}/forms`: Creates a new form for an Amplify app.
- `ListThemes` — `GET /app/{appId}/environment/{environmentName}/themes`: Retrieves a list of themes for a specified Amplify app and backend environment.
- `CreateTheme` — `POST /app/{appId}/environment/{environmentName}/themes`: Creates a theme to apply to the components in an Amplify app.
- `GetComponent` — `GET /app/{appId}/environment/{environmentName}/components/{id}`: Returns an existing component for an Amplify app.
- `DeleteComponent` — `DELETE /app/{appId}/environment/{environmentName}/components/{id}`: Deletes a component from an Amplify app.
- `UpdateComponent` — `PATCH /app/{appId}/environment/{environmentName}/components/{id}`: Updates an existing component.
- `GetForm` — `GET /app/{appId}/environment/{environmentName}/forms/{id}`: Returns an existing form for an Amplify app.
- `DeleteForm` — `DELETE /app/{appId}/environment/{environmentName}/forms/{id}`: Deletes a form from an Amplify app.
- `UpdateForm` — `PATCH /app/{appId}/environment/{environmentName}/forms/{id}`: Updates an existing form.
- `GetTheme` — `GET /app/{appId}/environment/{environmentName}/themes/{id}`: Returns an existing theme for an Amplify app.
- `DeleteTheme` — `DELETE /app/{appId}/environment/{environmentName}/themes/{id}`: Deletes a theme from an Amplify app.
- `UpdateTheme` — `PATCH /app/{appId}/environment/{environmentName}/themes/{id}`: Updates an existing theme.
- `ExchangeCodeForToken` — `POST /tokens/{provider}`: Exchanges an access code for a token.
- `ExportComponents` — `GET /export/app/{appId}/environment/{environmentName}/components`: Exports component configurations to code that is ready to integrate into an Amplify app.
- `ExportForms` — `GET /export/app/{appId}/environment/{environmentName}/forms`: Exports form configurations to code that is ready to integrate into an Amplify app.
- `ExportThemes` — `GET /export/app/{appId}/environment/{environmentName}/themes`: Exports theme configurations to code that is ready to integrate into an Amplify app.
- `GetCodegenJob` — `GET /app/{appId}/environment/{environmentName}/codegen-jobs/{id}`: Returns an existing code generation job.
- `GetMetadata` — `GET /app/{appId}/environment/{environmentName}/metadata`: Returns existing metadata for an Amplify app.
- `ListCodegenJobs` — `GET /app/{appId}/environment/{environmentName}/codegen-jobs`: Retrieves a list of code generation jobs for a specified Amplify app and backend environment.
- `StartCodegenJob` — `POST /app/{appId}/environment/{environmentName}/codegen-jobs`: Starts a code generation job for a specified Amplify app and backend environment.
- `PutMetadataFlag` — `PUT /app/{appId}/environment/{environmentName}/metadata/features/{featureName}`: Stores the metadata information about a feature on a form.
- `RefreshToken` — `POST /tokens/{provider}/refresh`: Refreshes a previously issued access token that might have expired.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-amplifyuibuilder-2021-08-11-openapi/`.
