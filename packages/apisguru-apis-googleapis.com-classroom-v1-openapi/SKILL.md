---
name: apisguru-apis-googleapis-com-classroom-v1-openapi
description: Call the Google Classroom API API (version v1, 61 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-classroom-v1-openapi. Use when a task mentions Google Classroom API or operations such as classroom.courses.list, classroom.courses.create, classroom.courses.aliases.list.
---

# Google Classroom API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Classroom API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-classroom-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-classroom-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://classroom.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 61 shown)

- `classroom.courses.list` — `GET /v1/courses`: Returns a list of courses that the requesting user is permitted to view, restricted to those that…
- `classroom.courses.create` — `POST /v1/courses`: Creates a course.
- `classroom.courses.aliases.list` — `GET /v1/courses/{courseId}/aliases`: Returns a list of aliases for a course.
- `classroom.courses.aliases.create` — `POST /v1/courses/{courseId}/aliases`: Creates an alias for a course.
- `classroom.courses.aliases.delete` — `DELETE /v1/courses/{courseId}/aliases/{alias}`: Deletes an alias of a course.
- `classroom.courses.announcements.list` — `GET /v1/courses/{courseId}/announcements`: Returns a list of announcements that the requester is permitted to view.
- `classroom.courses.announcements.create` — `POST /v1/courses/{courseId}/announcements`: Creates an announcement.
- `classroom.courses.announcements.get` — `GET /v1/courses/{courseId}/announcements/{id}`: Returns an announcement.
- `classroom.courses.announcements.delete` — `DELETE /v1/courses/{courseId}/announcements/{id}`: Deletes an announcement.
- `classroom.courses.announcements.patch` — `PATCH /v1/courses/{courseId}/announcements/{id}`: Updates one or more fields of an announcement.
- `classroom.courses.announcements.modifyAssignees` — `POST /v1/courses/{courseId}/announcements/{id}:modifyAssignees`: Modifies assignee mode and options of an announcement.
- `classroom.courses.courseWork.list` — `GET /v1/courses/{courseId}/courseWork`: Returns a list of course work that the requester is permitted to view.
- `classroom.courses.courseWork.create` — `POST /v1/courses/{courseId}/courseWork`: Creates course work.
- `classroom.courses.courseWork.studentSubmissions.list` — `GET /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions`: Returns a list of student submissions that the requester is permitted to view, factoring in the…
- `classroom.courses.courseWork.studentSubmissions.get` — `GET /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}`: Returns a student submission.
- `classroom.courses.courseWork.studentSubmissions.patch` — `PATCH /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}`: Updates one or more fields of a student submission.
- `classroom.courses.courseWork.studentSubmissions.modifyAttachments` — `POST /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:modifyAttachments`: Modifies attachments of student submission.
- `classroom.courses.courseWork.studentSubmissions.reclaim` — `POST /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:reclaim`: Reclaims a student submission on behalf of the student that owns it.
- `classroom.courses.courseWork.studentSubmissions.return` — `POST /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:return`: Returns a student submission.
- `classroom.courses.courseWork.studentSubmissions.turnIn` — `POST /v1/courses/{courseId}/courseWork/{courseWorkId}/studentSubmissions/{id}:turnIn`: Turns in a student submission.
- `classroom.courses.courseWork.get` — `GET /v1/courses/{courseId}/courseWork/{id}`: Returns course work.
- `classroom.courses.courseWork.delete` — `DELETE /v1/courses/{courseId}/courseWork/{id}`: Deletes a course work.
- `classroom.courses.courseWork.patch` — `PATCH /v1/courses/{courseId}/courseWork/{id}`: Updates one or more fields of a course work.
- `classroom.courses.courseWork.modifyAssignees` — `POST /v1/courses/{courseId}/courseWork/{id}:modifyAssignees`: Modifies assignee mode and options of a coursework.
- `classroom.courses.courseWorkMaterials.list` — `GET /v1/courses/{courseId}/courseWorkMaterials`: Returns a list of course work material that the requester is permitted to view.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-classroom-v1-openapi/`.
