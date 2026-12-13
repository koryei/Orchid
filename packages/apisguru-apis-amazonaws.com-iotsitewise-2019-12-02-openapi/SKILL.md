---
name: apisguru-apis-amazonaws-com-iotsitewise-2019-12-02-openapi
description: Call the AWS IoT SiteWise API (version 2019-12-02, 73 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotsitewise-2019-12-02-openapi. Use when a task mentions AWS IoT SiteWise or operations such as AssociateAssets, AssociateTimeSeriesToAssetProperty, BatchAssociateProjectAssets.
---

# AWS IoT SiteWise

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT SiteWise API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotsitewise-2019-12-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotsitewise-2019-12-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iotsitewise.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 73 shown)

- `AssociateAssets` — `POST /assets/{assetId}/associate`: Associates a child asset with the given parent asset through a hierarchy defined in the parent…
- `AssociateTimeSeriesToAssetProperty` — `POST /timeseries/associate/#alias&assetId&propertyId`: Associates a time series (data stream) with an asset property.
- `BatchAssociateProjectAssets` — `POST /projects/{projectId}/assets/associate`: Associates a group (batch) of assets with an IoT SiteWise Monitor project.
- `BatchDisassociateProjectAssets` — `POST /projects/{projectId}/assets/disassociate`: Disassociates a group (batch) of assets from an IoT SiteWise Monitor project.
- `BatchGetAssetPropertyAggregates` — `POST /properties/batch/aggregates`: Gets aggregated values (for example, average, minimum, and maximum) for one or more asset…
- `BatchGetAssetPropertyValue` — `POST /properties/batch/latest`: Gets the current value for one or more asset properties.
- `BatchGetAssetPropertyValueHistory` — `POST /properties/batch/history`: Gets the historical values for one or more asset properties.
- `BatchPutAssetPropertyValue` — `POST /properties`: Sends a list of asset property values to IoT SiteWise.
- `ListAccessPolicies` — `GET /access-policies`: Retrieves a paginated list of access policies for an identity (an IAM Identity Center user, an IAM…
- `CreateAccessPolicy` — `POST /access-policies`: Creates an access policy that grants the specified identity (IAM Identity Center user, IAM…
- `ListAssets` — `GET /assets`: Retrieves a paginated list of asset summaries.
- `CreateAsset` — `POST /assets`: Creates an asset from an existing asset model.
- `ListAssetModels` — `GET /asset-models`: Retrieves a paginated list of summaries of all asset models.
- `CreateAssetModel` — `POST /asset-models`: Creates an asset model from specified property and hierarchy definitions.
- `ListBulkImportJobs` — `GET /jobs`: Retrieves a paginated list of bulk import job requests.
- `CreateBulkImportJob` — `POST /jobs`: Defines a job to ingest data to IoT SiteWise from Amazon S3.
- `CreateDashboard` — `POST /dashboards`: Creates a dashboard in an IoT SiteWise Monitor project.
- `ListGateways` — `GET /20200301/gateways`: Retrieves a paginated list of gateways.
- `CreateGateway` — `POST /20200301/gateways`: Creates a gateway, which is a virtual or edge device that delivers industrial data streams from…
- `ListPortals` — `GET /portals`: Retrieves a paginated list of IoT SiteWise Monitor portals.
- `CreatePortal` — `POST /portals`: Creates a portal, which can contain projects and dashboards.
- `CreateProject` — `POST /projects`: Creates a project in the specified portal.
- `DescribeAccessPolicy` — `GET /access-policies/{accessPolicyId}`: Describes an access policy, which specifies an identity's access to an IoT SiteWise Monitor portal…
- `UpdateAccessPolicy` — `PUT /access-policies/{accessPolicyId}`: Updates an existing access policy that specifies an identity's access to an IoT SiteWise Monitor…
- `DeleteAccessPolicy` — `DELETE /access-policies/{accessPolicyId}`: Deletes an access policy that grants the specified identity access to the specified IoT SiteWise…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotsitewise-2019-12-02-openapi/`.
