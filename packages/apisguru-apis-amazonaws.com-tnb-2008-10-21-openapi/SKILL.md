---
name: apisguru-apis-amazonaws-com-tnb-2008-10-21-openapi
description: Call the AWS Telco Network Builder API (version 2008-10-21, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-tnb-2008-10-21-openapi. Use when a task mentions AWS Telco Network Builder or operations such as CancelSolNetworkOperation, ListSolFunctionPackages, CreateSolFunctionPackage.
---

# AWS Telco Network Builder

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Telco Network Builder API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-tnb-2008-10-21-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-tnb-2008-10-21-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://tnb.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `CancelSolNetworkOperation` — `POST /sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}/cancel`: Cancels a network operation.
- `ListSolFunctionPackages` — `GET /sol/vnfpkgm/v1/vnf_packages`: Lists information about function packages.
- `CreateSolFunctionPackage` — `POST /sol/vnfpkgm/v1/vnf_packages`: Creates a function package.
- `ListSolNetworkInstances` — `GET /sol/nslcm/v1/ns_instances`: Lists your network instances.
- `CreateSolNetworkInstance` — `POST /sol/nslcm/v1/ns_instances`: Creates a network instance.
- `ListSolNetworkPackages` — `GET /sol/nsd/v1/ns_descriptors`: Lists network packages.
- `CreateSolNetworkPackage` — `POST /sol/nsd/v1/ns_descriptors`: Creates a network package.
- `GetSolFunctionPackage` — `GET /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}`: Gets the details of an individual function package, such as the operational state and whether the…
- `DeleteSolFunctionPackage` — `DELETE /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}`: Deletes a function package.
- `UpdateSolFunctionPackage` — `PATCH /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}`: Updates the operational state of function package.
- `GetSolNetworkInstance` — `GET /sol/nslcm/v1/ns_instances/{nsInstanceId}`: Gets the details of the network instance.
- `DeleteSolNetworkInstance` — `DELETE /sol/nslcm/v1/ns_instances/{nsInstanceId}`: Deletes a network instance.
- `GetSolNetworkPackage` — `GET /sol/nsd/v1/ns_descriptors/{nsdInfoId}`: Gets the details of a network package.
- `DeleteSolNetworkPackage` — `DELETE /sol/nsd/v1/ns_descriptors/{nsdInfoId}`: Deletes network package.
- `UpdateSolNetworkPackage` — `PATCH /sol/nsd/v1/ns_descriptors/{nsdInfoId}`: Updates the operational state of a network package.
- `GetSolFunctionInstance` — `GET /sol/vnflcm/v1/vnf_instances/{vnfInstanceId}`: Gets the details of a network function instance, including the instantation state and metadata…
- `GetSolFunctionPackageContent` — `GET /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content#Accept`: Gets the contents of a function package.
- `GetSolFunctionPackageDescriptor` — `GET /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/vnfd#Accept`: Gets a function package descriptor in a function package.
- `GetSolNetworkOperation` — `GET /sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}`: Gets the details of a network operation, including the tasks involved in the network operation and…
- `GetSolNetworkPackageContent` — `GET /sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content#Accept`: Gets the contents of a network package.
- `GetSolNetworkPackageDescriptor` — `GET /sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd`: Gets the content of the network service descriptor.
- `InstantiateSolNetworkInstance` — `POST /sol/nslcm/v1/ns_instances/{nsInstanceId}/instantiate`: Instantiates a network instance.
- `ListSolFunctionInstances` — `GET /sol/vnflcm/v1/vnf_instances`: Lists network function instances.
- `ListSolNetworkOperations` — `GET /sol/nslcm/v1/ns_lcm_op_occs`: Lists details for a network operation, including when the operation started and the status of the…
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists tags for AWS TNB resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-tnb-2008-10-21-openapi/`.
