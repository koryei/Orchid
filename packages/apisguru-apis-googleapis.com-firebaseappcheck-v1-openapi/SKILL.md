---
name: apisguru-apis-googleapis-com-firebaseappcheck-v1-openapi
description: Call the Firebase App Check API API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-firebaseappcheck-v1-openapi. Use when a task mentions Firebase App Check API or operations such as firebaseappcheck.projects.apps.exchangeAppAttestAssertion, firebaseappcheck.projects.apps.exchangeAppAttestAttestation, firebaseappcheck.projects.apps.exchangeCustomToken.
---

# Firebase App Check API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firebase App Check API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-firebaseappcheck-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-firebaseappcheck-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://firebaseappcheck.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `firebaseappcheck.projects.apps.exchangeAppAttestAssertion` — `POST /v1/{app}:exchangeAppAttestAssertion`: Accepts an App Attest assertion and an artifact previously obtained from…
- `firebaseappcheck.projects.apps.exchangeAppAttestAttestation` — `POST /v1/{app}:exchangeAppAttestAttestation`: Accepts an App Attest CBOR attestation and verifies it with Apple using your preconfigured team…
- `firebaseappcheck.projects.apps.exchangeCustomToken` — `POST /v1/{app}:exchangeCustomToken`: Validates a custom token signed using your project's Admin SDK service account credentials.
- `firebaseappcheck.projects.apps.exchangeDebugToken` — `POST /v1/{app}:exchangeDebugToken`: Validates a debug token secret that you have previously created using CreateDebugToken.
- `firebaseappcheck.projects.apps.exchangeDeviceCheckToken` — `POST /v1/{app}:exchangeDeviceCheckToken`: Accepts a devicetoken(https://developer.apple.com/documentation/devicecheck/dcdevice) issued by…
- `firebaseappcheck.projects.apps.exchangePlayIntegrityToken` — `POST /v1/{app}:exchangePlayIntegrityToken`: Validates an integrity verdict response token from Play…
- `firebaseappcheck.projects.apps.exchangeRecaptchaEnterpriseToken` — `POST /v1/{app}:exchangeRecaptchaEnterpriseToken`: Validates a reCAPTCHA Enterprise response…
- `firebaseappcheck.projects.apps.exchangeRecaptchaV3Token` — `POST /v1/{app}:exchangeRecaptchaV3Token`: Validates a reCAPTCHA v3 response token(https://developers.google.com/recaptcha/docs/v3).
- `firebaseappcheck.projects.apps.exchangeSafetyNetToken` — `POST /v1/{app}:exchangeSafetyNetToken`: Validates a SafetyNet…
- `firebaseappcheck.projects.apps.generateAppAttestChallenge` — `POST /v1/{app}:generateAppAttestChallenge`: Generates a challenge that protects the integrity of an immediately following call to…
- `firebaseappcheck.projects.apps.generatePlayIntegrityChallenge` — `POST /v1/{app}:generatePlayIntegrityChallenge`: Generates a challenge that protects the integrity of an immediately following integrity verdict…
- `firebaseappcheck.projects.services.get` — `GET /v1/{name}`: Gets the Service configuration for the specified service name.
- `firebaseappcheck.projects.apps.debugTokens.delete` — `DELETE /v1/{name}`: Deletes the specified DebugToken.
- `firebaseappcheck.projects.services.patch` — `PATCH /v1/{name}`: Updates the specified Service configuration.
- `firebaseappcheck.projects.apps.appAttestConfig.batchGet` — `GET /v1/{parent}/apps/-/appAttestConfig:batchGet`: Atomically gets the AppAttestConfigs for the specified list of apps.
- `firebaseappcheck.projects.apps.deviceCheckConfig.batchGet` — `GET /v1/{parent}/apps/-/deviceCheckConfig:batchGet`: Atomically gets the DeviceCheckConfigs for the specified list of apps.
- `firebaseappcheck.projects.apps.playIntegrityConfig.batchGet` — `GET /v1/{parent}/apps/-/playIntegrityConfig:batchGet`: Atomically gets the PlayIntegrityConfigs for the specified list of apps.
- `firebaseappcheck.projects.apps.recaptchaEnterpriseConfig.batchGet` — `GET /v1/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet`: Atomically gets the RecaptchaEnterpriseConfigs for the specified list of apps.
- `firebaseappcheck.projects.apps.recaptchaV3Config.batchGet` — `GET /v1/{parent}/apps/-/recaptchaV3Config:batchGet`: Atomically gets the RecaptchaV3Configs for the specified list of apps.
- `firebaseappcheck.projects.apps.safetyNetConfig.batchGet` — `GET /v1/{parent}/apps/-/safetyNetConfig:batchGet`: Atomically gets the SafetyNetConfigs for the specified list of apps.
- `firebaseappcheck.projects.apps.debugTokens.list` — `GET /v1/{parent}/debugTokens`: Lists all DebugTokens for the specified app.
- `firebaseappcheck.projects.apps.debugTokens.create` — `POST /v1/{parent}/debugTokens`: Creates a new DebugToken for the specified app.
- `firebaseappcheck.projects.services.list` — `GET /v1/{parent}/services`: Lists all Service configurations for the specified project.
- `firebaseappcheck.projects.services.batchUpdate` — `POST /v1/{parent}/services:batchUpdate`: Atomically updates the specified Service configurations.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-firebaseappcheck-v1-openapi/`.
