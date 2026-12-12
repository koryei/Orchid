---
name: apisguru-apis-neutrinoapi-net-3-6-4-openapi
description: Call the Neutrino API API (version 3.6.4, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-neutrinoapi.net-3.6.4-openapi. Use when a task mentions Neutrino API or operations such as BadWordFilter, BINListDownload, BINLookup.
---

# Neutrino API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Neutrino API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-neutrinoapi.net-3.6.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-neutrinoapi.net-3.6.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://neutrinoapi.net`.
4. Authentication: API key (`api-key`), API key (`user-id`).

## Operations (25 of 28 shown)

- `BadWordFilter` — `POST /bad-word-filter`: Bad Word Filter
- `BINListDownload` — `GET /bin-list-download`: BIN List Download
- `BINLookup` — `GET /bin-lookup`: BIN Lookup
- `BrowserBot` — `POST /browser-bot`: Browser Bot
- `Convert` — `GET /convert`: Convert
- `DomainLookup` — `GET /domain-lookup`: Domain Lookup
- `EmailValidate` — `GET /email-validate`: Email Validate
- `EmailVerify` — `GET /email-verify`: Email Verify
- `GeocodeAddress` — `GET /geocode-address`: Geocode Address
- `GeocodeReverse` — `GET /geocode-reverse`: Geocode Reverse
- `HLRLookup` — `GET /hlr-lookup`: HLR Lookup
- `HostReputation` — `GET /host-reputation`: Host Reputation
- `HTMLClean` — `POST /html-clean`: HTML Clean
- `HTMLRender` — `POST /html-render`: HTML Render
- `ImageResize` — `POST /image-resize`: Image Resize
- `ImageWatermark` — `POST /image-watermark`: Image Watermark
- `IPBlocklist` — `GET /ip-blocklist`: IP Blocklist
- `IPBlocklistDownload` — `GET /ip-blocklist-download`: IP Blocklist Download
- `IPInfo` — `GET /ip-info`: IP Info
- `IPProbe` — `GET /ip-probe`: IP Probe
- `PhonePlayback` — `POST /phone-playback`: Phone Playback
- `PhoneValidate` — `GET /phone-validate`: Phone Validate
- `PhoneVerify` — `POST /phone-verify`: Phone Verify
- `QRCode` — `POST /qr-code`: QR Code
- `SMSVerify` — `POST /sms-verify`: SMS Verify

## Verify

Run `bun test` inside `packages/apisguru-apis-neutrinoapi.net-3.6.4-openapi/`.
