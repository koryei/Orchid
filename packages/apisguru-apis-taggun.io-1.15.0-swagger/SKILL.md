---
name: apisguru-apis-taggun-io-1-15-0-swagger
description: Call the TAGGUN Receipt OCR Scanning API API (version 1.15.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-taggun.io-1.15.0-swagger. Use when a task mentions TAGGUN Receipt OCR Scanning API or operations such as postApiAccountV1Feedback, postApiAccountV1MerchantnameAdd, postApiReceiptV1MatchFile.
---

# TAGGUN Receipt OCR Scanning API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TAGGUN Receipt OCR Scanning API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-taggun.io-1.15.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-taggun.io-1.15.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.taggun.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (18)

- `postApiAccountV1Feedback` — `POST /api/account/v1/feedback`: Add manually verified receipt data to a given receipt for feedback and training purposes
- `postApiAccountV1MerchantnameAdd` — `POST /api/account/v1/merchantname/add`: Add a keyword to your account's model to predict merchant name. Changes in your account's model…
- `postApiReceiptV1MatchFile` — `POST /api/receipt/v1/match/file`: detect and match a receipt against keywords and metadata by uploading an image file
- `postApiReceiptV1SimpleEncoded` — `POST /api/receipt/v1/simple/encoded`: transcribe a receipt using base64 encoded image in json payload
- `postApiReceiptV1SimpleFile` — `POST /api/receipt/v1/simple/file`: transcribe a receipt by uploading an image file
- `postApiReceiptV1SimpleStorage` — `POST /api/receipt/v1/simple/storage`: transcribe a receipt in storage
- `postApiReceiptV1SimpleUrl` — `POST /api/receipt/v1/simple/url`: transcribe a receipt from URL
- `postApiReceiptV1VerboseEncoded` — `POST /api/receipt/v1/verbose/encoded`: transcribe a receipt using base64 encoded image in json payload and return detailed result
- `postApiReceiptV1VerboseFile` — `POST /api/receipt/v1/verbose/file`: transcribe a receipt by uploading an image file and return detailed result
- `postApiReceiptV1VerboseStorage` — `POST /api/receipt/v1/verbose/storage`: transcribe a receipt in storage and return detailed result
- `postApiReceiptV1VerboseUrl` — `POST /api/receipt/v1/verbose/url`: transcribe a receipt from URL and return detailed result
- `postApiValidationV1CampaignFile` — `POST /api/validation/v1/campaign/file`: validate and match a receipt against a campaign validation settings by uploading an image file
- `postApiValidationV1CampaignProductvalidationFile` — `POST /api/validation/v1/campaign/product-validation/file`: validate if user-submitted info like serial number are detected an image file
- `postApiValidationV1CampaignSettingsCreateCampaignid` — `POST /api/validation/v1/campaign/settings/create/{campaignId}`: create campaign settings for a client
- `deleteApiValidationV1CampaignSettingsDeleteCampaignid` — `DELETE /api/validation/v1/campaign/settings/delete/{campaignId}`: delete campaign settings for a client
- `getApiValidationV1CampaignSettingsList` — `GET /api/validation/v1/campaign/settings/list`: list all campaign setting IDs for a client
- `putApiValidationV1CampaignSettingsUpdateCampaignid` — `PUT /api/validation/v1/campaign/settings/update/{campaignId}`: update campaign settings for a client
- `getApiValidationV1CampaignSettingsCampaignid` — `GET /api/validation/v1/campaign/settings/{campaignId}`: get campaign settings for a client

## Verify

Run `bun test` inside `packages/apisguru-apis-taggun.io-1.15.0-swagger/`.
