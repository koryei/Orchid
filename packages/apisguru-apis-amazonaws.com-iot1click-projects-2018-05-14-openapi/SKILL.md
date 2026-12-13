---
name: apisguru-apis-amazonaws-com-iot1click-projects-2018-05-14-2093a
description: Call the AWS IoT 1-Click Projects Service API (version 2018-05-14, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iot1click-projects-2018-05-14-openapi. Use when a task mentions AWS IoT 1-Click Projects Service or operations such as AssociateDeviceWithPlacement, DisassociateDeviceFromPlacement, ListPlacements.
---

# AWS IoT 1-Click Projects Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT 1-Click Projects Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iot1click-projects-2018-05-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iot1click-projects-2018-05-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://projects.iot1click.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `AssociateDeviceWithPlacement` — `PUT /projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}`: Associates a physical device with a placement.
- `DisassociateDeviceFromPlacement` — `DELETE /projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}`: Removes a physical device from a placement.
- `ListPlacements` — `GET /projects/{projectName}/placements`: Lists the placement(s) of a project.
- `CreatePlacement` — `POST /projects/{projectName}/placements`: Creates an empty placement.
- `ListProjects` — `GET /projects`: Lists the AWS IoT 1-Click project(s) associated with your AWS account and region.
- `CreateProject` — `POST /projects`: Creates an empty project with a placement template.
- `DescribePlacement` — `GET /projects/{projectName}/placements/{placementName}`: Describes a placement in a project.
- `UpdatePlacement` — `PUT /projects/{projectName}/placements/{placementName}`: Updates a placement with the given attributes.
- `DeletePlacement` — `DELETE /projects/{projectName}/placements/{placementName}`: Deletes a placement.
- `DescribeProject` — `GET /projects/{projectName}`: Returns an object describing a project.
- `UpdateProject` — `PUT /projects/{projectName}`: Updates a project associated with your AWS account and region.
- `DeleteProject` — `DELETE /projects/{projectName}`: Deletes a project.
- `GetDevicesInPlacement` — `GET /projects/{projectName}/placements/{placementName}/devices`: Returns an object enumerating the devices in a placement.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags (metadata key/value pairs) which you have assigned to the resource.
- `TagResource` — `POST /tags/{resourceArn}`: Creates or modifies tags for a resource.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes one or more tags (metadata key/value pairs) from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iot1click-projects-2018-05-14-openapi/`.
