---
name: apisguru-apis-amazonaws-com-codestar-2017-04-19-openapi
description: Call the AWS CodeStar API (version 2017-04-19, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi. Use when a task mentions AWS CodeStar or operations such as AssociateTeamMember, CreateProject, CreateUserProfile.
---

# AWS CodeStar

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodeStar API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codestar.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (18)

- `AssociateTeamMember` — `POST /#X-Amz-Target=CodeStar_20170419.AssociateTeamMember`: Adds an IAM user to the team for an AWS CodeStar project.
- `CreateProject` — `POST /#X-Amz-Target=CodeStar_20170419.CreateProject`: Creates a project, including project resources.
- `CreateUserProfile` — `POST /#X-Amz-Target=CodeStar_20170419.CreateUserProfile`: Creates a profile for a user that includes user preferences, such as the display name and email…
- `DeleteProject` — `POST /#X-Amz-Target=CodeStar_20170419.DeleteProject`: Deletes a project, including project resources.
- `DeleteUserProfile` — `POST /#X-Amz-Target=CodeStar_20170419.DeleteUserProfile`: Deletes a user profile in AWS CodeStar, including all personal preference data associated with…
- `DescribeProject` — `POST /#X-Amz-Target=CodeStar_20170419.DescribeProject`: Describes a project and its resources.
- `DescribeUserProfile` — `POST /#X-Amz-Target=CodeStar_20170419.DescribeUserProfile`: Describes a user in AWS CodeStar and the user attributes across all projects.
- `DisassociateTeamMember` — `POST /#X-Amz-Target=CodeStar_20170419.DisassociateTeamMember`: Removes a user from a project.
- `ListProjects` — `POST /#X-Amz-Target=CodeStar_20170419.ListProjects`: Lists all projects in AWS CodeStar associated with your AWS account.
- `ListResources` — `POST /#X-Amz-Target=CodeStar_20170419.ListResources`: Lists resources associated with a project in AWS CodeStar.
- `ListTagsForProject` — `POST /#X-Amz-Target=CodeStar_20170419.ListTagsForProject`: Gets the tags for a project.
- `ListTeamMembers` — `POST /#X-Amz-Target=CodeStar_20170419.ListTeamMembers`: Lists all team members associated with a project.
- `ListUserProfiles` — `POST /#X-Amz-Target=CodeStar_20170419.ListUserProfiles`: Lists all the user profiles configured for your AWS account in AWS CodeStar.
- `TagProject` — `POST /#X-Amz-Target=CodeStar_20170419.TagProject`: Adds tags to a project.
- `UntagProject` — `POST /#X-Amz-Target=CodeStar_20170419.UntagProject`: Removes tags from a project.
- `UpdateProject` — `POST /#X-Amz-Target=CodeStar_20170419.UpdateProject`: Updates a project in AWS CodeStar.
- `UpdateTeamMember` — `POST /#X-Amz-Target=CodeStar_20170419.UpdateTeamMember`: Updates a team member's attributes in an AWS CodeStar project.
- `UpdateUserProfile` — `POST /#X-Amz-Target=CodeStar_20170419.UpdateUserProfile`: Updates a user's profile in AWS CodeStar.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi/`.
