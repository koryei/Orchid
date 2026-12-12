---
name: apisguru-apis-netatmo-net-1-1-5-openapi
description: Call the Netatmo API (version 1.1.5, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-netatmo.net-1.1.5-openapi. Use when a task mentions Netatmo or operations such as addwebhook, createnewschedule, devicelist.
---

# Netatmo

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Netatmo API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-netatmo.net-1.1.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-netatmo.net-1.1.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.netatmo.net/api`.
4. Authentication: OAuth 2.0 (`codeoauth`), OAuth 2.0 (`passwordoauth`).

## Operations (22)

- `addwebhook` — `GET /addwebhook`: Links a callback url to a user.
- `createnewschedule` — `POST /createnewschedule`: The method createnewschedule creates a new schedule stored in the backup list.
- `devicelist` — `GET /devicelist`: The method devicelist returns the list of devices owned by the user, and their modules.
- `dropwebhook` — `GET /dropwebhook`: Dissociates a webhook from a user.
- `getcamerapicture` — `GET /getcamerapicture`: Returns the snapshot associated to an event.
- `geteventsuntil` — `GET /geteventsuntil`: Returns the snapshot associated to an event.
- `gethomecoachsdata` — `GET /gethomecoachsdata`: The method gethomecoachsdata Returns data from a user Healthy Home Coach Station (measures and…
- `gethomedata` — `GET /gethomedata`: Returns information about users homes and cameras.
- `getlasteventof` — `GET /getlasteventof`: Returns most recent events.
- `getmeasure` — `GET /getmeasure`: The method getmeasure returns the measurements of a device or a module.
- `getnextevents` — `GET /getnextevents`: Returns previous events.
- `getpublicdata` — `GET /getpublicdata`: Retrieves publicly shared weather data from Outdoor Modules within a predefined area.
- `getstationsdata` — `GET /getstationsdata`: The method getstationsdata Returns data from a user's Weather Stations (measures and device…
- `getthermostatsdata` — `GET /getthermostatsdata`: The method getthermostatsdata returns information about user's thermostats such as their last…
- `getthermstate` — `GET /getthermstate`: The method getthermstate returns the last Thermostat measurements, its current weekly schedule…
- `getuser` — `GET /getuser`: The method getuser returns information about a user such as prefered language, prefered units, and…
- `partnerdevices` — `GET /partnerdevices`: The method partnerdevices returns the list of deviceid to which your partner application has…
- `setpersonsaway` — `POST /setpersonsaway`: Sets a person as 'Away' or the Home as 'Empty'.
- `setpersonshome` — `POST /setpersonshome`: Sets a person as 'At home'.
- `setthermpoint` — `POST /setthermpoint`: The method setthermpoint changes the Thermostat manual temperature setpoint.
- `switchschedule` — `POST /switchschedule`: The method switchschedule switches the Thermostat's schedule to another existing schedule.
- `syncschedule` — `POST /syncschedule`: The method syncschedule changes the Thermostat weekly schedule.

## Verify

Run `bun test` inside `packages/apisguru-apis-netatmo.net-1.1.5-openapi/`.
