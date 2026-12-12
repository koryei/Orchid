---
name: apisguru-apis-whatsapp-local-1-0-openapi
description: Call the WhatsApp Business API API (version 1.0, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-whatsapp.local-1.0-openapi. Use when a task mentions WhatsApp Business API or operations such as RequestCode, SetShards, RegisterAccount.
---

# WhatsApp Business API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WhatsApp Business API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-whatsapp.local-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-whatsapp.local-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://whatsapp.local`.
4. Authentication: HTTP Bearer (`bearerAuth`), HTTP Basic (`httpBasic`).

## Operations (25 of 55 shown)

- `RequestCode` — `POST /account`: Request-Code
- `SetShards` — `POST /account/shards`: Set-Shards
- `RegisterAccount` — `POST /account/verify`: Register-Account
- `UploadCertificate` — `POST /certificates/external`: Upload-Certificate
- `DownloadCaCertificate` — `GET /certificates/external/ca`: Download-CA-Certificate
- `DownloadWebhookCaCertificate` — `GET /certificates/webhooks/ca`: Download Webhook CA Certificate
- `UploadWebhookCaCertificate` — `POST /certificates/webhooks/ca`: Upload Webhook CA Certificate
- `DeleteWebhookCaCertificate` — `DELETE /certificates/webhooks/ca`: Delete Webhook CA Certificate
- `CheckContact` — `POST /contacts`: Check-Contact
- `GetAllGroups` — `GET /groups`: Get-All-Groups
- `CreateGroup` — `POST /groups`: Create-Group
- `GetGroupInfo` — `GET /groups/{GroupId}`: Get-Group-Info
- `UpdateGroupInfo` — `PUT /groups/{GroupId}`: Update-Group-Info
- `DemoteGroupAdmin` — `DELETE /groups/{GroupId}/admins`: Demote-Group-Admin
- `PromoteToGroupAdmin` — `PATCH /groups/{GroupId}/admins`: Promote-To-Group-Admin
- `GetGroupIconBinary` — `GET /groups/{GroupId}/icon`: Get-Group-Icon-Binary
- `SetGroupIcon` — `POST /groups/{GroupId}/icon`: Set-Group-Icon
- `DeleteGroupIcon` — `DELETE /groups/{GroupId}/icon`: Delete-Group-Icon
- `GetGroupInvite` — `GET /groups/{GroupId}/invite`: Get-Group-Invite
- `DeleteGroupInvite` — `DELETE /groups/{GroupId}/invite`: Delete-Group-Invite
- `LeaveGroup` — `POST /groups/{GroupId}/leave`: Leave-Group
- `RemoveGroupParticipant` — `DELETE /groups/{GroupId}/participants`: Remove-Group-Participant
- `CheckHealth` — `GET /health`: Check-Health
- `UploadMedia` — `POST /media`: Upload-Media
- `DownloadMedia` — `GET /media/{MediaId}`: Download-Media

## Verify

Run `bun test` inside `packages/apisguru-apis-whatsapp.local-1.0-openapi/`.
