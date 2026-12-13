---
name: apisguru-apis-amazonaws-com-glacier-2012-06-01-openapi
description: Call the Amazon Glacier API (version 2012-06-01, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-glacier-2012-06-01-openapi. Use when a task mentions Amazon Glacier or operations such as ListParts, UploadMultipartPart, CompleteMultipartUpload.
---

# Amazon Glacier

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Glacier API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-glacier-2012-06-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-glacier-2012-06-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://glacier.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `ListParts` — `GET /{accountId}/vaults/{vaultName}/multipart-uploads/{uploadId}`: This operation lists the parts of an archive that have been uploaded in a specific multipart upload.
- `UploadMultipartPart` — `PUT /{accountId}/vaults/{vaultName}/multipart-uploads/{uploadId}`: This operation uploads a part of an archive.
- `CompleteMultipartUpload` — `POST /{accountId}/vaults/{vaultName}/multipart-uploads/{uploadId}`: You call this operation to inform Amazon S3 Glacier (Glacier) that all the archive parts have been…
- `AbortMultipartUpload` — `DELETE /{accountId}/vaults/{vaultName}/multipart-uploads/{uploadId}`: This operation aborts a multipart upload identified by the upload ID.
- `GetVaultLock` — `GET /{accountId}/vaults/{vaultName}/lock-policy`: This operation retrieves the following attributes from the lock-policy subresource set on the…
- `InitiateVaultLock` — `POST /{accountId}/vaults/{vaultName}/lock-policy`: This operation initiates the vault locking process by doing the following: Installing a vault lock…
- `AbortVaultLock` — `DELETE /{accountId}/vaults/{vaultName}/lock-policy`: This operation aborts the vault locking process if the vault lock is not in the Locked state.
- `AddTagsToVault` — `POST /{accountId}/vaults/{vaultName}/tags#operation=add`: This operation adds the specified tags to a vault.
- `CompleteVaultLock` — `POST /{accountId}/vaults/{vaultName}/lock-policy/{lockId}`: This operation completes the vault locking process by transitioning the vault lock from the…
- `DescribeVault` — `GET /{accountId}/vaults/{vaultName}`: This operation returns information about a vault, including the vault's Amazon Resource Name…
- `CreateVault` — `PUT /{accountId}/vaults/{vaultName}`: This operation creates a new vault with the specified name.
- `DeleteVault` — `DELETE /{accountId}/vaults/{vaultName}`: This operation deletes a vault.
- `DeleteArchive` — `DELETE /{accountId}/vaults/{vaultName}/archives/{archiveId}`: This operation deletes an archive from a vault.
- `GetVaultAccessPolicy` — `GET /{accountId}/vaults/{vaultName}/access-policy`: This operation retrieves the access-policy subresource set on the vault; for more information on…
- `SetVaultAccessPolicy` — `PUT /{accountId}/vaults/{vaultName}/access-policy`: This operation configures an access policy for a vault and will overwrite an existing policy.
- `DeleteVaultAccessPolicy` — `DELETE /{accountId}/vaults/{vaultName}/access-policy`: This operation deletes the access policy associated with the specified vault.
- `GetVaultNotifications` — `GET /{accountId}/vaults/{vaultName}/notification-configuration`: This operation retrieves the notification-configuration subresource of the specified vault.
- `SetVaultNotifications` — `PUT /{accountId}/vaults/{vaultName}/notification-configuration`: This operation configures notifications that will be sent when specific events happen to a vault.
- `DeleteVaultNotifications` — `DELETE /{accountId}/vaults/{vaultName}/notification-configuration`: This operation deletes the notification configuration set for a vault.
- `DescribeJob` — `GET /{accountId}/vaults/{vaultName}/jobs/{jobId}`: This operation returns information about a job you previously initiated, including the job…
- `GetDataRetrievalPolicy` — `GET /{accountId}/policies/data-retrieval`: This operation returns the current data retrieval policy for the account and region specified in…
- `SetDataRetrievalPolicy` — `PUT /{accountId}/policies/data-retrieval`: This operation sets and then enacts a data retrieval policy in the region specified in the PUT…
- `GetJobOutput` — `GET /{accountId}/vaults/{vaultName}/jobs/{jobId}/output`: This operation downloads the output of the job you initiated using InitiateJob .
- `ListJobs` — `GET /{accountId}/vaults/{vaultName}/jobs`: This operation lists jobs for a vault, including jobs that are in-progress and jobs that have…
- `InitiateJob` — `POST /{accountId}/vaults/{vaultName}/jobs`: This operation initiates a job of the specified type, which can be a select, an archival…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-glacier-2012-06-01-openapi/`.
