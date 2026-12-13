---
name: apisguru-apis-amazonaws-com-ssm-contacts-2021-05-03-openapi
description: Call the AWS Systems Manager Incident Manager Contacts API (version 2021-05-03, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ssm-contacts-2021-05-03-openapi. Use when a task mentions AWS Systems Manager Incident Manager Contacts or operations such as AcceptPage, ActivateContactChannel, CreateContact.
---

# AWS Systems Manager Incident Manager Contacts

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Systems Manager Incident Manager Contacts API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ssm-contacts-2021-05-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ssm-contacts-2021-05-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ssm-contacts.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 39 shown)

- `AcceptPage` — `POST /#X-Amz-Target=SSMContacts.AcceptPage`: Used to acknowledge an engagement to a contact channel during an incident.
- `ActivateContactChannel` — `POST /#X-Amz-Target=SSMContacts.ActivateContactChannel`: Activates a contact's contact channel.
- `CreateContact` — `POST /#X-Amz-Target=SSMContacts.CreateContact`: Contacts are either the contacts that Incident Manager engages during an incident or the…
- `CreateContactChannel` — `POST /#X-Amz-Target=SSMContacts.CreateContactChannel`: A contact channel is the method that Incident Manager uses to engage your contact.
- `CreateRotation` — `POST /#X-Amz-Target=SSMContacts.CreateRotation`: Creates a rotation in an on-call schedule.
- `CreateRotationOverride` — `POST /#X-Amz-Target=SSMContacts.CreateRotationOverride`: Creates an override for a rotation in an on-call schedule.
- `DeactivateContactChannel` — `POST /#X-Amz-Target=SSMContacts.DeactivateContactChannel`: To no longer receive Incident Manager engagements to a contact channel, you can deactivate the…
- `DeleteContact` — `POST /#X-Amz-Target=SSMContacts.DeleteContact`: To remove a contact from Incident Manager, you can delete the contact.
- `DeleteContactChannel` — `POST /#X-Amz-Target=SSMContacts.DeleteContactChannel`: To no longer receive engagements on a contact channel, you can delete the channel from a contact.
- `DeleteRotation` — `POST /#X-Amz-Target=SSMContacts.DeleteRotation`: Deletes a rotation from the system.
- `DeleteRotationOverride` — `POST /#X-Amz-Target=SSMContacts.DeleteRotationOverride`: Deletes an existing override for an on-call rotation.
- `DescribeEngagement` — `POST /#X-Amz-Target=SSMContacts.DescribeEngagement`: Incident Manager uses engagements to engage contacts and escalation plans during an incident.
- `DescribePage` — `POST /#X-Amz-Target=SSMContacts.DescribePage`: Lists details of the engagement to a contact channel.
- `GetContact` — `POST /#X-Amz-Target=SSMContacts.GetContact`: Retrieves information about the specified contact or escalation plan.
- `GetContactChannel` — `POST /#X-Amz-Target=SSMContacts.GetContactChannel`: List details about a specific contact channel.
- `GetContactPolicy` — `POST /#X-Amz-Target=SSMContacts.GetContactPolicy`: Retrieves the resource policies attached to the specified contact or escalation plan.
- `GetRotation` — `POST /#X-Amz-Target=SSMContacts.GetRotation`: Retrieves information about an on-call rotation.
- `GetRotationOverride` — `POST /#X-Amz-Target=SSMContacts.GetRotationOverride`: Retrieves information about an override to an on-call rotation.
- `ListContactChannels` — `POST /#X-Amz-Target=SSMContacts.ListContactChannels`: Lists all contact channels for the specified contact.
- `ListContacts` — `POST /#X-Amz-Target=SSMContacts.ListContacts`: Lists all contacts and escalation plans in Incident Manager.
- `ListEngagements` — `POST /#X-Amz-Target=SSMContacts.ListEngagements`: Lists all engagements that have happened in an incident.
- `ListPageReceipts` — `POST /#X-Amz-Target=SSMContacts.ListPageReceipts`: Lists all of the engagements to contact channels that have been acknowledged.
- `ListPageResolutions` — `POST /#X-Amz-Target=SSMContacts.ListPageResolutions`: Returns the resolution path of an engagement.
- `ListPagesByContact` — `POST /#X-Amz-Target=SSMContacts.ListPagesByContact`: Lists the engagements to a contact's contact channels.
- `ListPagesByEngagement` — `POST /#X-Amz-Target=SSMContacts.ListPagesByEngagement`: Lists the engagements to contact channels that occurred by engaging a contact.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ssm-contacts-2021-05-03-openapi/`.
