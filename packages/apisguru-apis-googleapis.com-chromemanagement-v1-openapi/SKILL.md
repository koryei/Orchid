---
name: apisguru-apis-googleapis-com-chromemanagement-v1-openapi
description: Call the Chrome Management API API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-chromemanagement-v1-openapi. Use when a task mentions Chrome Management API or operations such as chromemanagement.customers.apps.countChromeAppRequests, chromemanagement.customers.reports.countChromeBrowsersNeedingAttention, chromemanagement.customers.reports.countChromeDevicesReachingAutoExpirationDate.
---

# Chrome Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chrome Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-chromemanagement-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-chromemanagement-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://chromemanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `chromemanagement.customers.apps.countChromeAppRequests` — `GET /v1/{customer}/apps:countChromeAppRequests`: Generate summary of app installation requests.
- `chromemanagement.customers.reports.countChromeBrowsersNeedingAttention` — `GET /v1/{customer}/reports:countChromeBrowsersNeedingAttention`: Count of Chrome Browsers that have been recently enrolled, have new policy to be synced, or have…
- `chromemanagement.customers.reports.countChromeDevicesReachingAutoExpirationDate` — `GET /v1/{customer}/reports:countChromeDevicesReachingAutoExpirationDate`: Generate report of the number of devices expiring in each month of the selected time frame.
- `chromemanagement.customers.reports.countChromeDevicesThatNeedAttention` — `GET /v1/{customer}/reports:countChromeDevicesThatNeedAttention`: Counts of ChromeOS devices that have not synced policies or have lacked user activity in the past…
- `chromemanagement.customers.reports.countChromeHardwareFleetDevices` — `GET /v1/{customer}/reports:countChromeHardwareFleetDevices`: Counts of devices with a specific hardware specification from the requested hardware type (for…
- `chromemanagement.customers.reports.countChromeVersions` — `GET /v1/{customer}/reports:countChromeVersions`: Generate report of installed Chrome versions.
- `chromemanagement.customers.reports.countInstalledApps` — `GET /v1/{customer}/reports:countInstalledApps`: Generate report of app installations.
- `chromemanagement.customers.reports.countPrintJobsByPrinter` — `GET /v1/{customer}/reports:countPrintJobsByPrinter`: Get a summary of printing done by each printer.
- `chromemanagement.customers.reports.countPrintJobsByUser` — `GET /v1/{customer}/reports:countPrintJobsByUser`: Get a summary of printing done by each user.
- `chromemanagement.customers.reports.enumeratePrintJobs` — `GET /v1/{customer}/reports:enumeratePrintJobs`: Get a list of print jobs.
- `chromemanagement.customers.reports.findInstalledAppDevices` — `GET /v1/{customer}/reports:findInstalledAppDevices`: Generate report of managed Chrome browser devices that have a specified app installed.
- `chromemanagement.customers.telemetry.users.get` — `GET /v1/{name}`: Get telemetry user.
- `chromemanagement.customers.telemetry.notificationConfigs.delete` — `DELETE /v1/{name}`: Delete a telemetry notification config.
- `chromemanagement.customers.telemetry.devices.list` — `GET /v1/{parent}/telemetry/devices`: List all telemetry devices.
- `chromemanagement.customers.telemetry.events.list` — `GET /v1/{parent}/telemetry/events`: List telemetry events.
- `chromemanagement.customers.telemetry.notificationConfigs.list` — `GET /v1/{parent}/telemetry/notificationConfigs`: List all telemetry notification configs.
- `chromemanagement.customers.telemetry.notificationConfigs.create` — `POST /v1/{parent}/telemetry/notificationConfigs`: Create a telemetry notification config.
- `chromemanagement.customers.telemetry.users.list` — `GET /v1/{parent}/telemetry/users`: List all telemetry users.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-chromemanagement-v1-openapi/`.
