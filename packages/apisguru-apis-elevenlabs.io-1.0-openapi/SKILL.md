---
name: apisguru-apis-elevenlabs-io-1-0-openapi
description: Call the ElevenLabs API Documentation API (version 1.0, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-elevenlabs.io-1.0-openapi. Use when a task mentions ElevenLabs API Documentation or operations such as Getgenerateditemsv1historyget, Deletehistoryitemsv1historydeletepost, Downloadhistoryitemsv1historydownloadpost.
---

# ElevenLabs API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ElevenLabs API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-elevenlabs.io-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-elevenlabs.io-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (19)

- `Getgenerateditemsv1historyget` — `GET /v1/history`: Get Generated Items
- `Deletehistoryitemsv1historydeletepost` — `POST /v1/history/delete`: Delete History Items
- `Downloadhistoryitemsv1historydownloadpost` — `POST /v1/history/download`: Download History Items
- `Deletehistoryitemv1historyhistoryitemiddelete` — `DELETE /v1/history/{history_item_id}`: Delete History Item
- `Getaudiofromhistoryitemv1historyhistoryitemidaudioget` — `GET /v1/history/{history_item_id}/audio`: Get Audio From History Item
- `Texttospeechv1texttospeechvoiceidpost` — `POST /v1/text-to-speech/{voice_id}`: Text To Speech
- `Texttospeechv1texttospeechvoiceidstreampost` — `POST /v1/text-to-speech/{voice_id}/stream`: Text To Speech
- `Getuserinfov1userget` — `GET /v1/user`: Get User Info
- `Getusersubscriptioninfov1usersubscriptionget` — `GET /v1/user/subscription`: Get User Subscription Info
- `Getvoicesv1voicesget` — `GET /v1/voices`: Get Voices
- `Addvoicev1voicesaddpost` — `POST /v1/voices/add`: Add Voice
- `Getdefaultvoicesettingsv1voicessettingsdefaultget` — `GET /v1/voices/settings/default`: Get Default Voice Settings.
- `Getvoicev1voicesvoiceidget` — `GET /v1/voices/{voice_id}`: Get Voice
- `Deletevoicev1voicesvoiceiddelete` — `DELETE /v1/voices/{voice_id}`: Delete Voice
- `Editvoicev1voicesvoiceideditpost` — `POST /v1/voices/{voice_id}/edit`: Edit Voice
- `Deletesamplev1voicesvoiceidsamplessampleiddelete` — `DELETE /v1/voices/{voice_id}/samples/{sample_id}`: Delete Sample
- `Getaudiofromsamplev1voicesvoiceidsamplessampleidaudioget` — `GET /v1/voices/{voice_id}/samples/{sample_id}/audio`: Get Audio From Sample
- `Getvoicesettingsv1voicesvoiceidsettingsget` — `GET /v1/voices/{voice_id}/settings`: Get Voice Settings
- `Editvoicesettingsv1voicesvoiceidsettingseditpost` — `POST /v1/voices/{voice_id}/settings/edit`: Edit Voice Settings

## Verify

Run `bun test` inside `packages/apisguru-apis-elevenlabs.io-1.0-openapi/`.
