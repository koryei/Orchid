---
name: apisguru-apis-slack-com-1-7-0-openapi
description: Call the Slack Web API API (version 1.7.0, 174 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-slack.com-1.7.0-openapi. Use when a task mentions Slack Web API or operations such as adminappsapprove, adminappsapprovedlist, adminappsrequestslist.
---

# Slack Web API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Slack Web API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-slack.com-1.7.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-slack.com-1.7.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://slack.com/api`.
4. Authentication: OAuth 2.0 (`slackAuth`).

## Operations (25 of 174 shown)

- `adminappsapprove` — `POST /admin.apps.approve`: Approve an app for installation on a workspace.
- `adminappsapprovedlist` — `GET /admin.apps.approved.list`: List approved apps for an org or workspace.
- `adminappsrequestslist` — `GET /admin.apps.requests.list`: List app requests for a team/workspace.
- `adminappsrestrict` — `POST /admin.apps.restrict`: Restrict an app for installation on a workspace.
- `adminappsrestrictedlist` — `GET /admin.apps.restricted.list`: List restricted apps for an org or workspace.
- `adminconversationsarchive` — `POST /admin.conversations.archive`: Archive a public or private channel.
- `adminconversationsconvertToPrivate` — `POST /admin.conversations.convertToPrivate`: Convert a public channel to a private channel.
- `adminconversationscreate` — `POST /admin.conversations.create`: Create a public or private channel-based conversation.
- `adminconversationsdelete` — `POST /admin.conversations.delete`: Delete a public or private channel.
- `adminconversationsdisconnectShared` — `POST /admin.conversations.disconnectShared`: Disconnect a connected channel from one or more workspaces.
- `adminconversationsekmlistOriginalConnectedChannelInfo` — `GET /admin.conversations.ekm.listOriginalConnectedChannelInfo`: List all disconnected channels—i.e., channels that were once connected to other workspaces and…
- `adminconversationsgetConversationPrefs` — `GET /admin.conversations.getConversationPrefs`: Get conversation preferences for a public or private channel.
- `adminconversationsgetTeams` — `GET /admin.conversations.getTeams`: Get all the workspaces a given public or private channel is connected to within this Enterprise org.
- `adminconversationsinvite` — `POST /admin.conversations.invite`: Invite a user to a public or private channel.
- `adminconversationsrename` — `POST /admin.conversations.rename`: Rename a public or private channel.
- `adminconversationsrestrictAccessaddGroup` — `POST /admin.conversations.restrictAccess.addGroup`: Add an allowlist of IDP groups for accessing a channel
- `adminconversationsrestrictAccesslistGroups` — `GET /admin.conversations.restrictAccess.listGroups`: List all IDP Groups linked to a channel
- `adminconversationsrestrictAccessremoveGroup` — `POST /admin.conversations.restrictAccess.removeGroup`: Remove a linked IDP group linked from a private channel
- `adminconversationssearch` — `GET /admin.conversations.search`: Search for public or private channels in an Enterprise organization.
- `adminconversationssetConversationPrefs` — `POST /admin.conversations.setConversationPrefs`: Set the posting permissions for a public or private channel.
- `adminconversationssetTeams` — `POST /admin.conversations.setTeams`: Set the workspaces in an Enterprise grid org that connect to a public or private channel.
- `adminconversationsunarchive` — `POST /admin.conversations.unarchive`: Unarchive a public or private channel.
- `adminemojiadd` — `POST /admin.emoji.add`: Add an emoji.
- `adminemojiaddAlias` — `POST /admin.emoji.addAlias`: Add an emoji alias.
- `adminemojilist` — `GET /admin.emoji.list`: List emoji for an Enterprise Grid organization.

## Verify

Run `bun test` inside `packages/apisguru-apis-slack.com-1.7.0-openapi/`.
