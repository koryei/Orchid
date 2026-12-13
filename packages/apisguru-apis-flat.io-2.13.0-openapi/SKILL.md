---
name: apisguru-apis-flat-io-2-13-0-openapi
description: Call the Flat API API (version 2.13.0, 81 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-flat.io-2.13.0-openapi. Use when a task mentions Flat API or operations such as listClasses, createClass, enrollClass.
---

# Flat API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flat API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-flat.io-2.13.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-flat.io-2.13.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.flat.io/v2`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 81 shown)

- `listClasses` — `GET /classes`: List the classes available for the current user
- `createClass` — `POST /classes`: Create a new class
- `enrollClass` — `POST /classes/enroll/{enrollmentCode}`: Join a class
- `getClass` — `GET /classes/{class}`: Get the details of a single class
- `updateClass` — `PUT /classes/{class}`: Update the class
- `activateClass` — `POST /classes/{class}/activate`: Activate the class
- `archiveClass` — `POST /classes/{class}/archive`: Archive the class
- `unarchiveClass` — `DELETE /classes/{class}/archive`: Unarchive the class
- `listAssignments` — `GET /classes/{class}/assignments`: Assignments listing
- `createAssignment` — `POST /classes/{class}/assignments`: Assignment creation
- `archiveAssignment` — `POST /classes/{class}/assignments/{assignment}/archive`: Archive the assignment
- `unarchiveAssignment` — `DELETE /classes/{class}/assignments/{assignment}/archive`: Unarchive the assignment.
- `copyAssignment` — `POST /classes/{class}/assignments/{assignment}/copy`: Copy an assignment
- `getSubmissions` — `GET /classes/{class}/assignments/{assignment}/submissions`: List the students' submissions
- `createSubmission` — `PUT /classes/{class}/assignments/{assignment}/submissions`: Create or edit a submission
- `exportSubmissionsReviewsAsCsv` — `GET /classes/{class}/assignments/{assignment}/submissions/csv`: CSV Grades exports
- `exportSubmissionsReviewsAsExcel` — `GET /classes/{class}/assignments/{assignment}/submissions/excel`: Excel Grades exports
- `getSubmission` — `GET /classes/{class}/assignments/{assignment}/submissions/{submission}`: Get a student submission
- `editSubmission` — `PUT /classes/{class}/assignments/{assignment}/submissions/{submission}`: Edit a submission
- `deleteSubmission` — `DELETE /classes/{class}/assignments/{assignment}/submissions/{submission}`: Delete a submission
- `getSubmissionComments` — `GET /classes/{class}/assignments/{assignment}/submissions/{submission}/comments`: List the feedback comments of a submission
- `postSubmissionComment` — `POST /classes/{class}/assignments/{assignment}/submissions/{submission}/comments`: Add a feedback comment to a submission
- `updateSubmissionComment` — `PUT /classes/{class}/assignments/{assignment}/submissions/{submission}/comments/{comment}`: Update a feedback comment to a submission
- `deleteSubmissionComment` — `DELETE /classes/{class}/assignments/{assignment}/submissions/{submission}/comments/{comment}`: Delete a feedback comment to a submission
- `getSubmissionHistory` — `GET /classes/{class}/assignments/{assignment}/submissions/{submission}/history`: Get the history of the submission

## Verify

Run `bun test` inside `packages/apisguru-apis-flat.io-2.13.0-openapi/`.
