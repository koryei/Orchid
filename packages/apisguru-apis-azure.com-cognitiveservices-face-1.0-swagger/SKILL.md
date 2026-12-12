---
name: apisguru-apis-azure-com-cognitiveservices-face-1-0-swagger
description: Call the Face Client API (version 1.0, 63 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger. Use when a task mentions Face Client or operations such as FaceDetectWithUrl, FaceListList, FaceListGet.
---

# Face Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Face Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (25 of 63 shown)

- `FaceDetectWithUrl` — `POST /detect`: Detect human faces in an image, return face rectangles, and optionally with faceIds, landmarks…
- `FaceListList` — `GET /facelists`: List face lists’ faceListId, name, userData and recognitionModel.
- `FaceListGet` — `GET /facelists/{faceListId}`: Retrieve a face list’s faceListId, name, userData, recognitionModel and faces in the face list.
- `FaceListCreate` — `PUT /facelists/{faceListId}`: Create an empty face list with user-specified faceListId, name, an optional userData and…
- `FaceListDelete` — `DELETE /facelists/{faceListId}`: Delete a specified face list.
- `FaceListUpdate` — `PATCH /facelists/{faceListId}`: Update information of a face list.
- `FaceListAddFaceFromUrl` — `POST /facelists/{faceListId}/persistedfaces`: Add a face to a specified face list, up to 1,000 faces.
- `FaceListDeleteFace` — `DELETE /facelists/{faceListId}/persistedfaces/{persistedFaceId}`: Delete a face from a face list by specified faceListId and persistedFaceId.
- `FaceFindSimilar` — `POST /findsimilars`: Given query face's faceId, to search the similar-looking faces from a faceId array, a face list or…
- `FaceGroup` — `POST /group`: Divide candidate faces into groups based on face similarity.
- `FaceIdentify` — `POST /identify`: 1-to-many identification to find the closest matches of the specific query person face from a…
- `LargeFaceListList` — `GET /largefacelists`: List large face lists’ information of largeFaceListId, name, userData and recognitionModel.
- `LargeFaceListGet` — `GET /largefacelists/{largeFaceListId}`: Retrieve a large face list’s largeFaceListId, name, userData and recognitionModel.
- `LargeFaceListCreate` — `PUT /largefacelists/{largeFaceListId}`: Create an empty large face list with user-specified largeFaceListId, name, an optional userData…
- `LargeFaceListDelete` — `DELETE /largefacelists/{largeFaceListId}`: Delete a specified large face list.
- `LargeFaceListUpdate` — `PATCH /largefacelists/{largeFaceListId}`: Update information of a large face list.
- `LargeFaceListListFaces` — `GET /largefacelists/{largeFaceListId}/persistedfaces`: List all faces in a large face list, and retrieve face information (including userData and…
- `LargeFaceListAddFaceFromUrl` — `POST /largefacelists/{largeFaceListId}/persistedfaces`: Add a face to a specified large face list, up to 1,000,000 faces.
- `LargeFaceListGetFace` — `GET /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}`: Retrieve information about a persisted face (specified by persistedFaceId and its belonging…
- `LargeFaceListDeleteFace` — `DELETE /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}`: Delete a face from a large face list by specified largeFaceListId and persistedFaceId.
- `LargeFaceListUpdateFace` — `PATCH /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}`: Update a persisted face's userData field.
- `LargeFaceListTrain` — `POST /largefacelists/{largeFaceListId}/train`: Queue a large face list training task, the training task may not be started immediately.
- `LargeFaceListGetTrainingStatus` — `GET /largefacelists/{largeFaceListId}/training`: Retrieve the training status of a large face list (completed or ongoing).
- `LargePersonGroupList` — `GET /largepersongroups`: List all existing large person groups’ largePersonGroupId, name, userData and recognitionModel.
- `LargePersonGroupGet` — `GET /largepersongroups/{largePersonGroupId}`: Retrieve the information of a large person group, including its name, userData and recognitionModel.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/`.
