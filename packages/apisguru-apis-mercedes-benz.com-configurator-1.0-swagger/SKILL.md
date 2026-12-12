---
name: apisguru-apis-mercedes-benz-com-configurator-1-0-swagger
description: Call the Car Configurator API (version 1.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mercedes-benz.com-configurator-1.0-swagger. Use when a task mentions Car Configurator or operations such as marketsGET, marketGET, bodiesGET.
---

# Car Configurator

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Car Configurator API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mercedes-benz.com-configurator-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mercedes-benz.com-configurator-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mercedes-benz.com/configuratortryout/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (24)

- `marketsGET` — `GET /markets`: Get all available markets.
- `marketGET` — `GET /markets/{marketId}`: Get the market with the given marketId.
- `bodiesGET` — `GET /markets/{marketId}/bodies`: Get all available bodies for the given marketId.
- `bodyGET` — `GET /markets/{marketId}/bodies/{bodyId}`: Get the body for the given marketId and bodyId.
- `classesGET` — `GET /markets/{marketId}/classes`: Get all available classes for the given marketId.
- `classGET` — `GET /markets/{marketId}/classes/{classId}`: Get the class for the given marketId and classId.
- `modelsGET` — `GET /markets/{marketId}/models`: Get all available models for the given marketId.
- `modelGET` — `GET /markets/{marketId}/models/{modelId}`: Get the model for the given marketId and modelId.
- `modelConfigurationsGET` — `GET /markets/{marketId}/models/{modelId}/configurations/initial`: Get the initial configuration for the given marketId and modelId.
- `modelConfigurationGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}`: Get the configuration for the given marketId, modelId and configurationId.
- `modelConfigurationAlternativesGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/alternatives/{componentList}`: Get the alternatives for the given marketId, modelId, configurationId and componentList.
- `imageComponentsGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components`: Returns URLs pointing to images in JPG format in the highest available resolution (depending on…
- `imageComponentsEngineGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/engine`: Returns a URL pointing to an image of the vehicles engine.
- `imageComponentsEquipmentsGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments`: Returns URLs pointing to images of this vehicle's equipments.
- `imageComponentsEquipmentsByCodeGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments/{componentCode}`: Returns URLs pointing to images of this vehicle's equipments.
- `imageComponentsPaintGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/paint`: Returns URLs pointing to images of this vehicles paint.
- `imageComponentsRimGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/rim`: Returns a URL pointing to an image of the vehicles rim.
- `imageComponentsTrimGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/trim`: Returns a URL pointing to an image of this vehicles trim.
- `imageComponentsUpholsteryGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/upholstery`: Returns URLs pointing to images of the vehicle's upholsteries.
- `imageVehicleGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/vehicle`: Returns URLs pointing to PNG images of a vehicle with a white background.
- `modelConfigurationSelectablesGET` — `GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}/selectables`: Get the selectable components for the given marketId, modelId and configurationId.
- `onlineCodePOST` — `POST /markets/{marketId}/onlinecode`: Stores the configuration of the given configurationId and modelId
- `onlineCodeGET` — `GET /markets/{marketId}/onlinecode/{onlineCode}`: Get the configuration of the given onlineCode and marketId.
- `productGroupsGET` — `GET /markets/{marketId}/productgroups`: Get all configured active product groups for the given marketId.

## Verify

Run `bun test` inside `packages/apisguru-apis-mercedes-benz.com-configurator-1.0-swagger/`.
