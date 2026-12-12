---
name: apisguru-apis-opto22-com-pac-r1-0a-swagger
description: Call the PAC Control REST API API (version R1.0a, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-opto22.com-pac-r1.0a-swagger. Use when a task mentions PAC Control REST API or operations such as readDeviceDetails, readStrategyDetails, readAnalogInputs.
---

# PAC Control REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PAC Control REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-opto22.com-pac-r1.0a-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-opto22.com-pac-r1.0a-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 55 shown)

- `readDeviceDetails` — `GET /device`: Returns controller's type; firmware version; both mac addresses; and uptime in seconds
- `readStrategyDetails` — `GET /device/strategy`: Returns the name, date, time, and CRC of the strategy currently in the controller, and the number…
- `readAnalogInputs` — `GET /device/strategy/ios/analogInputs`: Returns the name and engineering units (EU) for all analog input points in the strategy
- `readAnalogInputEu` — `GET /device/strategy/ios/analogInputs/{ioName}/eu`: Reads the value in engineering units (EU) of the specified analog input
- `readAnalogOutputs` — `GET /device/strategy/ios/analogOutputs`: Returns the name and engineering units (EU) for all analog output points in the strategy
- `readAnalogOutputEu` — `GET /device/strategy/ios/analogOutputs/{ioName}/eu`: Reads the value in engineering units (EU) of the specified analog output
- `writeAnalogOutputEu` — `POST /device/strategy/ios/analogOutputs/{ioName}/eu`: Sets the value of the specified analog output point
- `readDigitalInputs` — `GET /device/strategy/ios/digitalInputs`: Returns the name and state (true = on, false = off) of all digital input points in the strategy.
- `readDigitalInputState` — `GET /device/strategy/ios/digitalInputs/{ioName}/state`: Returns the specified digital input point's state (true = on, false = off)
- `readDigitalOutputs` — `GET /device/strategy/ios/digitalOutputs`: Returns the name and state (true = on, false = off) of all digital output points in the strategy
- `readDigitalOutputState` — `GET /device/strategy/ios/digitalOutputs/{ioName}/state`: Returns the specified digital output point's state (true = on, false = off)
- `writeDigitalOutputState` — `POST /device/strategy/ios/digitalOutputs/{ioName}/state`: Sets the value of the specified digital output point
- `readFloatTables` — `GET /device/strategy/tables/floats`: Returns an array of the name and length of all the float tables in the strategy
- `readFloatTable` — `GET /device/strategy/tables/floats/{tableName}`: Read table elements Examples Read all elements in a table named ftable…
- `writeFloatTable` — `POST /device/strategy/tables/floats/{tableName}`: Write table elements Examples Write the values (1.5, 2.4, 3.5) to 3 consecutive elements in a…
- `readFloatTableElement` — `GET /device/strategy/tables/floats/{tableName}/{index}`: Read specified table element
- `writeFloatTableElement` — `POST /device/strategy/tables/floats/{tableName}/{index}`: Write specified table element
- `readInt32Tables` — `GET /device/strategy/tables/int32s`: Returns an array of the name and length of all the integer32 tables in the strategy
- `readInt32Table` — `GET /device/strategy/tables/int32s/{tableName}`: "Read a range of table elements from the specified integer32 table" Examples Read all elements in…
- `writeInt32Table` — `POST /device/strategy/tables/int32s/{tableName}`: "Write a range of table elements" Examples Write the values (1, 2, 3) to 3 consecutive elements in…
- `readInt32TableElement` — `GET /device/strategy/tables/int32s/{tableName}/{index}`: Read specified integer32 table element
- `writeInt32TableElement` — `POST /device/strategy/tables/int32s/{tableName}/{index}`: Write specified integer32 table element
- `readInt64Tables` — `GET /device/strategy/tables/int64s`: Returns an array of the name and length of all the integer64 tables in the strategy
- `readInt64Table` — `GET /device/strategy/tables/int64s/{tableName}`: "Read a range of table elements from the specified integer64 table" Examples Read all elements in…
- `writeInt64Table` — `POST /device/strategy/tables/int64s/{tableName}`: "Write a range of table elements" Examples Write the values (1, 2, 3) to 3 consecutive elements in…

## Verify

Run `bun test` inside `packages/apisguru-apis-opto22.com-pac-r1.0a-swagger/`.
