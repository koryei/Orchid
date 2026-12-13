---
name: apisguru-apis-amazonaws-com-kms-2014-11-01-openapi
description: Call the AWS Key Management Service API (version 2014-11-01, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kms-2014-11-01-openapi. Use when a task mentions AWS Key Management Service or operations such as CancelKeyDeletion, ConnectCustomKeyStore, CreateAlias.
---

# AWS Key Management Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Key Management Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kms-2014-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kms-2014-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kms.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 50 shown)

- `CancelKeyDeletion` — `POST /#X-Amz-Target=TrentService.CancelKeyDeletion`: Cancels the deletion of a KMS key.
- `ConnectCustomKeyStore` — `POST /#X-Amz-Target=TrentService.ConnectCustomKeyStore`: Connects or reconnects a custom key store to its backing key store.
- `CreateAlias` — `POST /#X-Amz-Target=TrentService.CreateAlias`: Creates a friendly name for a KMS key.
- `CreateCustomKeyStore` — `POST /#X-Amz-Target=TrentService.CreateCustomKeyStore`: Creates a custom key store backed by a key store that you own and manage.
- `CreateGrant` — `POST /#X-Amz-Target=TrentService.CreateGrant`: Adds a grant to a KMS key.
- `CreateKey` — `POST /#X-Amz-Target=TrentService.CreateKey`: Creates a unique customer managed KMS key in your Amazon Web Services account and Region.
- `Decrypt` — `POST /#X-Amz-Target=TrentService.Decrypt`: Decrypts ciphertext that was encrypted by a KMS key using any of the following operations: Encrypt…
- `DeleteAlias` — `POST /#X-Amz-Target=TrentService.DeleteAlias`: Deletes the specified alias.
- `DeleteCustomKeyStore` — `POST /#X-Amz-Target=TrentService.DeleteCustomKeyStore`: Deletes a custom key store .
- `DeleteImportedKeyMaterial` — `POST /#X-Amz-Target=TrentService.DeleteImportedKeyMaterial`: Deletes key material that was previously imported.
- `DescribeCustomKeyStores` — `POST /#X-Amz-Target=TrentService.DescribeCustomKeyStores`: Gets information about custom key stores in the account and Region.
- `DescribeKey` — `POST /#X-Amz-Target=TrentService.DescribeKey`: Provides detailed information about a KMS key.
- `DisableKey` — `POST /#X-Amz-Target=TrentService.DisableKey`: Sets the state of a KMS key to disabled.
- `DisableKeyRotation` — `POST /#X-Amz-Target=TrentService.DisableKeyRotation`: Disables automatic rotation of the key material of the specified symmetric encryption KMS key.
- `DisconnectCustomKeyStore` — `POST /#X-Amz-Target=TrentService.DisconnectCustomKeyStore`: Disconnects the custom key store from its backing key store.
- `EnableKey` — `POST /#X-Amz-Target=TrentService.EnableKey`: Sets the key state of a KMS key to enabled.
- `EnableKeyRotation` — `POST /#X-Amz-Target=TrentService.EnableKeyRotation`: Enables automatic rotation of the key material of the specified symmetric encryption KMS key.
- `Encrypt` — `POST /#X-Amz-Target=TrentService.Encrypt`: Encrypts plaintext of up to 4,096 bytes using a KMS key.
- `GenerateDataKey` — `POST /#X-Amz-Target=TrentService.GenerateDataKey`: Returns a unique symmetric data key for use outside of KMS.
- `GenerateDataKeyPair` — `POST /#X-Amz-Target=TrentService.GenerateDataKeyPair`: Returns a unique asymmetric data key pair for use outside of KMS.
- `GenerateDataKeyPairWithoutPlaintext` — `POST /#X-Amz-Target=TrentService.GenerateDataKeyPairWithoutPlaintext`: Returns a unique asymmetric data key pair for use outside of KMS.
- `GenerateDataKeyWithoutPlaintext` — `POST /#X-Amz-Target=TrentService.GenerateDataKeyWithoutPlaintext`: Returns a unique symmetric data key for use outside of KMS.
- `GenerateMac` — `POST /#X-Amz-Target=TrentService.GenerateMac`: Generates a hash-based message authentication code (HMAC) for a message using an HMAC KMS key and…
- `GenerateRandom` — `POST /#X-Amz-Target=TrentService.GenerateRandom`: Returns a random byte string that is cryptographically secure.
- `GetKeyPolicy` — `POST /#X-Amz-Target=TrentService.GetKeyPolicy`: Gets a key policy attached to the specified KMS key.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kms-2014-11-01-openapi/`.
