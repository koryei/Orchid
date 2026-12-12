---
name: apisguru-apis-mercedes-benz-com-image-1-0-swagger
description: Call the Vehicle Image API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mercedes-benz.com-image-1.0-swagger. Use when a task mentions Vehicle Image or operations such as imageComponentsGET, imageComponentsEngineGET, imageComponentsEquipmentsGET.
---

# Vehicle Image

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vehicle Image API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mercedes-benz.com-image-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mercedes-benz.com-image-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mercedes-benz.com/imagetryout/v1/vehicles`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `imageComponentsGET` — `GET /{finorvin}/components`: Returns URLs pointing to images in JPG format in the highest available resolution (depending on…
- `imageComponentsEngineGET` — `GET /{finorvin}/components/engine`: Returns a URL pointing to an image of the vehicles engine.
- `imageComponentsEquipmentsGET` — `GET /{finorvin}/components/equipments`: Returns URLs pointing to images of this vehicle's equipments.
- `imageComponentsPaintGET` — `GET /{finorvin}/components/paint`: Returns URLs pointing to images of this vehicles paint.
- `imageComponentsRimGET` — `GET /{finorvin}/components/rim`: Returns a URL pointing to an image of the vehicles rim.
- `imageComponentsTrimGET` — `GET /{finorvin}/components/trim`: Returns a URL pointing to an image of this vehicles trim.
- `imageComponentsUpholsteryGET` — `GET /{finorvin}/components/upholstery`: Returns URLs pointing to images of the vehicle's upholsteries.
- `imageVehicleGET` — `GET /{finorvin}/vehicle`: Returns URLs pointing to PNG images of a vehicle with a transparent background.

## Verify

Run `bun test` inside `packages/apisguru-apis-mercedes-benz.com-image-1.0-swagger/`.
