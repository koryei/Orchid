---
name: apisguru-apis-linqr-app-2-0-openapi
description: Call the LinQR API (version 2.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-linqr.app-2.0-openapi. Use when a task mentions LinQR or operations such as qrCodeBatchbatchqrcodepost, imageListAllimagesget, imageUploadimagespost.
---

# LinQR

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LinQR API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-linqr.app-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-linqr.app-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://run.byvalue.org`.
4. Authentication: API key (`Byvalue`), API key (`RapidAPI`).

## Operations (14)

- `qrCodeBatchbatchqrcodepost` — `POST /batch/qrcode`: QR Code Batch
- `imageListAllimagesget` — `GET /images`: List all images
- `imageUploadimagespost` — `POST /images`: Upload image
- `imageListimagesidget` — `GET /images/{id}`: List image
- `imageDeleteimagesiddelete` — `DELETE /images/{id}`: Delete image
- `dispatcherqrcodepost` — `POST /qrcode`: Arbitrary data type QR Code
- `dispatcherqrcodecontactpost` — `POST /qrcode/contact`: Contact QR Code
- `dispatcherqrcodecryptopost` — `POST /qrcode/crypto`: Cryptocurrency payment QR Code
- `dispatcherqrcodeemailpost` — `POST /qrcode/email`: Email QR Code
- `dispatcherqrcodegeopost` — `POST /qrcode/geo`: Geolocation QR Code
- `dispatcherqrcodephonepost` — `POST /qrcode/phone`: Telephone QR Code
- `dispatcherqrcodesmspost` — `POST /qrcode/sms`: SMS QR Code
- `dispatcherqrcodetextpost` — `POST /qrcode/text`: Text QR Code
- `dispatcherqrcodewifipost` — `POST /qrcode/wifi`: WiFi QR Code

## Verify

Run `bun test` inside `packages/apisguru-apis-linqr.app-2.0-openapi/`.
