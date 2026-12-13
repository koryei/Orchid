---
name: apisguru-apis-amazonaws-com-payment-cryptography-2021-09-1-8060b
description: Call the Payment Cryptography Control Plane API (version 2021-09-14, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-payment-cryptography-2021-09-14-openapi. Use when a task mentions Payment Cryptography Control Plane or operations such as CreateAlias, CreateKey, DeleteAlias.
---

# Payment Cryptography Control Plane

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Payment Cryptography Control Plane API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-payment-cryptography-2021-09-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-payment-cryptography-2021-09-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://controlplane.payment-cryptography.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (20)

- `CreateAlias` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.CreateAlias`: Creates an alias , or a friendly name, for an Amazon Web Services Payment Cryptography key.
- `CreateKey` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.CreateKey`: Creates an Amazon Web Services Payment Cryptography key, a logical representation of a…
- `DeleteAlias` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.DeleteAlias`: Deletes the alias, but doesn't affect the underlying key.
- `DeleteKey` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.DeleteKey`: Deletes the key material and all metadata associated with Amazon Web Services Payment Cryptography…
- `ExportKey` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.ExportKey`: Exports a key from Amazon Web Services Payment Cryptography using either ANSI X9 TR-34 or TR-31…
- `GetAlias` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.GetAlias`: Gets the Amazon Web Services Payment Cryptography key associated with the alias.
- `GetKey` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.GetKey`: Gets the key material for an Amazon Web Services Payment Cryptography key, including the immutable…
- `GetParametersForExport` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.GetParametersForExport`: Gets the export token and the signing key certificate to initiate a TR-34 key export from Amazon…
- `GetParametersForImport` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.GetParametersForImport`: Gets the import token and the wrapping key certificate to initiate a TR-34 key import into Amazon…
- `GetPublicKeyCertificate` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.GetPublicKeyCertificate`: Gets the public key certificate of the asymmetric key pair that exists within Amazon Web Services…
- `ImportKey` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.ImportKey`: Imports keys and public key certificates into Amazon Web Services Payment Cryptography.
- `ListAliases` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.ListAliases`: Lists the aliases for all keys in the caller's Amazon Web Services account and Amazon Web Services…
- `ListKeys` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.ListKeys`: Lists the keys in the caller's Amazon Web Services account and Amazon Web Services Region.
- `ListTagsForResource` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.ListTagsForResource`: Lists the tags for an Amazon Web Services resource.
- `RestoreKey` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.RestoreKey`: Cancels a scheduled key deletion during the waiting period.
- `StartKeyUsage` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.StartKeyUsage`: Enables an Amazon Web Services Payment Cryptography key, which makes it active for cryptographic…
- `StopKeyUsage` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.StopKeyUsage`: Disables an Amazon Web Services Payment Cryptography key, which makes it inactive within Amazon…
- `TagResource` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.TagResource`: Adds or edits tags on an Amazon Web Services Payment Cryptography key.
- `UntagResource` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.UntagResource`: Deletes a tag from an Amazon Web Services Payment Cryptography key.
- `UpdateAlias` — `POST /#X-Amz-Target=PaymentCryptographyControlPlane.UpdateAlias`: Associates an existing Amazon Web Services Payment Cryptography alias with a different key.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-payment-cryptography-2021-09-14-openapi/`.
