---
name: apisguru-apis-amazonaws-com-license-manager-2018-08-01-openapi
description: Call the AWS License Manager API (version 2018-08-01, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-license-manager-2018-08-01-openapi. Use when a task mentions AWS License Manager or operations such as AcceptGrant, CheckInLicense, CheckoutBorrowLicense.
---

# AWS License Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS License Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-license-manager-2018-08-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-license-manager-2018-08-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://license-manager.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 50 shown)

- `AcceptGrant` — `POST /#X-Amz-Target=AWSLicenseManager.AcceptGrant`: Accepts the specified grant.
- `CheckInLicense` — `POST /#X-Amz-Target=AWSLicenseManager.CheckInLicense`: Checks in the specified license.
- `CheckoutBorrowLicense` — `POST /#X-Amz-Target=AWSLicenseManager.CheckoutBorrowLicense`: Checks out the specified license for offline use.
- `CheckoutLicense` — `POST /#X-Amz-Target=AWSLicenseManager.CheckoutLicense`: Checks out the specified license.
- `CreateGrant` — `POST /#X-Amz-Target=AWSLicenseManager.CreateGrant`: Creates a grant for the specified license.
- `CreateGrantVersion` — `POST /#X-Amz-Target=AWSLicenseManager.CreateGrantVersion`: Creates a new version of the specified grant.
- `CreateLicense` — `POST /#X-Amz-Target=AWSLicenseManager.CreateLicense`: Creates a license.
- `CreateLicenseConfiguration` — `POST /#X-Amz-Target=AWSLicenseManager.CreateLicenseConfiguration`: Creates a license configuration.
- `CreateLicenseConversionTaskForResource` — `POST /#X-Amz-Target=AWSLicenseManager.CreateLicenseConversionTaskForResource`: Creates a new license conversion task.
- `CreateLicenseManagerReportGenerator` — `POST /#X-Amz-Target=AWSLicenseManager.CreateLicenseManagerReportGenerator`: Creates a report generator.
- `CreateLicenseVersion` — `POST /#X-Amz-Target=AWSLicenseManager.CreateLicenseVersion`: Creates a new version of the specified license.
- `CreateToken` — `POST /#X-Amz-Target=AWSLicenseManager.CreateToken`: Creates a long-lived token.
- `DeleteGrant` — `POST /#X-Amz-Target=AWSLicenseManager.DeleteGrant`: Deletes the specified grant.
- `DeleteLicense` — `POST /#X-Amz-Target=AWSLicenseManager.DeleteLicense`: Deletes the specified license.
- `DeleteLicenseConfiguration` — `POST /#X-Amz-Target=AWSLicenseManager.DeleteLicenseConfiguration`: Deletes the specified license configuration.
- `DeleteLicenseManagerReportGenerator` — `POST /#X-Amz-Target=AWSLicenseManager.DeleteLicenseManagerReportGenerator`: Deletes the specified report generator.
- `DeleteToken` — `POST /#X-Amz-Target=AWSLicenseManager.DeleteToken`: Deletes the specified token.
- `ExtendLicenseConsumption` — `POST /#X-Amz-Target=AWSLicenseManager.ExtendLicenseConsumption`: Extends the expiration date for license consumption.
- `GetAccessToken` — `POST /#X-Amz-Target=AWSLicenseManager.GetAccessToken`: Gets a temporary access token to use with AssumeRoleWithWebIdentity.
- `GetGrant` — `POST /#X-Amz-Target=AWSLicenseManager.GetGrant`: Gets detailed information about the specified grant.
- `GetLicense` — `POST /#X-Amz-Target=AWSLicenseManager.GetLicense`: Gets detailed information about the specified license.
- `GetLicenseConfiguration` — `POST /#X-Amz-Target=AWSLicenseManager.GetLicenseConfiguration`: Gets detailed information about the specified license configuration.
- `GetLicenseConversionTask` — `POST /#X-Amz-Target=AWSLicenseManager.GetLicenseConversionTask`: Gets information about the specified license type conversion task.
- `GetLicenseManagerReportGenerator` — `POST /#X-Amz-Target=AWSLicenseManager.GetLicenseManagerReportGenerator`: Gets information about the specified report generator.
- `GetLicenseUsage` — `POST /#X-Amz-Target=AWSLicenseManager.GetLicenseUsage`: Gets detailed information about the usage of the specified license.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-license-manager-2018-08-01-openapi/`.
