---
name: apisguru-apis-aiception-com-1-0-0-swagger
description: Call the AIception Interactive API (version 1.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-aiception.com-1.0.0-swagger. Use when a task mentions AIception Interactive or operations such as POST /adultcontent, GET /adultcontent/{taskId}, POST /artisticimage.
---

# AIception Interactive

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AIception Interactive API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-aiception.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-aiception.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://aiception.com/api/v2.1`.
4. Authentication: HTTP Basic (`UserSecurity`).

## Operations (10)

- `POST /adult_content`: Image contains nudity or sexually explicit content? imageurl - id
- `GET /adult_content/{taskId}`: Gets the adultcontent task id - adult content task
- `POST /artistic_image`: Create an artistic image imageurl, styleurl - id
- `GET /artistic_image/{taskId}`: Gets a artistic image by task id id - artistic image task
- `POST /detect_object`: What is that object? imageurl - id
- `GET /detect_object/{taskId}`: Gets the detectobject task id - detect object task
- `POST /face`: Find all faces in the image imageurl - id
- `GET /face/{taskId}`: Gets the face task id - face task
- `POST /face_age`: How old is the person in the image? imageurl - id
- `GET /face_age/{taskId}`: Gets the faceage task id - face age task

## Verify

Run `bun test` inside `packages/apisguru-apis-aiception.com-1.0.0-swagger/`.
