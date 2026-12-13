---
name: apisguru-apis-exavault-com-2-0-openapi
description: Call the ExaVault API (version 2.0, 59 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-exavault.com-2.0-openapi. Use when a task mentions ExaVault or operations such as getAccount, updateAccount, getSessionLogs.
---

# ExaVault

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ExaVault API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-exavault.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-exavault.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://accountname.exavault.com/api/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 59 shown)

- `getAccount` — `GET /account`: Get account settings
- `updateAccount` — `PATCH /account`: Update account settings
- `getSessionLogs` — `GET /activity/session`: Get activity logs
- `getWebhookLogs` — `GET /activity/webhooks`: Get webhook logs
- `getEmailLists` — `GET /email-lists`: Get all email groups
- `addEmailList` — `POST /email-lists`: Create new email list
- `getEmailListById` — `GET /email-lists/{id}`: Get individual email group
- `deleteEmailListById` — `DELETE /email-lists/{id}`: Delete an email group with given id
- `updateEmailListById` — `PATCH /email-lists/{id}`: Update an email group
- `sendReferralEmail` — `POST /email/referral`: Send referral email to a given address
- `sendWelcomeEmail` — `POST /email/welcome/{username}`: Resend welcome email to specific user
- `getFormByShareHash` — `GET /forms`: Get receive folder form settings
- `getFormEntries` — `GET /forms/entries/{id}`: Get form data entries for a receive
- `deleteFormMessageById` — `DELETE /forms/entries/{id}`: Delete a receive form submission
- `getFormById` — `GET /forms/{id}`: Get receive folder form by Id
- `updateFormById` — `PATCH /forms/{id}`: Updates a form with given parameters
- `listNotifications` — `GET /notifications`: Get a list of notifications
- `addNotification` — `POST /notifications`: Create a new notification
- `getNotificationById` — `GET /notifications/{id}`: Get notification details
- `deleteNotificationById` — `DELETE /notifications/{id}`: Delete a notification
- `updateNotificationById` — `PATCH /notifications/{id}`: Update a notification
- `resendInvitationsForShare` — `POST /recipients/shares/invites/{shareId}`: Resend invitations to share recipients
- `getResourceInfo` — `GET /resources`: Get Resource Properties
- `addFolder` — `POST /resources`: Create a folder
- `deleteResources` — `DELETE /resources`: Delete Resources

## Verify

Run `bun test` inside `packages/apisguru-apis-exavault.com-2.0-openapi/`.
