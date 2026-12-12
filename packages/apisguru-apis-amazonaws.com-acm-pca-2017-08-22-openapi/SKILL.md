---
name: apisguru-apis-amazonaws-com-acm-pca-2017-08-22-openapi
description: Call the AWS Certificate Manager Private Certificate Authority API (version 2017-08-22, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-acm-pca-2017-08-22-openapi. Use when a task mentions AWS Certificate Manager Private Certificate Authority or operations such as CreateCertificateAuthority, CreateCertificateAuthorityAuditReport, CreatePermission.
---

# AWS Certificate Manager Private Certificate Authority

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Certificate Manager Private Certificate Authority API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-acm-pca-2017-08-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-acm-pca-2017-08-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://acm-pca.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `CreateCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthority`: Creates a root or subordinate private certificate authority (CA).
- `CreateCertificateAuthorityAuditReport` — `POST /#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthorityAuditReport`: Creates an audit report that lists every time that your CA private key is used.
- `CreatePermission` — `POST /#X-Amz-Target=ACMPrivateCA.CreatePermission`: Grants one or more permissions on a private CA to the Certificate Manager (ACM) service principal…
- `DeleteCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.DeleteCertificateAuthority`: Deletes a private certificate authority (CA).
- `DeletePermission` — `POST /#X-Amz-Target=ACMPrivateCA.DeletePermission`: Revokes permissions on a private CA granted to the Certificate Manager (ACM) service principal…
- `DeletePolicy` — `POST /#X-Amz-Target=ACMPrivateCA.DeletePolicy`: Deletes the resource-based policy attached to a private CA.
- `DescribeCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.DescribeCertificateAuthority`: Lists information about your private certificate authority (CA) or one that has been shared with…
- `DescribeCertificateAuthorityAuditReport` — `POST /#X-Amz-Target=ACMPrivateCA.DescribeCertificateAuthorityAuditReport`: Lists information about a specific audit report created by calling the…
- `GetCertificate` — `POST /#X-Amz-Target=ACMPrivateCA.GetCertificate`: Retrieves a certificate from your private CA or one that has been shared with you.
- `GetCertificateAuthorityCertificate` — `POST /#X-Amz-Target=ACMPrivateCA.GetCertificateAuthorityCertificate`: Retrieves the certificate and certificate chain for your private certificate authority (CA) or one…
- `GetCertificateAuthorityCsr` — `POST /#X-Amz-Target=ACMPrivateCA.GetCertificateAuthorityCsr`: Retrieves the certificate signing request (CSR) for your private certificate authority (CA).
- `GetPolicy` — `POST /#X-Amz-Target=ACMPrivateCA.GetPolicy`: Retrieves the resource-based policy attached to a private CA.
- `ImportCertificateAuthorityCertificate` — `POST /#X-Amz-Target=ACMPrivateCA.ImportCertificateAuthorityCertificate`: Imports a signed private CA certificate into Amazon Web Services Private CA.
- `IssueCertificate` — `POST /#X-Amz-Target=ACMPrivateCA.IssueCertificate`: Uses your private certificate authority (CA), or one that has been shared with you, to issue a…
- `ListCertificateAuthorities` — `POST /#X-Amz-Target=ACMPrivateCA.ListCertificateAuthorities`: Lists the private certificate authorities that you created by using the CreateCertificateAuthority…
- `ListPermissions` — `POST /#X-Amz-Target=ACMPrivateCA.ListPermissions`: List all permissions on a private CA, if any, granted to the Certificate Manager (ACM) service…
- `ListTags` — `POST /#X-Amz-Target=ACMPrivateCA.ListTags`: Lists the tags, if any, that are associated with your private CA or one that has been shared with…
- `PutPolicy` — `POST /#X-Amz-Target=ACMPrivateCA.PutPolicy`: Attaches a resource-based policy to a private CA.
- `RestoreCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.RestoreCertificateAuthority`: Restores a certificate authority (CA) that is in the DELETED state.
- `RevokeCertificate` — `POST /#X-Amz-Target=ACMPrivateCA.RevokeCertificate`: Revokes a certificate that was issued inside Amazon Web Services Private CA.
- `TagCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.TagCertificateAuthority`: Adds one or more tags to your private CA.
- `UntagCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.UntagCertificateAuthority`: Remove one or more tags from your private CA.
- `UpdateCertificateAuthority` — `POST /#X-Amz-Target=ACMPrivateCA.UpdateCertificateAuthority`: Updates the status or configuration of a private certificate authority (CA).

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-acm-pca-2017-08-22-openapi/`.
