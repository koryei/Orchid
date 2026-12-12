---
name: apisguru-apis-amazonaws-com-alexaforbusiness-2017-11-09-openapi
description: Call the Alexa For Business API (version 2017-11-09, 93 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-alexaforbusiness-2017-11-09-openapi. Use when a task mentions Alexa For Business or operations such as ApproveSkill, AssociateContactWithAddressBook, AssociateDeviceWithNetworkProfile.
---

# Alexa For Business

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Alexa For Business API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-alexaforbusiness-2017-11-09-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-alexaforbusiness-2017-11-09-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://a4b.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 93 shown)

- `ApproveSkill` — `POST /#X-Amz-Target=AlexaForBusiness.ApproveSkill`: Associates a skill with the organization under the customer's AWS account.
- `AssociateContactWithAddressBook` — `POST /#X-Amz-Target=AlexaForBusiness.AssociateContactWithAddressBook`: Associates a contact with a given address book.
- `AssociateDeviceWithNetworkProfile` — `POST /#X-Amz-Target=AlexaForBusiness.AssociateDeviceWithNetworkProfile`: Associates a device with the specified network profile.
- `AssociateDeviceWithRoom` — `POST /#X-Amz-Target=AlexaForBusiness.AssociateDeviceWithRoom`: Associates a device with a given room.
- `AssociateSkillGroupWithRoom` — `POST /#X-Amz-Target=AlexaForBusiness.AssociateSkillGroupWithRoom`: Associates a skill group with a given room.
- `AssociateSkillWithSkillGroup` — `POST /#X-Amz-Target=AlexaForBusiness.AssociateSkillWithSkillGroup`: Associates a skill with a skill group.
- `AssociateSkillWithUsers` — `POST /#X-Amz-Target=AlexaForBusiness.AssociateSkillWithUsers`: Makes a private skill available for enrolled users to enable on their devices.
- `CreateAddressBook` — `POST /#X-Amz-Target=AlexaForBusiness.CreateAddressBook`: Creates an address book with the specified details.
- `CreateBusinessReportSchedule` — `POST /#X-Amz-Target=AlexaForBusiness.CreateBusinessReportSchedule`: Creates a recurring schedule for usage reports to deliver to the specified S3 location with a…
- `CreateConferenceProvider` — `POST /#X-Amz-Target=AlexaForBusiness.CreateConferenceProvider`: Adds a new conference provider under the user's AWS account.
- `CreateContact` — `POST /#X-Amz-Target=AlexaForBusiness.CreateContact`: Creates a contact with the specified details.
- `CreateGatewayGroup` — `POST /#X-Amz-Target=AlexaForBusiness.CreateGatewayGroup`: Creates a gateway group with the specified details.
- `CreateNetworkProfile` — `POST /#X-Amz-Target=AlexaForBusiness.CreateNetworkProfile`: Creates a network profile with the specified details.
- `CreateProfile` — `POST /#X-Amz-Target=AlexaForBusiness.CreateProfile`: Creates a new room profile with the specified details.
- `CreateRoom` — `POST /#X-Amz-Target=AlexaForBusiness.CreateRoom`: Creates a room with the specified details.
- `CreateSkillGroup` — `POST /#X-Amz-Target=AlexaForBusiness.CreateSkillGroup`: Creates a skill group with a specified name and description.
- `CreateUser` — `POST /#X-Amz-Target=AlexaForBusiness.CreateUser`: Creates a user.
- `DeleteAddressBook` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteAddressBook`: Deletes an address book by the address book ARN.
- `DeleteBusinessReportSchedule` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteBusinessReportSchedule`: Deletes the recurring report delivery schedule with the specified schedule ARN.
- `DeleteConferenceProvider` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteConferenceProvider`: Deletes a conference provider.
- `DeleteContact` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteContact`: Deletes a contact by the contact ARN.
- `DeleteDevice` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteDevice`: Removes a device from Alexa For Business.
- `DeleteDeviceUsageData` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteDeviceUsageData`: When this action is called for a specified shared device, it allows authorized users to delete the…
- `DeleteGatewayGroup` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteGatewayGroup`: Deletes a gateway group.
- `DeleteNetworkProfile` — `POST /#X-Amz-Target=AlexaForBusiness.DeleteNetworkProfile`: Deletes a network profile by the network profile ARN.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-alexaforbusiness-2017-11-09-openapi/`.
