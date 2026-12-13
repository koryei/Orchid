---
name: apisguru-apis-googleapis-com-apigee-v1-openapi
description: Call the Apigee API API (version v1, 120 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-apigee-v1-openapi. Use when a task mentions Apigee API or operations such as apigee.organizations.create, apigee.organizations.instances.reportStatus, apigee.organizations.sites.apidocs.getDocumentation.
---

# Apigee API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Apigee API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-apigee-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-apigee-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apigee.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 120 shown)

- `apigee.organizations.create` — `POST /v1/organizations`: Creates an Apigee organization.
- `apigee.organizations.instances.reportStatus` — `POST /v1/{instance}:reportStatus`: Reports the latest status for a runtime instance.
- `apigee.organizations.sites.apidocs.getDocumentation` — `GET /v1/{name}`: Gets the documentation for the specified catalog item.
- `apigee.organizations.sites.apidocs.update` — `PUT /v1/{name}`: Updates a catalog item.
- `apigee.organizations.sharedflows.revisions.updateSharedFlowRevision` — `POST /v1/{name}`: Updates a shared flow revision.
- `apigee.organizations.sites.apidocs.delete` — `DELETE /v1/{name}`: Deletes a catalog item.
- `apigee.organizations.sites.apidocs.updateDocumentation` — `PATCH /v1/{name}`: Updates the documentation for the specified catalog item.
- `apigee.organizations.developers.apps.attributes` — `POST /v1/{name}/attributes`: Updates attributes for a developer app.
- `apigee.organizations.environments.keystores.aliases.getCertificate` — `GET /v1/{name}/certificate`: Gets the certificate from an alias in PEM-encoded form.
- `apigee.organizations.environments.keystores.aliases.csr` — `GET /v1/{name}/csr`: Generates a PKCS 10 Certificate Signing Request for the private key in an alias.
- `apigee.organizations.environments.apis.revisions.debugsessions.deleteData` — `DELETE /v1/{name}/data`: Deletes the data from a debug session.
- `apigee.organizations.environments.sharedflows.revisions.getDeployments` — `GET /v1/{name}/deployments`: Gets the deployment of a shared flow revision and actual state reported by runtime pods.
- `apigee.organizations.environments.sharedflows.revisions.deploy` — `POST /v1/{name}/deployments`: Deploys a revision of a shared flow.
- `apigee.organizations.environments.sharedflows.revisions.undeploy` — `DELETE /v1/{name}/deployments`: Undeploys a shared flow revision from an environment.
- `apigee.organizations.environments.apis.revisions.deployments.generateDeployChangeReport` — `POST /v1/{name}/deployments:generateDeployChangeReport`: Generates a report for a dry run analysis of a DeployApiProxy request without committing the…
- `apigee.organizations.environments.apis.revisions.deployments.generateUndeployChangeReport` — `POST /v1/{name}/deployments:generateUndeployChangeReport`: Generates a report for a dry run analysis of an UndeployApiProxy request without committing the…
- `apigee.organizations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `apigee.organizations.instances.natAddresses.activate` — `POST /v1/{name}:activate`: Activates the NAT address.
- `apigee.organizations.developers.balance.adjust` — `POST /v1/{name}:adjust`: Adjust the prepaid balance for the developer.
- `apigee.organizations.developers.balance.credit` — `POST /v1/{name}:credit`: Credits the account balance for the developer.
- `apigee.organizations.environments.securityActions.disable` — `POST /v1/{name}:disable`: Disable a SecurityAction.
- `apigee.organizations.environments.securityActions.enable` — `POST /v1/{name}:enable`: Enable a SecurityAction.
- `apigee.organizations.developers.subscriptions.expire` — `POST /v1/{name}:expire`: Expires an API product subscription immediately.
- `apigee.organizations.environments.archiveDeployments.generateDownloadUrl` — `POST /v1/{name}:generateDownloadUrl`: Generates a signed URL for downloading the original zip file used to create an Archive Deployment.
- `apigee.organizations.getProjectMapping` — `GET /v1/{name}:getProjectMapping`: Gets the project ID and region for an Apigee organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-apigee-v1-openapi/`.
