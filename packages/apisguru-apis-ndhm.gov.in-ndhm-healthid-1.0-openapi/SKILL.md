---
name: apisguru-apis-ndhm-gov-in-ndhm-healthid-1-0-openapi
description: Call the Health ID Service API (version 1.0, 73 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi. Use when a task mentions Health ID Service or operations such as generatereKycAadharOTPUsingPOST, verifyAadharOTPOnlyUsingPOST1, getBenefitsUsingGET.
---

# Health ID Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Health ID Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://healthidsbx.ndhm.gov.in/api`.
4. Authentication: API key (`Authorization`), API key (`X-HIP-ID`).

## Operations (25 of 73 shown)

- `generatereKycAadharOTPUsingPOST` — `POST /v1/account/aadhaar/generateOTP`: Generate Aadhaar OTP on registrered for link account with aadhar number
- `verifyAadharOTPOnlyUsingPOST1` — `POST /v1/account/aadhaar/verifyOTP`: Verify Aadhaar OTP to complete KYC/re-KYC verification.
- `getBenefitsUsingGET` — `GET /v1/account/benefits`: Get List of Benefits associated with HealthID.
- `changePasswordViaAadharUsingPOST` — `POST /v1/account/change/passwd/byAadhaar`: Change password via Aadhar for heath id.
- `changePasswordViaMobileUsingPOST` — `POST /v1/account/change/passwd/byMobile`: Change password via mobile for heath id.
- `generateAadharOTPUsingGET` — `GET /v1/account/change/passwd/generateAadhaarOTP`: Generate Aadhaar OTP on registrered mobile number.
- `generateMobileOTPUsingGET` — `GET /v1/account/change/passwd/generateMobileOTP`: Generate Mobile OTP to start registration.
- `changePasswordViaUsingPOST` — `POST /v1/account/change/password`: Change password via password for heath id.
- `generateCardUsingGET` — `GET /v1/account/getCard`: Generate Health ID card in PDF format
- `generatePngCardUsingGET` — `GET /v1/account/getPngCard`: Generate Health ID card PNG
- `generateSvgCardUsingGET` — `GET /v1/account/getSvgCard`: Generate Health ID card SVG
- `getAccountInformationUsingGET` — `GET /v1/account/profile`: Get account information.
- `updateAccountInformationUsingPOST` — `POST /v1/account/profile`: Update account information
- `deleteAccountUsingDELETE` — `DELETE /v1/account/profile`: Delete account
- `getQrCodeUsingGET` — `GET /v1/account/qrCode`: Get Quick Response code in PNG format for this account.
- `validateTokenUsingPOST` — `POST /v1/account/token`: Validate auth token
- `authenticateWithPasswordUsingPOST` — `POST /v1/auth/authPassword`: Authenticate using Health ID number / Health ID and password
- `authenticateUserUsingPOST` — `POST /v1/auth/authWithMobile`: Authenticate request to generate Mobile OTP using Health ID number / Health ID
- `authWithMobileTokenUsingPOST` — `POST /v1/auth/authWithMobileToken`: Authenticate using verified Mobile Number and user data
- `certUsingGET` — `GET /v1/auth/cert`: Auth token public key.
- `confirmWithAadhaarBioUsingPOST` — `POST /v1/auth/confirmWithAadhaarBio`: Authentication with Aadhaar Biometric based auth transaction.
- `confirmWithAadhaarOtpUsingPOST` — `POST /v1/auth/confirmWithAadhaarOtp`: Authentication with Aadhaar OTP based auth transaction.
- `confirmWithDemographicsUsingPOST` — `POST /v1/auth/confirmWithDemographics`: Authenticate using demographic data of user.
- `confirmWithMobileUsingPOST` — `POST /v1/auth/confirmWithMobileOTP`: Authentication with Mobile OTP based auth transaction.
- `authAccountPasswordRequestUsingPOST` — `POST /v1/auth/confirmWithPassword`: Authentication with PASSWORD based auth transaction.

## Verify

Run `bun test` inside `packages/apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi/`.
