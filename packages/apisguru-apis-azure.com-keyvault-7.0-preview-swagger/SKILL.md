---
name: apisguru-apis-azure-com-keyvault-7-0-preview-swagger
description: Call the KeyVaultClient API (version 7.0-preview, 78 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-keyvault-7.0-preview-swagger. Use when a task mentions KeyVaultClient or operations such as GetCertificates, GetCertificateContacts, SetCertificateContacts.
---

# KeyVaultClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the KeyVaultClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-keyvault-7.0-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-keyvault-7.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 78 shown)

- `GetCertificates` — `GET /certificates`: List certificates in a specified key vault
- `GetCertificateContacts` — `GET /certificates/contacts`: Lists the certificate contacts for a specified key vault.
- `SetCertificateContacts` — `PUT /certificates/contacts`: Sets the certificate contacts for the specified key vault.
- `DeleteCertificateContacts` — `DELETE /certificates/contacts`: Deletes the certificate contacts for a specified key vault.
- `GetCertificateIssuers` — `GET /certificates/issuers`: List certificate issuers for a specified key vault.
- `GetCertificateIssuer` — `GET /certificates/issuers/{issuer-name}`: Lists the specified certificate issuer.
- `SetCertificateIssuer` — `PUT /certificates/issuers/{issuer-name}`: Sets the specified certificate issuer.
- `DeleteCertificateIssuer` — `DELETE /certificates/issuers/{issuer-name}`: Deletes the specified certificate issuer.
- `UpdateCertificateIssuer` — `PATCH /certificates/issuers/{issuer-name}`: Updates the specified certificate issuer.
- `RestoreCertificate` — `POST /certificates/restore`: Restores a backed up certificate to a vault.
- `DeleteCertificate` — `DELETE /certificates/{certificate-name}`: Deletes a certificate from a specified key vault.
- `BackupCertificate` — `POST /certificates/{certificate-name}/backup`: Backs up the specified certificate.
- `CreateCertificate` — `POST /certificates/{certificate-name}/create`: Creates a new certificate.
- `ImportCertificate` — `POST /certificates/{certificate-name}/import`: Imports a certificate into a specified key vault.
- `GetCertificateOperation` — `GET /certificates/{certificate-name}/pending`: Gets the creation operation of a certificate.
- `DeleteCertificateOperation` — `DELETE /certificates/{certificate-name}/pending`: Deletes the creation operation for a specific certificate.
- `UpdateCertificateOperation` — `PATCH /certificates/{certificate-name}/pending`: Updates a certificate operation.
- `MergeCertificate` — `POST /certificates/{certificate-name}/pending/merge`: Merges a certificate or a certificate chain with a key pair existing on the server.
- `GetCertificatePolicy` — `GET /certificates/{certificate-name}/policy`: Lists the policy for a certificate.
- `UpdateCertificatePolicy` — `PATCH /certificates/{certificate-name}/policy`: Updates the policy for a certificate.
- `GetCertificateVersions` — `GET /certificates/{certificate-name}/versions`: List the versions of a certificate.
- `GetCertificate` — `GET /certificates/{certificate-name}/{certificate-version}`: Gets information about a certificate.
- `UpdateCertificate` — `PATCH /certificates/{certificate-name}/{certificate-version}`: Updates the specified attributes associated with the given certificate.
- `GetDeletedCertificates` — `GET /deletedcertificates`: Lists the deleted certificates in the specified vault currently available for recovery.
- `GetDeletedCertificate` — `GET /deletedcertificates/{certificate-name}`: Retrieves information about the specified deleted certificate.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-keyvault-7.0-preview-swagger/`.
