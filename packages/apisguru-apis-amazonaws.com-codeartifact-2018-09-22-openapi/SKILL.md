---
name: apisguru-apis-amazonaws-com-codeartifact-2018-09-22-openapi
description: Call the CodeArtifact API (version 2018-09-22, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codeartifact-2018-09-22-openapi. Use when a task mentions CodeArtifact or operations such as AssociateExternalConnection, DisassociateExternalConnection, CopyPackageVersions.
---

# CodeArtifact

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CodeArtifact API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codeartifact-2018-09-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codeartifact-2018-09-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codeartifact.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 38 shown)

- `AssociateExternalConnection` — `POST /v1/repository/external-connection#domain&repository&external-connection`: Adds an existing external connection to a repository.
- `DisassociateExternalConnection` — `DELETE /v1/repository/external-connection#domain&repository&external-connection`: Removes an existing external connection from a repository.
- `CopyPackageVersions` — `POST /v1/package/versions/copy#domain&source-repository&destination-repository&format&package`: Copies package versions from one repository to another repository in the same domain.
- `DescribeDomain` — `GET /v1/domain#domain`: Returns a DomainDescription object that contains information about the requested domain.
- `CreateDomain` — `POST /v1/domain#domain`: Creates a domain.
- `DeleteDomain` — `DELETE /v1/domain#domain`: Deletes a domain.
- `DescribeRepository` — `GET /v1/repository#domain&repository`: Returns a RepositoryDescription object that contains detailed information about the requested…
- `UpdateRepository` — `PUT /v1/repository#domain&repository`: Update the properties of a repository.
- `CreateRepository` — `POST /v1/repository#domain&repository`: Creates a repository.
- `DeleteRepository` — `DELETE /v1/repository#domain&repository`: Deletes a repository.
- `GetDomainPermissionsPolicy` — `GET /v1/domain/permissions/policy#domain`: Returns the resource policy attached to the specified domain.
- `DeleteDomainPermissionsPolicy` — `DELETE /v1/domain/permissions/policy#domain`: Deletes the resource policy set on a domain.
- `DescribePackage` — `GET /v1/package#domain&repository&format&package`: Returns a PackageDescription object that contains information about the requested package.
- `PutPackageOriginConfiguration` — `POST /v1/package#domain&repository&format&package`: Sets the package origin configuration for a package.
- `DeletePackage` — `DELETE /v1/package#domain&repository&format&package`: Deletes a package and all associated package versions.
- `DeletePackageVersions` — `POST /v1/package/versions/delete#domain&repository&format&package`: Deletes one or more versions of a package.
- `DeleteRepositoryPermissionsPolicy` — `DELETE /v1/repository/permissions/policies#domain&repository`: Deletes the resource policy that is set on a repository.
- `DescribePackageVersion` — `GET /v1/package/version#domain&repository&format&package&version`: Returns a PackageVersionDescription object that contains information about the requested package…
- `DisposePackageVersions` — `POST /v1/package/versions/dispose#domain&repository&format&package`: Deletes the assets in package versions and sets the package versions' status to Disposed .
- `GetAuthorizationToken` — `POST /v1/authorization-token#domain`: Generates a temporary authorization token for accessing repositories in the domain.
- `GetPackageVersionAsset` — `GET /v1/package/version/asset#domain&repository&format&package&version&asset`: Returns an asset (or file) that is in a package.
- `GetPackageVersionReadme` — `GET /v1/package/version/readme#domain&repository&format&package&version`: Gets the readme file or descriptive text for a package version.
- `GetRepositoryEndpoint` — `GET /v1/repository/endpoint#domain&repository&format`: Returns the endpoint of a repository for a specific package format.
- `GetRepositoryPermissionsPolicy` — `GET /v1/repository/permissions/policy#domain&repository`: Returns the resource policy that is set on a repository.
- `PutRepositoryPermissionsPolicy` — `PUT /v1/repository/permissions/policy#domain&repository`: Sets the resource policy on a repository that specifies permissions to access it.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codeartifact-2018-09-22-openapi/`.
