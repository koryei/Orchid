---
name: apisguru-apis-googleapis-com-cloudkms-v1-openapi
description: Call the Cloud Key Management Service (KMS) API (version v1, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudkms-v1-openapi. Use when a task mentions Cloud Key Management Service (KMS) API or operations such as cloudkms.projects.locations.generateRandomBytes, cloudkms.projects.locations.keyRings.importJobs.get, cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.patch.
---

# Cloud Key Management Service (KMS) API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Cloud Key Management Service (KMS) API and want a typed client with no runtime dependencies, or ready-made MCP tools, instead of writing HTTP calls by hand.

Trigger phrases. Reach for this package when a request says something like:

- "Encrypt this secret with my Cloud KMS key" or "Decrypt this ciphertext" (`encrypt`, `decrypt`).
- "Sign this digest with my asymmetric key" or "Verify this signature" (`asymmetric_sign`, `get_public_key`, `asymmetric_decrypt`).
- "Generate a MAC tag" or "Check this MAC tag" (`mac_sign`, `mac_verify`).
- "List my key rings, keys or key versions" (`list_key_rings`, `list_crypto_keys`, `list_crypto_key_versions`).
- "Create a key ring, a key or a key version" (`create_key_ring`, `create_crypto_key`, `create_crypto_key_version`).
- "Import wrapped key material" (`create_import_job`, `import_crypto_key_version`).
- "Disable, destroy or restore a key version" (`update_crypto_key_version`, `destroy_crypto_key_version`, `restore_crypto_key_version`).
- "Roll the primary version of a key" (`update_primary_version`).
- "Get some random bytes from Cloud KMS" (`generate_random_bytes`).
- "Check an EKM connection" (`verify_ekm_connectivity`).
- "Who can use this key?" or "Grant access to this key" (`get_iam_policy`, `set_iam_policy`, `test_iam_permissions`).
- "Which Cloud KMS locations are available?" (`list_locations`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudkms-v1-openapi/src/client.ts`. The `CloudKmsClient` class has one method per operation, and `SDK_ENDPOINTS` lists every operation as method, path and operation id.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudkms-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `callMcpTool(name, args, client)` runs one by name.
3. Base URL: `https://cloudkms.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`). Pass a token as `token`, or a supplier as `getToken`, which runs before every request.
5. Resource names are full paths such as `projects/my-project/locations/global/keyRings/my-ring/cryptoKeys/my-key`. A path value with an empty, `.` or `..` segment, a backslash or a `%` is rejected.

The client retries `429`, `502`, `503` and `504` responses (2 retries by default), honours a `Retry-After` header, times out each attempt (15 s by default) and throws `CloudKmsApiError` for any non-2xx response.

## Operations (25 of 31 shown)

- `cloudkms.projects.locations.generateRandomBytes` — `POST /v1/{location}:generateRandomBytes`: Generate random bytes using the Cloud KMS randomness source in the provided location.
- `cloudkms.projects.locations.keyRings.importJobs.get` — `GET /v1/{name}`: Returns metadata for a given ImportJob.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.patch` — `PATCH /v1/{name}`: Update a CryptoKeyVersion's metadata.
- `cloudkms.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.getPublicKey` — `GET /v1/{name}/publicKey`: Returns the public key for the given CryptoKeyVersion.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.asymmetricDecrypt` — `POST /v1/{name}:asymmetricDecrypt`: Decrypts data that was encrypted with the public key of an ASYMMETRIC_DECRYPT version.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.asymmetricSign` — `POST /v1/{name}:asymmetricSign`: Signs data with an ASYMMETRIC_SIGN version and returns the signature.
- `cloudkms.projects.locations.keyRings.cryptoKeys.decrypt` — `POST /v1/{name}:decrypt`: Decrypts data that was protected by Encrypt.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.destroy` — `POST /v1/{name}:destroy`: Schedule a CryptoKeyVersion for destruction.
- `cloudkms.projects.locations.keyRings.cryptoKeys.encrypt` — `POST /v1/{name}:encrypt`: Encrypts data, so that it can only be recovered by a call to Decrypt.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.macSign` — `POST /v1/{name}:macSign`: Signs data with a MAC key and returns the tag.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.macVerify` — `POST /v1/{name}:macVerify`: Checks a MAC tag against data and reports whether it matched.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.rawDecrypt` — `POST /v1/{name}:rawDecrypt`: Decrypts data that was originally encrypted using a raw cryptographic mechanism.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.rawEncrypt` — `POST /v1/{name}:rawEncrypt`: Encrypts data using portable cryptographic primitives.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.restore` — `POST /v1/{name}:restore`: Restore a CryptoKeyVersion in the DESTROY_SCHEDULED state.
- `cloudkms.projects.locations.keyRings.cryptoKeys.updatePrimaryVersion` — `POST /v1/{name}:updatePrimaryVersion`: Update the version of a CryptoKey that will be used in Encrypt.
- `cloudkms.projects.locations.ekmConnections.verifyConnectivity` — `GET /v1/{name}:verifyConnectivity`: Checks that Cloud KMS can reach the external key manager of an EkmConnection.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.list` — `GET /v1/{parent}/cryptoKeyVersions`: Lists CryptoKeyVersions.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.create` — `POST /v1/{parent}/cryptoKeyVersions`: Create a new CryptoKeyVersion in a CryptoKey.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.import` — `POST /v1/{parent}/cryptoKeyVersions:import`: Import wrapped key material into a CryptoKeyVersion.
- `cloudkms.projects.locations.keyRings.cryptoKeys.list` — `GET /v1/{parent}/cryptoKeys`: Lists CryptoKeys.
- `cloudkms.projects.locations.keyRings.cryptoKeys.create` — `POST /v1/{parent}/cryptoKeys`: Create a new CryptoKey within a KeyRing.
- `cloudkms.projects.locations.ekmConnections.list` — `GET /v1/{parent}/ekmConnections`: Lists EkmConnections.
- `cloudkms.projects.locations.ekmConnections.create` — `POST /v1/{parent}/ekmConnections`: Creates a new EkmConnection in a given Project and Location.
- `cloudkms.projects.locations.keyRings.importJobs.list` — `GET /v1/{parent}/importJobs`: Lists ImportJobs.

The remaining 6 operations (listing and creating KeyRings, creating ImportJobs, and the three IAM policy calls) are listed in `SDK_ENDPOINTS` in `src/client.ts`.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudkms-v1-openapi/`.
