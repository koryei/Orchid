---
name: apisguru-apis-learnifier-com-1-1-0-swagger
description: Call the Learnifier API (version 1.1.0, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-learnifier.com-1.1.0-swagger. Use when a task mentions Learnifier, or asks to list organization units, create a project, add or activate a project participant, manage user groups, or look up users and participations by external id.
---

# Learnifier

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Learnifier API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Pick this package when a request sounds like one of these. Each line names the operation it maps to.

- "List the organization units" or "which org units exist" → `listOrgUnits` (`GET /orgunits`).
- "Create an organization unit" or "add a client organization" → `addOrgUnit` (`POST /orgunits`).
- "Show org unit 12" or "update the country of an org unit" → `getOrgUnit` (`GET /orgunits/{orgid}`), `updateOrgUnit` (`PATCH /orgunits/{orgid}`).
- "List the projects in this org unit" or "create a project for org 12" → `listOrgUnitProjects`, `createProject` (`/orgunits/{orgid}/projects`).
- "Get, rename or delete project 34" → `getProject`, `updateProject`, `deleteProject` (`/orgunits/{orgid}/projects/{projectid}`).
- "Who is in this project?" or "add jane@example.com to the project" → `listProjectParticipants`, `addParticipant`.
- "Activate participant 7" or "send the participant a login link" → `activateParticipant`, `participantLoginLink` (`.../participants/${participantId}/...`).
- "Remove participant 7 from the project" → `deleteParticipant`.
- "Who works on this project?" → `listProjectTeamMembers` (`.../teammembers`).
- "List the user groups of org 12", "create a group", "who is in group 5", "add or remove a group member" → `listUserGroups`, `createUserGroup`, `getUserGroup`, `listUserGroupMembers`, `addUserGroupMember`, `removeUserGroupMember`.
- "List all users" or "create a user" → `listUsers`, `addUser` (`/users`).
- "Look up user u-1", "change a user's name" or "the projects user u-1 takes part in" → `getUser`, `updateUser`, `getUserProjectParticipations`.
- "Find the user, org unit, project or participation with external id X" → `getUserByExternalId`, `getOrgUnitByExternalId`, `getProjectByExternalId`, `getParticipationByExternalId` (all take an `extid` query parameter).
- "Show the profile picture of user u-1" → `getUserProfilePicture` (needs the user id and an API key).
- "List the global user groups" or "the members of global group 3" → `listGlobalUserGroups`, `listGlobalUserGroupMembers`.
- "List the course design templates" → `listCourseDesigns` (`GET /coursedesigns`).

In the MCP server the same operations appear as snake_case tools: `list_org_units`, `create_project`, `add_participant`, `activate_participant`, `participant_login_link`, `list_users`, `get_user`, and so on.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-learnifier.com-1.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-learnifier.com-1.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://learnifier.com` by default (the OpenAPI document lists `http://learnifier.com`).
4. Authentication: none declared in the OpenAPI document. Pass whatever the deployment needs as `headers` in the `OrchidClient` options.

## Operations (25 of 34 shown)

- `listCourseDesigns` — `GET /coursedesigns`: Lists all global course design templates
- `getOrgUnitByExternalId` — `GET /extorgunit`: Get Organization Unit with External Id
- `getParticipationByExternalId` — `GET /extparticipation`: Gets a participation by external id
- `getProjectByExternalId` — `GET /extproject`: Gets Organization Unit by external id
- `getUserByExternalId` — `GET /extuser`: Gets a user by external id
- `listGlobalUserGroups` — `GET /globalusergroups`: List Global User Groups
- `listGlobalUserGroupMembers` — `GET /globalusergroups/{groupid}/members`: List of all users in group
- `listOrgUnits` — `GET /orgunits`: Organization Units
- `addOrgUnit` — `POST /orgunits`: Adds an Organization Unit
- `getOrgUnit` — `GET /orgunits/{orgid}`: Get Organization Unit
- `updateOrgUnit` — `PATCH /orgunits/{orgid}`: Updates an Organization Unit
- `listOrgUnitProjects` — `GET /orgunits/{orgid}/projects`: Organization Unit Projects
- `createProject` — `POST /orgunits/{orgid}/projects`: Create project
- `getProject` — `GET /orgunits/{orgid}/projects/{projectid}`: Project information
- `deleteProject` — `DELETE /orgunits/{orgid}/projects/{projectid}`: Deletes the project
- `updateProject` — `PATCH /orgunits/{orgid}/projects/{projectid}`: Update project information
- `listProjectParticipants` — `GET /orgunits/{orgid}/projects/{projectid}/participants`: Project participants
- `addParticipant` — `POST /orgunits/{orgid}/projects/{projectid}/participants`: Add participant
- `deleteParticipant` — `DELETE /orgunits/{orgid}/projects/{projectid}/participants/${participantId}`: Deletes a participant
- `activateParticipant` — `POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate`: Activate participant
- `participantLoginLink` — `POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink`: Participant login link
- `listProjectTeamMembers` — `GET /orgunits/{orgid}/projects/{projectid}/teammembers`: Project team members
- `listUserGroups` — `GET /orgunits/{orgid}/usergroups`: List User Groups
- `createUserGroup` — `POST /orgunits/{orgid}/usergroups`: Create a User Group
- `getUserGroup` — `GET /orgunits/{orgid}/usergroups/{groupid}`: Get user group

The remaining 9 operations are listed in `SDK_ENDPOINTS` in `src/client.ts`.

## Verify

Run `bun test` inside `packages/apisguru-apis-learnifier.com-1.1.0-swagger/`.
