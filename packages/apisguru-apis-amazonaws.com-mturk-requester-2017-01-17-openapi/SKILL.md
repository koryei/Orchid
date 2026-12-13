---
name: apisguru-apis-amazonaws-com-mturk-requester-2017-01-17-openapi
description: Call the Amazon Mechanical Turk API (version 2017-01-17, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mturk-requester-2017-01-17-openapi. Use when a task mentions Amazon Mechanical Turk or operations such as AcceptQualificationRequest, ApproveAssignment, AssociateQualificationWithWorker.
---

# Amazon Mechanical Turk

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Mechanical Turk API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mturk-requester-2017-01-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mturk-requester-2017-01-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mturk-requester.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 39 shown)

- `AcceptQualificationRequest` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.AcceptQualificationRequest`: The AcceptQualificationRequest operation approves a Worker's request for a Qualification.
- `ApproveAssignment` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ApproveAssignment`: The ApproveAssignment operation approves the results of a completed assignment.
- `AssociateQualificationWithWorker` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.AssociateQualificationWithWorker`: The AssociateQualificationWithWorker operation gives a Worker a Qualification.
- `CreateAdditionalAssignmentsForHIT` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.CreateAdditionalAssignmentsForHIT`: The CreateAdditionalAssignmentsForHIT operation increases the maximum number of assignments of an…
- `CreateHIT` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.CreateHIT`: The CreateHIT operation creates a new Human Intelligence Task (HIT).
- `CreateHITType` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.CreateHITType`: The CreateHITType operation creates a new HIT type.
- `CreateHITWithHITType` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.CreateHITWithHITType`: The CreateHITWithHITType operation creates a new Human Intelligence Task (HIT) using an existing…
- `CreateQualificationType` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.CreateQualificationType`: The CreateQualificationType operation creates a new Qualification type, which is represented by a…
- `CreateWorkerBlock` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.CreateWorkerBlock`: The CreateWorkerBlock operation allows you to prevent a Worker from working on your HITs.
- `DeleteHIT` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.DeleteHIT`: The DeleteHIT operation is used to delete HIT that is no longer needed.
- `DeleteQualificationType` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.DeleteQualificationType`: The DeleteQualificationType deletes a Qualification type and deletes any HIT types that are…
- `DeleteWorkerBlock` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.DeleteWorkerBlock`: The DeleteWorkerBlock operation allows you to reinstate a blocked Worker to work on your HITs.
- `DisassociateQualificationFromWorker` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.DisassociateQualificationFromWorker`: The DisassociateQualificationFromWorker revokes a previously granted Qualification from a user.
- `GetAccountBalance` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.GetAccountBalance`: The GetAccountBalance operation retrieves the Prepaid HITs balance in your Amazon Mechanical Turk…
- `GetAssignment` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.GetAssignment`: The GetAssignment operation retrieves the details of the specified Assignment.
- `GetFileUploadURL` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.GetFileUploadURL`: The GetFileUploadURL operation generates and returns a temporary URL.
- `GetHIT` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.GetHIT`: The GetHIT operation retrieves the details of the specified HIT.
- `GetQualificationScore` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.GetQualificationScore`: The GetQualificationScore operation returns the value of a Worker's Qualification for a given…
- `GetQualificationType` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.GetQualificationType`: The GetQualificationType operation retrieves information about a Qualification type using its ID.
- `ListAssignmentsForHIT` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ListAssignmentsForHIT`: The ListAssignmentsForHIT operation retrieves completed assignments for a HIT.
- `ListBonusPayments` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ListBonusPayments`: The ListBonusPayments operation retrieves the amounts of bonuses you have paid to Workers for a…
- `ListHITs` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ListHITs`: The ListHITs operation returns all of a Requester's HITs.
- `ListHITsForQualificationType` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ListHITsForQualificationType`: The ListHITsForQualificationType operation returns the HITs that use the given Qualification type…
- `ListQualificationRequests` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ListQualificationRequests`: The ListQualificationRequests operation retrieves requests for Qualifications of a particular…
- `ListQualificationTypes` — `POST /#X-Amz-Target=MTurkRequesterServiceV20170117.ListQualificationTypes`: The ListQualificationTypes operation returns a list of Qualification types, filtered by an…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mturk-requester-2017-01-17-openapi/`.
