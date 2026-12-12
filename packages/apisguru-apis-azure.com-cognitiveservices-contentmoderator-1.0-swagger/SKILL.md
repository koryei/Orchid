---
name: apisguru-apis-azure-com-cognitiveservices-contentmoderator-59e62
description: Call the Content Moderator Client API (version 1.0, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger. Use when a task mentions Content Moderator Client or operations such as ListManagementImageListsGetAllImageLists, ListManagementImageListsCreate, ListManagementImageListsGetDetails.
---

# Content Moderator Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Content Moderator Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (25 of 35 shown)

- `ListManagementImageListsGetAllImageLists` — `GET /contentmoderator/lists/v1.0/imagelists`: Gets all the Image Lists.
- `ListManagementImageListsCreate` — `POST /contentmoderator/lists/v1.0/imagelists`: Creates an image list.
- `ListManagementImageListsGetDetails` — `GET /contentmoderator/lists/v1.0/imagelists/{listId}`: Returns the details of the image list with list Id equal to list Id passed.
- `ListManagementImageListsUpdate` — `PUT /contentmoderator/lists/v1.0/imagelists/{listId}`: Updates an image list with list Id equal to list Id passed.
- `ListManagementImageListsDelete` — `DELETE /contentmoderator/lists/v1.0/imagelists/{listId}`: Deletes image list with the list Id equal to list Id passed.
- `ListManagementImageListsRefreshIndex` — `POST /contentmoderator/lists/v1.0/imagelists/{listId}/RefreshIndex`: Refreshes the index of the list with list Id equal to list Id passed.
- `ListManagementImageGetAllImageIds` — `GET /contentmoderator/lists/v1.0/imagelists/{listId}/images`: Gets all image Ids from the list with list Id equal to list Id passed.
- `ListManagementImageAddImage` — `POST /contentmoderator/lists/v1.0/imagelists/{listId}/images`: Add an image to the list with list Id equal to list Id passed.
- `ListManagementImageDeleteAllImages` — `DELETE /contentmoderator/lists/v1.0/imagelists/{listId}/images`: Deletes all images from the list with list Id equal to list Id passed.
- `ListManagementImageDeleteImage` — `DELETE /contentmoderator/lists/v1.0/imagelists/{listId}/images/{ImageId}`: Deletes an image from the list with list Id and image Id passed.
- `ListManagementTermListsGetAllTermLists` — `GET /contentmoderator/lists/v1.0/termlists`: gets all the Term Lists
- `ListManagementTermListsCreate` — `POST /contentmoderator/lists/v1.0/termlists`: Creates a Term List
- `ListManagementTermListsGetDetails` — `GET /contentmoderator/lists/v1.0/termlists/{listId}`: Returns list Id details of the term list with list Id equal to list Id passed.
- `ListManagementTermListsUpdate` — `PUT /contentmoderator/lists/v1.0/termlists/{listId}`: Updates an Term List.
- `ListManagementTermListsDelete` — `DELETE /contentmoderator/lists/v1.0/termlists/{listId}`: Deletes term list with the list Id equal to list Id passed.
- `ListManagementTermListsRefreshIndex` — `POST /contentmoderator/lists/v1.0/termlists/{listId}/RefreshIndex`: Refreshes the index of the list with list Id equal to list ID passed.
- `ListManagementTermGetAllTerms` — `GET /contentmoderator/lists/v1.0/termlists/{listId}/terms`: Gets all terms from the list with list Id equal to the list Id passed.
- `ListManagementTermDeleteAllTerms` — `DELETE /contentmoderator/lists/v1.0/termlists/{listId}/terms`: Deletes all terms from the list with list Id equal to the list Id passed.
- `ListManagementTermAddTerm` — `POST /contentmoderator/lists/v1.0/termlists/{listId}/terms/{term}`: Add a term to the term list with list Id equal to list Id passed.
- `ListManagementTermDeleteTerm` — `DELETE /contentmoderator/lists/v1.0/termlists/{listId}/terms/{term}`: Deletes a term from the list with list Id equal to the list Id passed.
- `ImageModerationEvaluate` — `POST /contentmoderator/moderate/v1.0/ProcessImage/Evaluate`: Returns probabilities of the image containing racy or adult content.
- `ImageModerationFindFaces` — `POST /contentmoderator/moderate/v1.0/ProcessImage/FindFaces`: Returns the list of faces found.
- `ImageModerationMatch` — `POST /contentmoderator/moderate/v1.0/ProcessImage/Match`: Fuzzily match an image against one of your custom Image Lists.
- `ImageModerationOCR` — `POST /contentmoderator/moderate/v1.0/ProcessImage/OCR`: Returns any text found in the image for the language specified.
- `TextModerationDetectLanguage` — `POST /contentmoderator/moderate/v1.0/ProcessText/DetectLanguage`: This operation will detect the language of given input content.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/`.
