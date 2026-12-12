---
name: apisguru-apis-amazonaws-com-rolesanywhere-2018-05-10-openapi
description: Call the IAM Roles Anywhere API (version 2018-05-10, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rolesanywhere-2018-05-10-openapi. Use when a task mentions IAM Roles Anywhere or operations such as ListProfiles, CreateProfile, ListTrustAnchors.
---

# IAM Roles Anywhere

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IAM Roles Anywhere API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rolesanywhere-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rolesanywhere-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rolesanywhere.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 28 shown)

- `ListProfiles` — `GET /profiles`: Lists all profiles in the authenticated account and Amazon Web Services Region.
- `CreateProfile` — `POST /profiles`: Creates a profile , a list of the roles that Roles Anywhere service is trusted to assume.
- `ListTrustAnchors` — `GET /trustanchors`: Lists the trust anchors in the authenticated account and Amazon Web Services Region.
- `CreateTrustAnchor` — `POST /trustanchors`: Creates a trust anchor to establish trust between IAM Roles Anywhere and your certificate…
- `GetCrl` — `GET /crl/{crlId}`: Gets a certificate revocation list (CRL).
- `DeleteCrl` — `DELETE /crl/{crlId}`: Deletes a certificate revocation list (CRL).
- `UpdateCrl` — `PATCH /crl/{crlId}`: Updates the certificate revocation list (CRL).
- `GetProfile` — `GET /profile/{profileId}`: Gets a profile.
- `DeleteProfile` — `DELETE /profile/{profileId}`: Deletes a profile.
- `UpdateProfile` — `PATCH /profile/{profileId}`: Updates a profile , a list of the roles that IAM Roles Anywhere service is trusted to assume.
- `GetTrustAnchor` — `GET /trustanchor/{trustAnchorId}`: Gets a trust anchor.
- `DeleteTrustAnchor` — `DELETE /trustanchor/{trustAnchorId}`: Deletes a trust anchor.
- `UpdateTrustAnchor` — `PATCH /trustanchor/{trustAnchorId}`: Updates a trust anchor.
- `DisableCrl` — `POST /crl/{crlId}/disable`: Disables a certificate revocation list (CRL).
- `DisableProfile` — `POST /profile/{profileId}/disable`: Disables a profile.
- `DisableTrustAnchor` — `POST /trustanchor/{trustAnchorId}/disable`: Disables a trust anchor.
- `EnableCrl` — `POST /crl/{crlId}/enable`: Enables a certificate revocation list (CRL).
- `EnableProfile` — `POST /profile/{profileId}/enable`: Enables temporary credential requests for a profile.
- `EnableTrustAnchor` — `POST /trustanchor/{trustAnchorId}/enable`: Enables a trust anchor.
- `GetSubject` — `GET /subject/{subjectId}`: Gets a subject , which associates a certificate identity with authentication attempts.
- `ListCrls` — `GET /crls`: Lists all certificate revocation lists (CRL) in the authenticated account and Amazon Web Services…
- `ImportCrl` — `POST /crls`: Imports the certificate revocation list (CRL).
- `ListSubjects` — `GET /subjects`: Lists the subjects in the authenticated account and Amazon Web Services Region.
- `ListTagsForResource` — `GET /ListTagsForResource#resourceArn`: Lists the tags attached to the resource.
- `PutNotificationSettings` — `PATCH /put-notifications-settings`: Attaches a list of notification settings to a trust anchor.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rolesanywhere-2018-05-10-openapi/`.
