---
name: apisguru-apis-kubernetes-io-unversioned-swagger
description: Call the Kubernetes API (version unversioned, 845 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-kubernetes.io-unversioned-swagger. Use when a task mentions Kubernetes or operations such as getServiceAccountIssuerOpenIDConfiguration, getCoreAPIVersions, getCoreV1APIResources.
---

# Kubernetes

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Kubernetes API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-kubernetes.io-unversioned-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-kubernetes.io-unversioned-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//kubernetes.local`.
4. Authentication: API key (`BearerToken`).

## Operations (25 of 845 shown)

- `getServiceAccountIssuerOpenIDConfiguration` — `GET /.well-known/openid-configuration/`: get service account issuer OpenID configuration, also known as the 'OIDC discovery doc'
- `getCoreAPIVersions` — `GET /api/`: get available API versions
- `getCoreV1APIResources` — `GET /api/v1/`: get available resources
- `listCoreV1ComponentStatus` — `GET /api/v1/componentstatuses`: list objects of kind ComponentStatus
- `readCoreV1ComponentStatus` — `GET /api/v1/componentstatuses/{name}`: read the specified ComponentStatus
- `listCoreV1ConfigMapForAllNamespaces` — `GET /api/v1/configmaps`: list or watch objects of kind ConfigMap
- `listCoreV1EndpointsForAllNamespaces` — `GET /api/v1/endpoints`: list or watch objects of kind Endpoints
- `listCoreV1EventForAllNamespaces` — `GET /api/v1/events`: list or watch objects of kind Event
- `listCoreV1LimitRangeForAllNamespaces` — `GET /api/v1/limitranges`: list or watch objects of kind LimitRange
- `listCoreV1Namespace` — `GET /api/v1/namespaces`: list or watch objects of kind Namespace
- `createCoreV1Namespace` — `POST /api/v1/namespaces`: create a Namespace
- `createCoreV1NamespacedBinding` — `POST /api/v1/namespaces/{namespace}/bindings`: create a Binding
- `listCoreV1NamespacedConfigMap` — `GET /api/v1/namespaces/{namespace}/configmaps`: list or watch objects of kind ConfigMap
- `createCoreV1NamespacedConfigMap` — `POST /api/v1/namespaces/{namespace}/configmaps`: create a ConfigMap
- `deleteCoreV1CollectionNamespacedConfigMap` — `DELETE /api/v1/namespaces/{namespace}/configmaps`: delete collection of ConfigMap
- `readCoreV1NamespacedConfigMap` — `GET /api/v1/namespaces/{namespace}/configmaps/{name}`: read the specified ConfigMap
- `replaceCoreV1NamespacedConfigMap` — `PUT /api/v1/namespaces/{namespace}/configmaps/{name}`: replace the specified ConfigMap
- `deleteCoreV1NamespacedConfigMap` — `DELETE /api/v1/namespaces/{namespace}/configmaps/{name}`: delete a ConfigMap
- `patchCoreV1NamespacedConfigMap` — `PATCH /api/v1/namespaces/{namespace}/configmaps/{name}`: partially update the specified ConfigMap
- `listCoreV1NamespacedEndpoints` — `GET /api/v1/namespaces/{namespace}/endpoints`: list or watch objects of kind Endpoints
- `createCoreV1NamespacedEndpoints` — `POST /api/v1/namespaces/{namespace}/endpoints`: create Endpoints
- `deleteCoreV1CollectionNamespacedEndpoints` — `DELETE /api/v1/namespaces/{namespace}/endpoints`: delete collection of Endpoints
- `readCoreV1NamespacedEndpoints` — `GET /api/v1/namespaces/{namespace}/endpoints/{name}`: read the specified Endpoints
- `replaceCoreV1NamespacedEndpoints` — `PUT /api/v1/namespaces/{namespace}/endpoints/{name}`: replace the specified Endpoints
- `deleteCoreV1NamespacedEndpoints` — `DELETE /api/v1/namespaces/{namespace}/endpoints/{name}`: delete Endpoints

## Verify

Run `bun test` inside `packages/apisguru-apis-kubernetes.io-unversioned-swagger/`.
