---
name: apisguru-apis-waterlinked-com-1-0-0-swagger
description: Call the Water Linked Underwater GPS API (version 1.0.0, 38 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-waterlinked.com-1.0.0-swagger. Use when a task mentions the Water Linked Underwater GPS, the demo.waterlinked.com API, or operations such as get_position, get_acoustic_filtered, list_poi, get_config.
---

# The Water Linked Underwater GPS API

<!-- orchid-docs: polished -->

## When to use this

Use this package when you need to talk to a Water Linked Underwater GPS (an acoustic positioning system for underwater vehicles) and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger it:

- "Where is the locator right now?" → `getPosition` (`get_position`) for the global latitude, longitude and heading, or `getAcousticFiltered` / `getAcousticRaw` (`get_acoustic_filtered`, `get_acoustic_raw`) for the position relative to the master electronics.
- "What is the battery level, IMU or GPS state?" → `getStatus` (`get_status`), or `getImu` (`get_imu`) for roll, pitch, yaw and calibration progress.
- "How warm is the board or the water?" → `getTemperature` (`get_temperature`).
- "List, add, edit or delete dive sites." → `listPoi`, `createPoi`, `showPoi`, `updatePoi`, `deletePoi` (`list_poi`, `create_poi`, `show_poi`, `update_poi`, `delete_poi`).
- "Read or change the system settings." → `getConfig` / `modifyConfig` (`get_config`, `modify_config`), plus the antenna, IP and WiFi variants.
- "Inspect or move a receiver." → `listReceivers`, `showReceiver`, `modifyReceiver` (`list_receivers`, `show_receiver`, `modify_receiver`).
- "Feed in depth, orientation or master position from another sensor." → `setDepth`, `setOrientation`, `setMaster` (`set_depth`, `set_orientation`, `set_master`).
- "Are there warnings or status problems?" → `getStatusReport` (`get_status_report`) and `getWarnings` (`get_warnings`).
- "Re-zero the compass." → `resetGyros` (`reset_gyros`) or `setNorth` (`set_north`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-waterlinked.com-1.0.0-swagger/src/client.ts`. `new OrchidClient({ baseUrl })` or `createClient({ baseUrl })` gives you a client; `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-waterlinked.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpTools(client)` and `createMcpServer(client)` bind them to a client.
3. Base URL: `http://demo.waterlinked.com`. Pass the IP address of your own unit if it listens elsewhere.
4. Authentication: none declared in the OpenAPI document.
5. Retries and errors: the client retries `429`, `502`, `503` and `504` twice by default and throws `ApiError` (with `status` and `body`) on any other failure.

## Operations (38)

- `getApiVersion` (`get_api_version`) — `GET /api/`: list the API versions the unit supports.
- `getAbout` (`get_about`) — `GET /api/v1/about`: firmware version, product name and hardware ids.
- `factoryReset` (`factory_reset`) — `POST /api/v1/about/factoryreset`: reset all settings on the master electronics.
- `flashLed` (`flash_led`) — `GET /api/v1/about/led`: flash LED1 on the master electronics.
- `getStatus` (`get_status`) — `GET /api/v1/about/status`: IMU, GPS and battery status.
- `getTemperature` (`get_temperature`) — `GET /api/v1/about/temperature`: board and water temperature.
- `getAntennaConfig` (`get_antenna_config`) — `GET /api/v1/config/antenna`: antenna geometry.
- `modifyAntennaConfig` (`modify_antenna_config`) — `PUT /api/v1/config/antenna`: change the antenna geometry.
- `getConfig` (`get_config`) — `GET /api/v1/config/generic`: the generic system configuration.
- `modifyConfig` (`modify_config`) — `PUT /api/v1/config/generic`: change the generic configuration.
- `getIpConfig` (`get_ip_config`) — `GET /api/v1/config/ip`: IP network settings.
- `modifyIpConfig` (`modify_ip_config`) — `PUT /api/v1/config/ip`: change the IP network settings.
- `listReceivers` (`list_receivers`) — `GET /api/v1/config/receivers/`: reload and return all receiver settings.
- `showReceiver` (`show_receiver`) — `GET /api/v1/config/receivers/{ID}`: one receiver by id.
- `modifyReceiver` (`modify_receiver`) — `PUT /api/v1/config/receivers/{ID}`: change a receiver; it applies on the next generic change.
- `getWifiConfig` (`get_wifi_config`) — `GET /api/v1/config/wifi`: WiFi settings.
- `modifyWifiConfig` (`modify_wifi_config`) — `PUT /api/v1/config/wifi`: change the WiFi settings.
- `setDepth` (`set_depth`) — `PUT /api/v1/external/depth`: depth and water temperature from an external source.
- `getVehicleImu` (`get_vehicle_imu`) — `GET /api/v1/external/imu`: the vehicle IMU last set (deprecated).
- `setVehicleImu` (`set_vehicle_imu`) — `PUT /api/v1/external/imu`: set vehicle rotation and acceleration (deprecated).
- `setMaster` (`set_master`) — `PUT /api/v1/external/master`: global master position from an external GPS.
- `getOrientation` (`get_orientation`) — `GET /api/v1/external/orientation`: heading set for the vehicle, ROV or locator.
- `setOrientation` (`set_orientation`) — `PUT /api/v1/external/orientation`: set that heading, for display only.
- `getImu` (`get_imu`) — `GET /api/v1/imu/calibrate`: IMU state and orientation.
- `calibrateImu` (`calibrate_imu`) — `POST /api/v1/imu/calibrate`: start or abort calibration (deprecated).
- `resetGyros` (`reset_gyros`) — `POST /api/v1/imu/resetgyros`: reset the gyros.
- `setNorth` (`set_north`) — `POST /api/v1/imu/setnorth`: set the north point from the current heading.
- `listPoi` (`list_poi`) — `GET /api/v1/poi/`: all points of interest (POIs: saved spots with a name and a position).
- `createPoi` (`create_poi`) — `POST /api/v1/poi/`: create a POI.
- `deletePoi` (`delete_poi`) — `DELETE /api/v1/poi/{ID}`: delete a POI by id.
- `showPoi` (`show_poi`) — `GET /api/v1/poi/{ID}`: one POI by id.
- `updatePoi` (`update_poi`) — `PATCH /api/v1/poi/{ID}`: update a POI by id.
- `getAcousticFiltered` (`get_acoustic_filtered`) — `GET /api/v1/position/acoustic/filtered`: Kalman filtered position relative to the master acoustics.
- `getAcousticRaw` (`get_acoustic_raw`) — `GET /api/v1/position/acoustic/raw`: unfiltered position relative to the master acoustics.
- `getPosition` (`get_position`) — `GET /api/v1/position/global`: global locator position.
- `getMasterPosition` (`get_master_position`) — `GET /api/v1/position/master`: global master electronics position.
- `getStatusReport` (`get_status_report`) — `GET /api/v1/status_report/`: status reports from every status group.
- `getWarnings` (`get_warnings`) — `GET /api/v1/warnings/`: current warning messages (deprecated).

## Things to know

- Path ids are integers: `showPoi(3)`, not `showPoi("3")`. The client rejects negative or non-integer ids before sending anything.
- Several operations are marked deprecated in the OpenAPI document (vehicle IMU, IMU calibration, warnings). Prefer the `position`, `status_report` and `poi` operations for new work.
- The API description says the configuration API is not stable and may change.

## Verify

Run `bun test` inside `packages/apisguru-apis-waterlinked.com-1.0.0-swagger/`.
