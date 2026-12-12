---
name: apisguru-apis-googleapis-com-cloudkms-v1-openapi
description: Call the Cloud Key Management Service (KMS) API API (version v1, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudkms-v1-openapi. Use when a task mentions Cloud Key Management Service (KMS) API or operations such as cloudkms.projects.locations.generateRandomBytes, cloudkms.projects.locations.keyRings.importJobs.get, cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.patch.
---

# Cloud Key Management Service (KMS) API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Key Management Service (KMS) API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudkms-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudkms-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudkms.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 31 shown)

- `cloudkms.projects.locations.generateRandomBytes` — `POST /v1/{location}:generateRandomBytes`: Generate random bytes using the Cloud KMS randomness source in the provided location.
- `cloudkms.projects.locations.keyRings.importJobs.get` — `GET /v1/{name}`: Returns metadata for a given ImportJob.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.patch` — `PATCH /v1/{name}`: Update a CryptoKeyVersion's metadata.
- `cloudkms.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.getPublicKey` — `GET /v1/{name}/publicKey`: Returns the public key for the given CryptoKeyVersion.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.asymmetricDecrypt` — `POST /v1/{name}:asymmetricDecrypt`: Decrypts data that was encrypted with a public key retrieved from GetPublicKey corresponding to a…
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.asymmetricSign` — `POST /v1/{name}:asymmetricSign`: Signs data using a CryptoKeyVersion with CryptoKey.purpose ASYMMETRICSIGN, producing a signature…
- `cloudkms.projects.locations.keyRings.cryptoKeys.decrypt` — `POST /v1/{name}:decrypt`: Decrypts data that was protected by Encrypt.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.destroy` — `POST /v1/{name}:destroy`: Schedule a CryptoKeyVersion for destruction.
- `cloudkms.projects.locations.keyRings.cryptoKeys.encrypt` — `POST /v1/{name}:encrypt`: Encrypts data, so that it can only be recovered by a call to Decrypt.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.macSign` — `POST /v1/{name}:macSign`: Signs data using a CryptoKeyVersion with CryptoKey.purpose MAC, producing a tag that can be…
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.macVerify` — `POST /v1/{name}:macVerify`: Verifies MAC tag using a CryptoKeyVersion with CryptoKey.purpose MAC, and returns a response that…
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.rawDecrypt` — `POST /v1/{name}:rawDecrypt`: Decrypts data that was originally encrypted using a raw cryptographic mechanism.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.rawEncrypt` — `POST /v1/{name}:rawEncrypt`: Encrypts data using portable cryptographic primitives.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.restore` — `POST /v1/{name}:restore`: Restore a CryptoKeyVersion in the DESTROYSCHEDULED state.
- `cloudkms.projects.locations.keyRings.cryptoKeys.updatePrimaryVersion` — `POST /v1/{name}:updatePrimaryVersion`: Update the version of a CryptoKey that will be used in Encrypt.
- `cloudkms.projects.locations.ekmConnections.verifyConnectivity` — `GET /v1/{name}:verifyConnectivity`: Verifies that Cloud KMS can successfully connect to the external key manager specified by an…
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.list` — `GET /v1/{parent}/cryptoKeyVersions`: Lists CryptoKeyVersions.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.create` — `POST /v1/{parent}/cryptoKeyVersions`: Create a new CryptoKeyVersion in a CryptoKey.
- `cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.import` — `POST /v1/{parent}/cryptoKeyVersions:import`: Import wrapped key material into a CryptoKeyVersion.
- `cloudkms.projects.locations.keyRings.cryptoKeys.list` — `GET /v1/{parent}/cryptoKeys`: Lists CryptoKeys.
- `cloudkms.projects.locations.keyRings.cryptoKeys.create` — `POST /v1/{parent}/cryptoKeys`: Create a new CryptoKey within a KeyRing.
- `cloudkms.projects.locations.ekmConnections.list` — `GET /v1/{parent}/ekmConnections`: Lists EkmConnections.
- `cloudkms.projects.locations.ekmConnections.create` — `POST /v1/{parent}/ekmConnections`: Creates a new EkmConnection in a given Project and Location.
- `cloudkms.projects.locations.keyRings.importJobs.list` — `GET /v1/{parent}/importJobs`: Lists ImportJobs.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudkms-v1-openapi/`.
