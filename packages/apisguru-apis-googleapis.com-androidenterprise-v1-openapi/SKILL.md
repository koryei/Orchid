---
name: apisguru-apis-googleapis-com-androidenterprise-v1-openapi
description: Call the Google Play EMM API API (version v1, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-androidenterprise-v1-openapi. Use when a task mentions Google Play EMM API or operations such as androidenterprise.enterprises.list, androidenterprise.enterprises.acknowledgeNotificationSet, androidenterprise.enterprises.completeSignup.
---

# Google Play EMM API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play EMM API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://androidenterprise.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 76 shown)

- `androidenterprise.enterprises.list` — `GET /androidenterprise/v1/enterprises`: Looks up an enterprise by domain name.
- `androidenterprise.enterprises.acknowledgeNotificationSet` — `POST /androidenterprise/v1/enterprises/acknowledgeNotificationSet`: Acknowledges notifications that were received from Enterprises.PullNotificationSet to prevent…
- `androidenterprise.enterprises.completeSignup` — `POST /androidenterprise/v1/enterprises/completeSignup`: Completes the signup flow, by specifying the Completion token and Enterprise token.
- `androidenterprise.enterprises.enroll` — `POST /androidenterprise/v1/enterprises/enroll`: Enrolls an enterprise with the calling EMM.
- `androidenterprise.enterprises.pullNotificationSet` — `POST /androidenterprise/v1/enterprises/pullNotificationSet`: Pulls and returns a notification set for the enterprises associated with the service account…
- `androidenterprise.enterprises.generateSignupUrl` — `POST /androidenterprise/v1/enterprises/signupUrl`: Generates a sign-up URL.
- `androidenterprise.enterprises.get` — `GET /androidenterprise/v1/enterprises/{enterpriseId}`: Retrieves the name and domain of an enterprise.
- `androidenterprise.enterprises.setAccount` — `PUT /androidenterprise/v1/enterprises/{enterpriseId}/account`: Sets the account that will be used to authenticate to the API as the enterprise.
- `androidenterprise.enterprises.createEnrollmentToken` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/createEnrollmentToken`: Returns a token for device enrollment.
- `androidenterprise.enterprises.createWebToken` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/createWebToken`: Returns a unique token to access an embeddable UI.
- `androidenterprise.grouplicenses.list` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses`: Retrieves IDs of all products for which the enterprise has a group license.
- `androidenterprise.grouplicenses.get` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}`: Retrieves details of an enterprise's group license for a product.
- `androidenterprise.grouplicenseusers.list` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/groupLicenses/{groupLicenseId}/users`: Retrieves the IDs of the users who have been granted entitlements under the license.
- `androidenterprise.products.list` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/products`: Finds approved products that match a query, or all approved products if there is no query.
- `androidenterprise.products.get` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}`: Retrieves details of a product for display to an enterprise admin.
- `androidenterprise.products.getAppRestrictionsSchema` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/appRestrictionsSchema`: Retrieves the schema that defines the configurable properties for this product.
- `androidenterprise.products.approve` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/approve`: Approves the specified product and the relevant app permissions, if any.
- `androidenterprise.products.generateApprovalUrl` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/generateApprovalUrl`: Generates a URL that can be rendered in an iframe to display the permissions (if any) of a product.
- `androidenterprise.managedconfigurationssettings.list` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/managedConfigurationsSettings`: Lists all the managed configurations settings for the specified app.
- `androidenterprise.products.getPermissions` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/permissions`: Retrieves the Android app permissions required by this app.
- `androidenterprise.products.unapprove` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/products/{productId}/unapprove`: Unapproves the specified product (and the relevant app permissions, if any) Note: This item has…
- `androidenterprise.enterprises.sendTestPushNotification` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/sendTestPushNotification`: Sends a test notification to validate the EMM integration with the Google Cloud Pub/Sub service…
- `androidenterprise.enterprises.getServiceAccount` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccount`: Returns a service account and credentials.
- `androidenterprise.serviceaccountkeys.list` — `GET /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys`: Lists all active credentials for the service account associated with this enterprise.
- `androidenterprise.serviceaccountkeys.insert` — `POST /androidenterprise/v1/enterprises/{enterpriseId}/serviceAccountKeys`: Generates new credentials for the service account associated with this enterprise.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/`.
