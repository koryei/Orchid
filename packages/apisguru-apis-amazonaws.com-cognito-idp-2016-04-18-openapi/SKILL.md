---
name: apisguru-apis-amazonaws-com-cognito-idp-2016-04-18-openapi
description: Call the Amazon Cognito Identity Provider API (version 2016-04-18, 103 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cognito-idp-2016-04-18-openapi. Use when a task mentions Amazon Cognito Identity Provider or operations such as AddCustomAttributes, AdminAddUserToGroup, AdminConfirmSignUp.
---

# Amazon Cognito Identity Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Cognito Identity Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cognito-idp-2016-04-18-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cognito-idp-2016-04-18-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cognito-idp.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 103 shown)

- `AddCustomAttributes` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AddCustomAttributes`: Adds additional user attributes to the user pool schema.
- `AdminAddUserToGroup` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminAddUserToGroup`: Adds the specified user to the specified group.
- `AdminConfirmSignUp` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminConfirmSignUp`: Confirms user registration as an admin without using a confirmation code.
- `AdminCreateUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminCreateUser`: Creates a new user in the specified user pool.
- `AdminDeleteUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminDeleteUser`: Deletes a user as an administrator.
- `AdminDeleteUserAttributes` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminDeleteUserAttributes`: Deletes the user attributes in a user pool as an administrator.
- `AdminDisableProviderForUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminDisableProviderForUser`: Prevents the user from signing in with the specified external (SAML or social) identity provider…
- `AdminDisableUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminDisableUser`: Deactivates a user and revokes all access tokens for the user.
- `AdminEnableUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminEnableUser`: Enables the specified user as an administrator.
- `AdminForgetDevice` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminForgetDevice`: Forgets the device, as an administrator.
- `AdminGetDevice` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminGetDevice`: Gets the device, as an administrator.
- `AdminGetUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminGetUser`: Gets the specified user by user name in a user pool as an administrator.
- `AdminInitiateAuth` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminInitiateAuth`: Initiates the authentication flow, as an administrator.
- `AdminLinkProviderForUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminLinkProviderForUser`: Links an existing user account in a user pool ( DestinationUser ) to an identity from an external…
- `AdminListDevices` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminListDevices`: Lists devices, as an administrator.
- `AdminListGroupsForUser` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminListGroupsForUser`: Lists the groups that the user belongs to.
- `AdminListUserAuthEvents` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminListUserAuthEvents`: A history of user activity and any risks detected as part of Amazon Cognito advanced security.
- `AdminRemoveUserFromGroup` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminRemoveUserFromGroup`: Removes the specified user from the specified group.
- `AdminResetUserPassword` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminResetUserPassword`: Resets the specified user's password in a user pool as an administrator.
- `AdminRespondToAuthChallenge` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminRespondToAuthChallenge`: Responds to an authentication challenge, as an administrator.
- `AdminSetUserMFAPreference` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminSetUserMFAPreference`: The user's multi-factor authentication (MFA) preference, including which MFA options are…
- `AdminSetUserPassword` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminSetUserPassword`: Sets the specified user's password in a user pool as an administrator.
- `AdminSetUserSettings` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminSetUserSettings`: This action is no longer supported.
- `AdminUpdateAuthEventFeedback` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminUpdateAuthEventFeedback`: Provides feedback for an authentication event indicating if it was from a valid user.
- `AdminUpdateDeviceStatus` — `POST /#X-Amz-Target=AWSCognitoIdentityProviderService.AdminUpdateDeviceStatus`: Updates the device status as an administrator.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cognito-idp-2016-04-18-openapi/`.
