---
name: apisguru-apis-amazonaws-com-apigateway-2015-07-09-openapi
description: Call the Amazon API Gateway API (version 2015-07-09, 120 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-apigateway-2015-07-09-openapi. Use when a task mentions Amazon API Gateway or operations such as GetApiKeys, CreateApiKey, GetAuthorizers.
---

# Amazon API Gateway

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon API Gateway API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-apigateway-2015-07-09-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-apigateway-2015-07-09-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apigateway.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 120 shown)

- `GetApiKeys` — `GET /apikeys`: Gets information about the current ApiKeys resource.
- `CreateApiKey` — `POST /apikeys`: Create an ApiKey resource.
- `GetAuthorizers` — `GET /restapis/{restapi_id}/authorizers`: Describe an existing Authorizers resource.
- `CreateAuthorizer` — `POST /restapis/{restapi_id}/authorizers`: Adds a new Authorizer resource to an existing RestApi resource.
- `GetBasePathMappings` — `GET /domainnames/{domain_name}/basepathmappings`: Represents a collection of BasePathMapping resources.
- `CreateBasePathMapping` — `POST /domainnames/{domain_name}/basepathmappings`: Creates a new BasePathMapping resource.
- `GetDeployments` — `GET /restapis/{restapi_id}/deployments`: Gets information about a Deployments collection.
- `CreateDeployment` — `POST /restapis/{restapi_id}/deployments`: Creates a Deployment resource, which makes a specified RestApi callable over the internet.
- `GetDocumentationParts` — `GET /restapis/{restapi_id}/documentation/parts`: Gets documentation parts.
- `ImportDocumentationParts` — `PUT /restapis/{restapi_id}/documentation/parts`: Imports documentation parts
- `CreateDocumentationPart` — `POST /restapis/{restapi_id}/documentation/parts`: Creates a documentation part.
- `GetDocumentationVersions` — `GET /restapis/{restapi_id}/documentation/versions`: Gets documentation versions.
- `CreateDocumentationVersion` — `POST /restapis/{restapi_id}/documentation/versions`: Creates a documentation version
- `GetDomainNames` — `GET /domainnames`: Represents a collection of DomainName resources.
- `CreateDomainName` — `POST /domainnames`: Creates a new domain name.
- `GetModels` — `GET /restapis/{restapi_id}/models`: Describes existing Models defined for a RestApi resource.
- `CreateModel` — `POST /restapis/{restapi_id}/models`: Adds a new Model resource to an existing RestApi resource.
- `GetRequestValidators` — `GET /restapis/{restapi_id}/requestvalidators`: Gets the RequestValidators collection of a given RestApi.
- `CreateRequestValidator` — `POST /restapis/{restapi_id}/requestvalidators`: Creates a RequestValidator of a given RestApi.
- `CreateResource` — `POST /restapis/{restapi_id}/resources/{parent_id}`: Creates a Resource resource.
- `GetRestApis` — `GET /restapis`: Lists the RestApis resources for your collection.
- `CreateRestApi` — `POST /restapis`: Creates a new RestApi resource.
- `GetStages` — `GET /restapis/{restapi_id}/stages`: Gets information about one or more Stage resources.
- `CreateStage` — `POST /restapis/{restapi_id}/stages`: Creates a new Stage resource that references a pre-existing Deployment for the API.
- `GetUsagePlans` — `GET /usageplans`: Gets all the usage plans of the caller's account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-apigateway-2015-07-09-openapi/`.
