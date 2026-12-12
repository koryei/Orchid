---
name: apisguru-apis-amazonaws-com-appsync-2017-07-25-openapi
description: Call the AWS AppSync API (version 2017-07-25, 60 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appsync-2017-07-25-openapi. Use when a task mentions AWS AppSync or operations such as GetApiAssociation, AssociateApi, DisassociateApi.
---

# AWS AppSync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS AppSync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appsync-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appsync-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appsync.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 60 shown)

- `GetApiAssociation` — `GET /v1/domainnames/{domainName}/apiassociation`: Retrieves an ApiAssociation object.
- `AssociateApi` — `POST /v1/domainnames/{domainName}/apiassociation`: Maps an endpoint to your custom domain.
- `DisassociateApi` — `DELETE /v1/domainnames/{domainName}/apiassociation`: Removes an ApiAssociation object from a custom domain.
- `AssociateMergedGraphqlApi` — `POST /v1/sourceApis/{sourceApiIdentifier}/mergedApiAssociations`: Creates an association between a Merged API and source API using the source API's identifier.
- `AssociateSourceGraphqlApi` — `POST /v1/mergedApis/{mergedApiIdentifier}/sourceApiAssociations`: Creates an association between a Merged API and source API using the Merged API's identifier.
- `GetApiCache` — `GET /v1/apis/{apiId}/ApiCaches`: Retrieves an ApiCache object.
- `CreateApiCache` — `POST /v1/apis/{apiId}/ApiCaches`: Creates a cache for the GraphQL API.
- `DeleteApiCache` — `DELETE /v1/apis/{apiId}/ApiCaches`: Deletes an ApiCache object.
- `ListApiKeys` — `GET /v1/apis/{apiId}/apikeys`: Lists the API keys for a given API.
- `CreateApiKey` — `POST /v1/apis/{apiId}/apikeys`: Creates a unique key that you can distribute to clients who invoke your API.
- `ListDataSources` — `GET /v1/apis/{apiId}/datasources`: Lists the data sources for a given API.
- `CreateDataSource` — `POST /v1/apis/{apiId}/datasources`: Creates a DataSource object.
- `ListDomainNames` — `GET /v1/domainnames`: Lists multiple custom domain names.
- `CreateDomainName` — `POST /v1/domainnames`: Creates a custom DomainName object.
- `ListFunctions` — `GET /v1/apis/{apiId}/functions`: List multiple functions.
- `CreateFunction` — `POST /v1/apis/{apiId}/functions`: Creates a Function object.
- `ListGraphqlApis` — `GET /v1/apis`: Lists your GraphQL APIs.
- `CreateGraphqlApi` — `POST /v1/apis`: Creates a GraphqlApi object.
- `ListResolvers` — `GET /v1/apis/{apiId}/types/{typeName}/resolvers`: Lists the resolvers for a given API and type.
- `CreateResolver` — `POST /v1/apis/{apiId}/types/{typeName}/resolvers`: Creates a Resolver object.
- `CreateType` — `POST /v1/apis/{apiId}/types`: Creates a Type object.
- `UpdateApiKey` — `POST /v1/apis/{apiId}/apikeys/{id}`: Updates an API key.
- `DeleteApiKey` — `DELETE /v1/apis/{apiId}/apikeys/{id}`: Deletes an API key.
- `GetDataSource` — `GET /v1/apis/{apiId}/datasources/{name}`: Retrieves a DataSource object.
- `UpdateDataSource` — `POST /v1/apis/{apiId}/datasources/{name}`: Updates a DataSource object.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appsync-2017-07-25-openapi/`.
