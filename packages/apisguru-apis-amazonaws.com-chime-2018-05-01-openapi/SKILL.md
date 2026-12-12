---
name: apisguru-apis-amazonaws-com-chime-2018-05-01-openapi
description: Call the Amazon Chime API (version 2018-05-01, 191 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-chime-2018-05-01-openapi. Use when a task mentions Amazon Chime or operations such as AssociatePhoneNumberWithUser, AssociatePhoneNumbersWithVoiceConnector, AssociatePhoneNumbersWithVoiceConnectorGroup.
---

# Amazon Chime

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Chime API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-chime-2018-05-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-chime-2018-05-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://service.chime.aws.amazon.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 191 shown)

- `AssociatePhoneNumberWithUser` — `POST /accounts/{accountId}/users/{userId}#operation=associate-phone-number`: Associates a phone number with the specified Amazon Chime user.
- `AssociatePhoneNumbersWithVoiceConnector` — `POST /voice-connectors/{voiceConnectorId}#operation=associate-phone-numbers`: Associates phone numbers with the specified Amazon Chime Voice Connector.
- `AssociatePhoneNumbersWithVoiceConnectorGroup` — `POST /voice-connector-groups/{voiceConnectorGroupId}#operation=associate-phone-numbers`: Associates phone numbers with the specified Amazon Chime Voice Connector group.
- `AssociateSigninDelegateGroupsWithAccount` — `POST /accounts/{accountId}#operation=associate-signin-delegate-groups`: Associates the specified sign-in delegate groups with the specified Amazon Chime account.
- `BatchCreateAttendee` — `POST /meetings/{meetingId}/attendees#operation=batch-create`: Creates up to 100 new attendees for an active Amazon Chime SDK meeting.
- `BatchCreateChannelMembership` — `POST /channels/{channelArn}/memberships#operation=batch-create`: Adds a specified number of users to a channel.
- `BatchCreateRoomMembership` — `POST /accounts/{accountId}/rooms/{roomId}/memberships#operation=batch-create`: Adds up to 50 members to a chat room in an Amazon Chime Enterprise account.
- `BatchDeletePhoneNumber` — `POST /phone-numbers#operation=batch-delete`: Moves phone numbers into the Deletion queue .
- `BatchSuspendUser` — `POST /accounts/{accountId}/users#operation=suspend`: Suspends up to 50 users from a Team or EnterpriseLWA Amazon Chime account.
- `BatchUnsuspendUser` — `POST /accounts/{accountId}/users#operation=unsuspend`: Removes the suspension from up to 50 previously suspended users for the specified Amazon Chime…
- `BatchUpdatePhoneNumber` — `POST /phone-numbers#operation=batch-update`: Updates phone number product types or calling names.
- `ListUsers` — `GET /accounts/{accountId}/users`: Lists the users that belong to the specified Amazon Chime account.
- `BatchUpdateUser` — `POST /accounts/{accountId}/users`: Updates user details within the UpdateUserRequestItem object for up to 20 users for the specified…
- `ListAccounts` — `GET /accounts`: Lists the Amazon Chime accounts under the administrator's AWS account.
- `CreateAccount` — `POST /accounts`: Creates an Amazon Chime account under the administrator's AWS account.
- `ListAppInstances` — `GET /app-instances`: Lists all Amazon Chime AppInstance s created under a single AWS account.
- `CreateAppInstance` — `POST /app-instances`: Creates an Amazon Chime SDK messaging AppInstance under an AWS account.
- `ListAppInstanceAdmins` — `GET /app-instances/{appInstanceArn}/admins`: Returns a list of the administrators in the AppInstance .
- `CreateAppInstanceAdmin` — `POST /app-instances/{appInstanceArn}/admins`: Promotes an AppInstanceUser to an AppInstanceAdmin .
- `CreateAppInstanceUser` — `POST /app-instance-users`: Creates a user under an Amazon Chime AppInstance .
- `ListAttendees` — `GET /meetings/{meetingId}/attendees`: Lists the attendees for the specified Amazon Chime SDK meeting.
- `CreateAttendee` — `POST /meetings/{meetingId}/attendees`: Creates a new attendee for an active Amazon Chime SDK meeting.
- `ListBots` — `GET /accounts/{accountId}/bots`: Lists the bots associated with the administrator's Amazon Chime Enterprise account ID.
- `CreateBot` — `POST /accounts/{accountId}/bots`: Creates a bot for an Amazon Chime Enterprise account.
- `CreateChannel` — `POST /channels`: Creates a channel to which you can add users and send messages.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-chime-2018-05-01-openapi/`.
