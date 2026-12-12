---
name: apisguru-apis-google-home-2-0-openapi
description: Call the Google Home API (version 2.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-google.home-2.0-openapi. Use when a task mentions Google Home or operations such as LegalNotice, Accessibility, GetAlarmsandTimers.
---

# Google Home

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Home API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-google.home-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-google.home-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://example.com/setup`.
4. Authentication: API key (`cast-local-authorization-token`).

## Operations (25 of 30 shown)

- `LegalNotice` — `GET /NOTICE.html.gz`: Legal Notice
- `Accessibility` — `POST /assistant/a11y_mode`: Accessibility
- `GetAlarmsandTimers` — `GET /assistant/alarms`: Get Alarms and Timers
- `DeleteAlarmsandTimers` — `POST /assistant/alarms/delete`: Delete Alarms and Timers
- `AlarmVolume` — `POST /assistant/alarms/volume`: Alarm Volume
- `CheckReadyStatus` — `POST /assistant/check_ready_status`: Check Ready Status
- `DoNotDisturb` — `POST /assistant/notifications`: Do Not Disturb
- `NightModesettings` — `POST /assistant/set_night_mode_params`: Night Mode settings
- `Forgetpaireddevice` — `POST /bluetooth/bond`: Forget paired device
- `PairwithSpeaker` — `POST /bluetooth/connect`: Pair with Speaker
- `ChangeDiscoverability` — `POST /bluetooth/discovery`: Change Discoverability
- `GetPairedDevices` — `GET /bluetooth/get_bonded`: Get Paired Devices
- `Scanfordevices` — `POST /bluetooth/scan`: Scan for devices
- `GetScanResults` — `GET /bluetooth/scan_results`: Get Scan Results
- `Status` — `GET /bluetooth/status`: Status
- `GetSavedNetworks` — `GET /configured_networks`: Get Saved Networks
- `ConnecttoWi-FiNetwork` — `POST /connect_wifi`: Connect to Wi-Fi Network
- `EurekaInfo` — `GET /eureka_info`: Eureka Info
- `ForgetWi-FiNetwork` — `POST /forget_wifi`: Forget Wi-Fi Network
- `AppDeviceID` — `POST /get_app_device_id`: App Device ID
- `ChromecastIcon` — `GET /icon.png`: Chromecast Icon
- `Offer` — `GET /offer`: Offer
- `RebootandFactoryReset` — `POST /reboot`: Reboot and Factory Reset
- `GetWi-FiScanResults` — `GET /scan_results`: Get Wi-Fi Scan Results
- `ScanforNetworks` — `POST /scan_wifi`: Scan for Networks

## Verify

Run `bun test` inside `packages/apisguru-apis-google.home-2.0-openapi/`.
