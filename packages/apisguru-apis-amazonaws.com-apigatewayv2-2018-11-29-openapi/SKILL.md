---
name: apisguru-apis-amazonaws-com-apigatewayv2-2018-11-29-openapi
description: Call the AmazonApiGatewayV2 API (version 2018-11-29, 72 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi. Use when a task mentions AmazonApiGatewayV2 or operations such as GetApis, ImportApi, CreateApi.
---

# AmazonApiGatewayV2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmazonApiGatewayV2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apigateway.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 72 shown)

- `GetApis` — `GET /v2/apis`: Gets a collection of Api resources.
- `ImportApi` — `PUT /v2/apis`: Imports an API.
- `CreateApi` — `POST /v2/apis`: Creates an Api resource.
- `GetApiMappings` — `GET /v2/domainnames/{domainName}/apimappings`: Gets API mappings.
- `CreateApiMapping` — `POST /v2/domainnames/{domainName}/apimappings`: Creates an API mapping.
- `GetAuthorizers` — `GET /v2/apis/{apiId}/authorizers`: Gets the Authorizers for an API.
- `CreateAuthorizer` — `POST /v2/apis/{apiId}/authorizers`: Creates an Authorizer for an API.
- `GetDeployments` — `GET /v2/apis/{apiId}/deployments`: Gets the Deployments for an API.
- `CreateDeployment` — `POST /v2/apis/{apiId}/deployments`: Creates a Deployment for an API.
- `GetDomainNames` — `GET /v2/domainnames`: Gets the domain names for an AWS account.
- `CreateDomainName` — `POST /v2/domainnames`: Creates a domain name.
- `GetIntegrations` — `GET /v2/apis/{apiId}/integrations`: Gets the Integrations for an API.
- `CreateIntegration` — `POST /v2/apis/{apiId}/integrations`: Creates an Integration.
- `GetIntegrationResponses` — `GET /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses`: Gets the IntegrationResponses for an Integration.
- `CreateIntegrationResponse` — `POST /v2/apis/{apiId}/integrations/{integrationId}/integrationresponses`: Creates an IntegrationResponses.
- `GetModels` — `GET /v2/apis/{apiId}/models`: Gets the Models for an API.
- `CreateModel` — `POST /v2/apis/{apiId}/models`: Creates a Model for an API.
- `GetRoutes` — `GET /v2/apis/{apiId}/routes`: Gets the Routes for an API.
- `CreateRoute` — `POST /v2/apis/{apiId}/routes`: Creates a Route for an API.
- `GetRouteResponses` — `GET /v2/apis/{apiId}/routes/{routeId}/routeresponses`: Gets the RouteResponses for a Route.
- `CreateRouteResponse` — `POST /v2/apis/{apiId}/routes/{routeId}/routeresponses`: Creates a RouteResponse for a Route.
- `GetStages` — `GET /v2/apis/{apiId}/stages`: Gets the Stages for an API.
- `CreateStage` — `POST /v2/apis/{apiId}/stages`: Creates a Stage for an API.
- `GetVpcLinks` — `GET /v2/vpclinks`: Gets a collection of VPC links.
- `CreateVpcLink` — `POST /v2/vpclinks`: Creates a VPC link.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/`.
