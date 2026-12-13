---
name: apisguru-apis-amazonaws-com-pinpoint-sms-voice-v2-2022-03-2fcff
description: Call the Amazon Pinpoint SMS Voice V2 API (version 2022-03-31, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-pinpoint-sms-voice-v2-2022-03-31-openapi. Use when a task mentions Amazon Pinpoint SMS Voice V2 or operations such as AssociateOriginationIdentity, CreateConfigurationSet, CreateEventDestination.
---

# Amazon Pinpoint SMS Voice V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Pinpoint SMS Voice V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-pinpoint-sms-voice-v2-2022-03-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-pinpoint-sms-voice-v2-2022-03-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sms-voice.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 43 shown)

- `AssociateOriginationIdentity` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.AssociateOriginationIdentity`: Associates the specified origination identity with a pool.
- `CreateConfigurationSet` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.CreateConfigurationSet`: Creates a new configuration set.
- `CreateEventDestination` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.CreateEventDestination`: Creates a new event destination in a configuration set.
- `CreateOptOutList` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.CreateOptOutList`: Creates a new opt-out list.
- `CreatePool` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.CreatePool`: Creates a new pool and associates the specified origination identity to the pool.
- `DeleteConfigurationSet` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteConfigurationSet`: Deletes an existing configuration set.
- `DeleteDefaultMessageType` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteDefaultMessageType`: Deletes an existing default message type on a configuration set.
- `DeleteDefaultSenderId` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteDefaultSenderId`: Deletes an existing default sender ID on a configuration set.
- `DeleteEventDestination` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteEventDestination`: Deletes an existing event destination.
- `DeleteKeyword` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteKeyword`: Deletes an existing keyword from an origination phone number or pool.
- `DeleteOptOutList` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteOptOutList`: Deletes an existing opt-out list.
- `DeleteOptedOutNumber` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteOptedOutNumber`: Deletes an existing opted out destination phone number from the specified opt-out list.
- `DeletePool` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeletePool`: Deletes an existing pool.
- `DeleteTextMessageSpendLimitOverride` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteTextMessageSpendLimitOverride`: Deletes an account-level monthly spending limit override for sending text messages.
- `DeleteVoiceMessageSpendLimitOverride` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DeleteVoiceMessageSpendLimitOverride`: Deletes an account level monthly spend limit override for sending voice messages.
- `DescribeAccountAttributes` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeAccountAttributes`: Describes attributes of your Amazon Web Services account.
- `DescribeAccountLimits` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeAccountLimits`: Describes the current Amazon Pinpoint SMS Voice V2 resource quotas for your account.
- `DescribeConfigurationSets` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeConfigurationSets`: Describes the specified configuration sets or all in your account.
- `DescribeKeywords` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeKeywords`: Describes the specified keywords or all keywords on your origination phone number or pool.
- `DescribeOptOutLists` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeOptOutLists`: Describes the specified opt-out list or all opt-out lists in your account.
- `DescribeOptedOutNumbers` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeOptedOutNumbers`: Describes the specified opted out destination numbers or all opted out destination numbers in an…
- `DescribePhoneNumbers` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribePhoneNumbers`: Describes the specified origination phone number, or all the phone numbers in your account.
- `DescribePools` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribePools`: Retrieves the specified pools or all pools associated with your Amazon Web Services account.
- `DescribeSenderIds` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeSenderIds`: Describes the specified SenderIds or all SenderIds associated with your Amazon Web Services account.
- `DescribeSpendLimits` — `POST /#X-Amz-Target=PinpointSMSVoiceV2.DescribeSpendLimits`: Describes the current Amazon Pinpoint monthly spend limits for sending voice and text messages.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-pinpoint-sms-voice-v2-2022-03-31-openapi/`.
