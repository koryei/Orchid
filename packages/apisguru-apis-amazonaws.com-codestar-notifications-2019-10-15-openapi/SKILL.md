---
name: apisguru-apis-amazonaws-com-codestar-notifications-2019-10-b4c8d
description: Call the AWS CodeStar Notifications API (version 2019-10-15, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codestar-notifications-2019-10-15-openapi. Use when a task mentions AWS CodeStar Notifications or operations such as CreateNotificationRule, DeleteNotificationRule, DeleteTarget.
---

# AWS CodeStar Notifications

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodeStar Notifications API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codestar-notifications-2019-10-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codestar-notifications-2019-10-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codestar-notifications.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CreateNotificationRule` — `POST /createNotificationRule`: Creates a notification rule for a resource.
- `DeleteNotificationRule` — `POST /deleteNotificationRule`: Deletes a notification rule for a resource.
- `DeleteTarget` — `POST /deleteTarget`: Deletes a specified target for notifications.
- `DescribeNotificationRule` — `POST /describeNotificationRule`: Returns information about a specified notification rule.
- `ListEventTypes` — `POST /listEventTypes`: Returns information about the event types available for configuring notifications.
- `ListNotificationRules` — `POST /listNotificationRules`: Returns a list of the notification rules for an Amazon Web Services account.
- `ListTagsForResource` — `POST /listTagsForResource`: Returns a list of the tags associated with a notification rule.
- `ListTargets` — `POST /listTargets`: Returns a list of the notification rule targets for an Amazon Web Services account.
- `Subscribe` — `POST /subscribe`: Creates an association between a notification rule and an Chatbot topic or Chatbot client so that…
- `TagResource` — `POST /tagResource`: Associates a set of provided tags with a notification rule.
- `Unsubscribe` — `POST /unsubscribe`: Removes an association between a notification rule and an Chatbot topic so that subscribers to…
- `UntagResource` — `POST /untagResource/{resourceArn}#tagKeys`: Removes the association between one or more provided tags and a notification rule.
- `UpdateNotificationRule` — `POST /updateNotificationRule`: Updates a notification rule for a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codestar-notifications-2019-10-15-openapi/`.
