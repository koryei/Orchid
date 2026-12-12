---
name: apisguru-apis-mailchimp-com-3-0-55-openapi
description: Call the Mailchimp Marketing API API (version 3.0.55, 272 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mailchimp.com-3.0.55-openapi. Use when a task mentions Mailchimp Marketing API or operations such as getRoot, getAccountExports, postAccountExport.
---

# Mailchimp Marketing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mailchimp Marketing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mailchimp.com-3.0.55-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mailchimp.com-3.0.55-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://server.api.mailchimp.com/3.0`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 272 shown)

- `getRoot` — `GET /`: List api root resources
- `getAccountExports` — `GET /account-exports`: List account exports
- `postAccountExport` — `POST /account-exports`: Add export
- `getAccountExportId` — `GET /account-exports/{export_id}`: Get account export info
- `getActivityFeedChimpChatter` — `GET /activity-feed/chimp-chatter`: Get latest chimp chatter
- `getAuthorizedApps` — `GET /authorized-apps`: List authorized apps
- `getAuthorizedAppsId` — `GET /authorized-apps/{app_id}`: Get authorized app info
- `getAutomations` — `GET /automations`: List automations
- `postAutomations` — `POST /automations`: Add automation
- `getAutomationsId` — `GET /automations/{workflow_id}`: Get automation info
- `archiveAutomations` — `POST /automations/{workflow_id}/actions/archive`: Archive automation
- `postAutomationsIdActionsPauseAllEmails` — `POST /automations/{workflow_id}/actions/pause-all-emails`: Pause automation emails
- `postAutomationsIdActionsStartAllEmails` — `POST /automations/{workflow_id}/actions/start-all-emails`: Start automation emails
- `getAutomationsIdEmails` — `GET /automations/{workflow_id}/emails`: List automated emails
- `getAutomationsIdEmailsId` — `GET /automations/{workflow_id}/emails/{workflow_email_id}`: Get workflow email info
- `deleteAutomationsIdEmailsId` — `DELETE /automations/{workflow_id}/emails/{workflow_email_id}`: Delete workflow email
- `patchAutomationEmailWorkflowId` — `PATCH /automations/{workflow_id}/emails/{workflow_email_id}`: Update workflow email
- `postAutomationsIdEmailsIdActionsPause` — `POST /automations/{workflow_id}/emails/{workflow_email_id}/actions/pause`: Pause automated email
- `postAutomationsIdEmailsIdActionsStart` — `POST /automations/{workflow_id}/emails/{workflow_email_id}/actions/start`: Start automated email
- `getAutomationsIdEmailsIdQueue` — `GET /automations/{workflow_id}/emails/{workflow_email_id}/queue`: List automated email subscribers
- `postAutomationsIdEmailsIdQueue` — `POST /automations/{workflow_id}/emails/{workflow_email_id}/queue`: Add subscriber to workflow email
- `getAutomationsIdEmailsIdQueueId` — `GET /automations/{workflow_id}/emails/{workflow_email_id}/queue/{subscriber_hash}`: Get automated email subscriber
- `getAutomationsIdRemovedSubscribers` — `GET /automations/{workflow_id}/removed-subscribers`: List subscribers removed from workflow
- `postAutomationsIdRemovedSubscribers` — `POST /automations/{workflow_id}/removed-subscribers`: Remove subscriber from workflow
- `getAutomationsIdRemovedSubscribersId` — `GET /automations/{workflow_id}/removed-subscribers/{subscriber_hash}`: Get subscriber removed from workflow

## Verify

Run `bun test` inside `packages/apisguru-apis-mailchimp.com-3.0.55-openapi/`.
