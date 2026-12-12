---
name: apisguru-apis-amazonaws-com-chime-sdk-meetings-2021-07-15-a54c9
description: Call the Amazon Chime SDK Meetings API (version 2021-07-15, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-chime-sdk-meetings-2021-07-15-openapi. Use when a task mentions Amazon Chime SDK Meetings or operations such as BatchCreateAttendee, BatchUpdateAttendeeCapabilitiesExcept, ListAttendees.
---

# Amazon Chime SDK Meetings

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Chime SDK Meetings API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-chime-sdk-meetings-2021-07-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-chime-sdk-meetings-2021-07-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://meetings-chime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `BatchCreateAttendee` — `POST /meetings/{MeetingId}/attendees#operation=batch-create`: Creates up to 100 attendees for an active Amazon Chime SDK meeting.
- `BatchUpdateAttendeeCapabilitiesExcept` — `PUT /meetings/{MeetingId}/attendees/capabilities#operation=batch-update-except`: Updates AttendeeCapabilities except the capabilities listed in an ExcludedAttendeeIds table.
- `ListAttendees` — `GET /meetings/{MeetingId}/attendees`: Lists the attendees for the specified Amazon Chime SDK meeting.
- `CreateAttendee` — `POST /meetings/{MeetingId}/attendees`: Creates a new attendee for an active Amazon Chime SDK meeting.
- `CreateMeeting` — `POST /meetings`: Creates a new Amazon Chime SDK meeting in the specified media Region with no initial attendees.
- `CreateMeetingWithAttendees` — `POST /meetings#operation=create-attendees`: Creates a new Amazon Chime SDK meeting in the specified media Region, with attendees.
- `GetAttendee` — `GET /meetings/{MeetingId}/attendees/{AttendeeId}`: Gets the Amazon Chime SDK attendee details for a specified meeting ID and attendee ID.
- `DeleteAttendee` — `DELETE /meetings/{MeetingId}/attendees/{AttendeeId}`: Deletes an attendee from the specified Amazon Chime SDK meeting and deletes their JoinToken .
- `GetMeeting` — `GET /meetings/{MeetingId}`: Gets the Amazon Chime SDK meeting details for the specified meeting ID.
- `DeleteMeeting` — `DELETE /meetings/{MeetingId}`: Deletes the specified Amazon Chime SDK meeting.
- `ListTagsForResource` — `GET /tags#arn`: Returns a list of the tags available for the specified resource.
- `StartMeetingTranscription` — `POST /meetings/{MeetingId}/transcription#operation=start`: Starts transcription for the specified meetingId .
- `StopMeetingTranscription` — `POST /meetings/{MeetingId}/transcription#operation=stop`: Stops transcription for the specified meetingId .
- `TagResource` — `POST /tags#operation=tag-resource`: The resource that supports tags.
- `UntagResource` — `POST /tags#operation=untag-resource`: Removes the specified tags from the specified resources.
- `UpdateAttendeeCapabilities` — `PUT /meetings/{MeetingId}/attendees/{AttendeeId}/capabilities`: The capabilities that you want to update.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-chime-sdk-meetings-2021-07-15-openapi/`.
