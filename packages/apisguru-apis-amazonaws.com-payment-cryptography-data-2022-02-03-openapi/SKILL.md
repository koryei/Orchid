---
name: apisguru-apis-amazonaws-com-payment-cryptography-data-2022-33402
description: Call the Payment Cryptography Data Plane API (version 2022-02-03, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-payment-cryptography-data-2022-02-03-openapi. Use when a task mentions Payment Cryptography Data Plane or operations such as DecryptData, EncryptData, GenerateCardValidationData.
---

# Payment Cryptography Data Plane

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Payment Cryptography Data Plane API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-payment-cryptography-data-2022-02-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-payment-cryptography-data-2022-02-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dataplane.payment-cryptography.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (11)

- `DecryptData` — `POST /keys/{KeyIdentifier}/decrypt`: Decrypts ciphertext data to plaintext using symmetric, asymmetric, or DUKPT data encryption key.
- `EncryptData` — `POST /keys/{KeyIdentifier}/encrypt`: Encrypts plaintext data to ciphertext using symmetric, asymmetric, or DUKPT data encryption key.
- `GenerateCardValidationData` — `POST /cardvalidationdata/generate`: Generates card-related validation data using algorithms such as Card Verification Values…
- `GenerateMac` — `POST /mac/generate`: Generates a Message Authentication Code (MAC) cryptogram within Amazon Web Services Payment…
- `GeneratePinData` — `POST /pindata/generate`: Generates pin-related data such as PIN, PIN Verification Value (PVV), PIN Block, and PIN Offset…
- `ReEncryptData` — `POST /keys/{IncomingKeyIdentifier}/reencrypt`: Re-encrypt ciphertext using DUKPT, Symmetric and Asymmetric Data Encryption Keys.
- `TranslatePinData` — `POST /pindata/translate`: Translates encrypted PIN block from and to ISO 9564 formats 0,1,3,4.
- `VerifyAuthRequestCryptogram` — `POST /cryptogram/verify`: Verifies Authorization Request Cryptogram (ARQC) for a EMV chip payment card authorization.
- `VerifyCardValidationData` — `POST /cardvalidationdata/verify`: Verifies card-related validation data using algorithms such as Card Verification Values…
- `VerifyMac` — `POST /mac/verify`: Verifies a Message Authentication Code (MAC).
- `VerifyPinData` — `POST /pindata/verify`: Verifies pin-related data such as PIN and PIN Offset using algorithms including VISA PVV and…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-payment-cryptography-data-2022-02-03-openapi/`.
