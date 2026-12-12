---
name: apisguru-apis-amazonaws-com-acm-2015-12-08-openapi
description: Call the AWS Certificate Manager API (version 2015-12-08, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-acm-2015-12-08-openapi. Use when a task mentions AWS Certificate Manager or operations such as AddTagsToCertificate, DeleteCertificate, DescribeCertificate.
---

# AWS Certificate Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Certificate Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-acm-2015-12-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-acm-2015-12-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://acm.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `AddTagsToCertificate` — `POST /#X-Amz-Target=CertificateManager.AddTagsToCertificate`: Adds one or more tags to an ACM certificate.
- `DeleteCertificate` — `POST /#X-Amz-Target=CertificateManager.DeleteCertificate`: Deletes a certificate and its associated private key.
- `DescribeCertificate` — `POST /#X-Amz-Target=CertificateManager.DescribeCertificate`: Returns detailed metadata about the specified ACM certificate.
- `ExportCertificate` — `POST /#X-Amz-Target=CertificateManager.ExportCertificate`: Exports a private certificate issued by a private certificate authority (CA) for use anywhere.
- `GetAccountConfiguration` — `POST /#X-Amz-Target=CertificateManager.GetAccountConfiguration`: Returns the account configuration options associated with an Amazon Web Services account.
- `GetCertificate` — `POST /#X-Amz-Target=CertificateManager.GetCertificate`: Retrieves an Amazon-issued certificate and its certificate chain.
- `ImportCertificate` — `POST /#X-Amz-Target=CertificateManager.ImportCertificate`: Imports a certificate into Certificate Manager (ACM) to use with services that are integrated with…
- `ListCertificates` — `POST /#X-Amz-Target=CertificateManager.ListCertificates`: Retrieves a list of certificate ARNs and domain names.
- `ListTagsForCertificate` — `POST /#X-Amz-Target=CertificateManager.ListTagsForCertificate`: Lists the tags that have been applied to the ACM certificate.
- `PutAccountConfiguration` — `POST /#X-Amz-Target=CertificateManager.PutAccountConfiguration`: Adds or modifies account-level configurations in ACM.
- `RemoveTagsFromCertificate` — `POST /#X-Amz-Target=CertificateManager.RemoveTagsFromCertificate`: Remove one or more tags from an ACM certificate.
- `RenewCertificate` — `POST /#X-Amz-Target=CertificateManager.RenewCertificate`: Renews an eligible ACM certificate.
- `RequestCertificate` — `POST /#X-Amz-Target=CertificateManager.RequestCertificate`: Requests an ACM certificate for use with other Amazon Web Services services.
- `ResendValidationEmail` — `POST /#X-Amz-Target=CertificateManager.ResendValidationEmail`: Resends the email that requests domain ownership validation.
- `UpdateCertificateOptions` — `POST /#X-Amz-Target=CertificateManager.UpdateCertificateOptions`: Updates a certificate.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-acm-2015-12-08-openapi/`.
