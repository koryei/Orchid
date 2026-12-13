---
name: apisguru-apis-amazonaws-com-panorama-2019-07-24-openapi
description: Call the AWS Panorama API (version 2019-07-24, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-panorama-2019-07-24-openapi. Use when a task mentions AWS Panorama or operations such as ListApplicationInstances, CreateApplicationInstance, ListDevicesJobs.
---

# AWS Panorama

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Panorama API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-panorama-2019-07-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-panorama-2019-07-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://panorama.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `ListApplicationInstances` — `GET /application-instances`: Returns a list of application instances.
- `CreateApplicationInstance` — `POST /application-instances`: Creates an application instance and deploys it to a device.
- `ListDevicesJobs` — `GET /jobs`: Returns a list of jobs.
- `CreateJobForDevices` — `POST /jobs`: Creates a job to run on a device.
- `ListNodeFromTemplateJobs` — `GET /packages/template-job`: Returns a list of camera stream node jobs.
- `CreateNodeFromTemplateJob` — `POST /packages/template-job`: Creates a camera stream node.
- `ListPackages` — `GET /packages`: Returns a list of packages.
- `CreatePackage` — `POST /packages`: Creates a package and storage location in an Amazon S3 access point.
- `ListPackageImportJobs` — `GET /packages/import-jobs`: Returns a list of package import jobs.
- `CreatePackageImportJob` — `POST /packages/import-jobs`: Imports a node package.
- `DescribeDevice` — `GET /devices/{DeviceId}`: Returns information about a device.
- `UpdateDeviceMetadata` — `PUT /devices/{DeviceId}`: Updates a device's metadata.
- `DeleteDevice` — `DELETE /devices/{DeviceId}`: Deletes a device.
- `DeletePackage` — `DELETE /packages/{PackageId}`: Deletes a package.
- `RegisterPackageVersion` — `PUT /packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}`: Registers a package version.
- `DeregisterPackageVersion` — `DELETE /packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}`: Deregisters a package version.
- `DescribeApplicationInstance` — `GET /application-instances/{ApplicationInstanceId}`: Returns information about an application instance on a device.
- `RemoveApplicationInstance` — `DELETE /application-instances/{ApplicationInstanceId}`: Removes an application instance.
- `DescribeApplicationInstanceDetails` — `GET /application-instances/{ApplicationInstanceId}/details`: Returns information about an application instance's configuration manifest.
- `DescribeDeviceJob` — `GET /jobs/{JobId}`: Returns information about a device job.
- `DescribeNode` — `GET /nodes/{NodeId}`: Returns information about a node.
- `DescribeNodeFromTemplateJob` — `GET /packages/template-job/{JobId}`: Returns information about a job to create a camera stream node.
- `DescribePackage` — `GET /packages/metadata/{PackageId}`: Returns information about a package.
- `DescribePackageImportJob` — `GET /packages/import-jobs/{JobId}`: Returns information about a package import job.
- `DescribePackageVersion` — `GET /packages/metadata/{PackageId}/versions/{PackageVersion}`: Returns information about a package version.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-panorama-2019-07-24-openapi/`.
