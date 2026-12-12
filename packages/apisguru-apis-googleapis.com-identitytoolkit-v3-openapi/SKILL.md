---
name: apisguru-apis-googleapis-com-identitytoolkit-v3-openapi
description: Call the Google Identity Toolkit API API (version v3, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-identitytoolkit-v3-openapi. Use when a task mentions Google Identity Toolkit API or operations such as identitytoolkit.relyingparty.createAuthUri, identitytoolkit.relyingparty.deleteAccount, identitytoolkit.relyingparty.downloadAccount.
---

# Google Identity Toolkit API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Identity Toolkit API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-identitytoolkit-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-identitytoolkit-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/identitytoolkit/v3/relyingparty`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `identitytoolkit.relyingparty.createAuthUri` — `POST /createAuthUri`: Creates the URI used by the IdP to authenticate the user.
- `identitytoolkit.relyingparty.deleteAccount` — `POST /deleteAccount`: Delete user account.
- `identitytoolkit.relyingparty.downloadAccount` — `POST /downloadAccount`: Batch download user accounts.
- `identitytoolkit.relyingparty.emailLinkSignin` — `POST /emailLinkSignin`: Reset password for a user.
- `identitytoolkit.relyingparty.getAccountInfo` — `POST /getAccountInfo`: Returns the account info.
- `identitytoolkit.relyingparty.getOobConfirmationCode` — `POST /getOobConfirmationCode`: Get a code for user action confirmation.
- `identitytoolkit.relyingparty.getProjectConfig` — `GET /getProjectConfig`: Get project configuration.
- `identitytoolkit.relyingparty.getRecaptchaParam` — `GET /getRecaptchaParam`: Get recaptcha secure param.
- `identitytoolkit.relyingparty.getPublicKeys` — `GET /publicKeys`: Get token signing public key.
- `identitytoolkit.relyingparty.resetPassword` — `POST /resetPassword`: Reset password for a user.
- `identitytoolkit.relyingparty.sendVerificationCode` — `POST /sendVerificationCode`: Send SMS verification code.
- `identitytoolkit.relyingparty.setAccountInfo` — `POST /setAccountInfo`: Set account info for a user.
- `identitytoolkit.relyingparty.setProjectConfig` — `POST /setProjectConfig`: Set project configuration.
- `identitytoolkit.relyingparty.signOutUser` — `POST /signOutUser`: Sign out user.
- `identitytoolkit.relyingparty.signupNewUser` — `POST /signupNewUser`: Signup new user.
- `identitytoolkit.relyingparty.uploadAccount` — `POST /uploadAccount`: Batch upload existing user accounts.
- `identitytoolkit.relyingparty.verifyAssertion` — `POST /verifyAssertion`: Verifies the assertion returned by the IdP.
- `identitytoolkit.relyingparty.verifyCustomToken` — `POST /verifyCustomToken`: Verifies the developer asserted ID token.
- `identitytoolkit.relyingparty.verifyPassword` — `POST /verifyPassword`: Verifies the user entered password.
- `identitytoolkit.relyingparty.verifyPhoneNumber` — `POST /verifyPhoneNumber`: Verifies ownership of a phone number and creates/updates the user account accordingly.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-identitytoolkit-v3-openapi/`.
