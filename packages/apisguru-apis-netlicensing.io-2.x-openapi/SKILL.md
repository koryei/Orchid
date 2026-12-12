---
name: apisguru-apis-netlicensing-io-2-x-openapi
description: Call the Labs64 NetLicensing RESTful API Test Center API (version 2.x, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-netlicensing.io-2.x-openapi. Use when a task mentions Labs64 NetLicensing RESTful API Test Center or operations such as listLicenses, createLicense, getLicense.
---

# Labs64 NetLicensing RESTful API Test Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Labs64 NetLicensing RESTful API Test Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-netlicensing.io-2.x-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-netlicensing.io-2.x-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://go.netlicensing.io/core/v2/rest`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 40 shown)

- `listLicenses` — `GET /license`: List Licenses
- `createLicense` — `POST /license`: Create License
- `getLicense` — `GET /license/{licenseNumber}`: Get License
- `updateLicense` — `POST /license/{licenseNumber}`: Update License
- `deleteLicense` — `DELETE /license/{licenseNumber}`: Delete License
- `listLicensees` — `GET /licensee`: List Licensees
- `createLicensee` — `POST /licensee`: Create Licensee
- `getLicensee` — `GET /licensee/{licenseeNumber}`: Get Licensee
- `updateLicensee` — `POST /licensee/{licenseeNumber}`: Update Licensee
- `deleteLicensee` — `DELETE /licensee/{licenseeNumber}`: Delete Licensee
- `transferLicenses` — `POST /licensee/{licenseeNumber}/transfer`: Transfer Licenses
- `validateLicensee` — `POST /licensee/{licenseeNumber}/validate`: Validate Licensee
- `listLicenseTemplates` — `GET /licensetemplate`: List License Templates
- `createLicenseTemplate` — `POST /licensetemplate`: Create License Template
- `getLicenseTemplate` — `GET /licensetemplate/{licenseTemplateNumber}`: Get License Template
- `updateLicenseTemplate` — `POST /licensetemplate/{licenseTemplateNumber}`: Update License Template
- `deleteLicenseTemplate` — `DELETE /licensetemplate/{licenseTemplateNumber}`: Delete License Template
- `listPaymentMethods` — `GET /paymentmethod`: List Payment Methods
- `getPaymentMethod` — `GET /paymentmethod/{paymentMethodNumber}`: Get Payment Method
- `updatePaymentMethod` — `POST /paymentmethod/{paymentMethodNumber}`: Update Payment Method
- `listProducts` — `GET /product`: List Products
- `createProduct` — `POST /product`: Create Product
- `productNumber` — `GET /product/{productNumber}`: Get Product
- `updateProduct` — `POST /product/{productNumber}`: Update Product
- `deleteProduct` — `DELETE /product/{productNumber}`: Delete Product

## Verify

Run `bun test` inside `packages/apisguru-apis-netlicensing.io-2.x-openapi/`.
