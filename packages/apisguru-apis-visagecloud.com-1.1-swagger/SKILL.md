---
name: apisguru-apis-visagecloud-com-1-1-swagger
description: Call the VisageCloud API (version 1.1, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visagecloud.com-1.1-swagger. Use when a task mentions VisageCloud or operations such as getAccountByAccessKeyUsingGET, getBillingPerAccountUsingGET, changePasswordUsingPOST.
---

# VisageCloud

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the VisageCloud API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger it:

- "Upload this photo and tell me which faces are in it" → `performAnalysis` (`POST /rest/v1.1/analysis/detection`).
- "Recognize these people against my staff collection" → `performRecognition` (`POST /rest/v1.1/analysis/recognition`).
- "Compare these face hashes" → `compareFaces` (`GET /rest/v1.1/analysis/compare`).
- "Fetch the full result of analysis a1" → `retrieveAnalysis` (`GET /rest/v1.1/analysis/retrieve`).
- "Create a collection called staff" → `addCollection` (`POST /rest/v1.1/collection/`).
- "List my collections" → `getAllCollections` (`GET /rest/v1.1/collection/`).
- "Export this collection as CSV" → `exportCSV` (`GET /rest/v1.1/collection/export/csv`).
- "Add a profile with an external id and a screen name" → `addProfile` (`POST /rest/v1.1/profile/profile`).
- "Attach these face hashes to a profile" → `mapFacesToProfile` (`POST /rest/v1.1/profile/map`).
- "Is this profile good enough for authentication?" → `getProfileEnrollmentStatus` (`GET /rest/v1.1/profile/enrollmentStatus`).
- "Create a stream for this camera URL and start it" → `addStream` (`POST /rest/v1.1/stream/stream`) then `startStream` (`PATCH /rest/v1.1/stream/start`).
- "Show the last frames from a stream" → `getLastNFrames` (`GET /rest/v1.1/stream/frames`).
- "Give me the JPEG of one frame" → `getFrameImage` (`GET /rest/v1.1/stream/frameImage`).
- "Count how many people were in the lobby yesterday" → `counter` (`POST /rest/v1.1/analytics/counting`) or `presenceTotal` (`POST /rest/v1.1/analytics/presence/total`).
- "What is my remaining billing this month?" → `getBillingPerAccount` (`GET /rest/v1.1/account/billing`).

Do not use it for face detection on your own machine: every operation calls the remote VisageCloud service and needs an `accessKey` and `secretKey`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visagecloud.com-1.1-swagger/src/client.ts`. `createClient()` returns a `VisageCloudClient`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visagecloud.com-1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `findTool(name)` returns one by name, for example `findTool("get_collection")`.
3. Base URL: `https://visagecloud.com` (exported as `DEFAULT_BASE_URL`).
4. Credentials: `accessKey` and `secretKey` are query parameters on every operation. The OpenAPI document declares no separate security scheme.
5. Errors: a failed request throws `ApiError` with `status` and `body`. `429`, `502`, `503` and `504` responses are retried twice by default.

## Operations (25 of 52 shown)

- `getAccountByAccessKeyUsingGET` — `GET /rest/v1.1/account/account`: Get account information by accessKey and secretKey
- `getBillingPerAccountUsingGET` — `GET /rest/v1.1/account/billing`: Get billing information by accessKey and secretKey
- `changePasswordUsingPOST` — `POST /rest/v1.1/account/changePassword`: Change password for an account using old password
- `loginWithEmailUsingPOST` — `POST /rest/v1.1/account/login`: Get account information including accessKey and secretKey by email and password
- `compareFacesUsingGET` — `GET /rest/v1.1/analysis/compare`: Compare several faces identified by faceHash, without depending on mapping faces to profiles
- `performAnalysisUsingPOST` — `POST /rest/v1.1/analysis/detection`: Perform detection on a given picture or picture URL
- `retriveLatestUsingGET` — `GET /rest/v1.1/analysis/listLatest`: Retrieve the last count operations per current account
- `performRecognitionUsingPOST` — `POST /rest/v1.1/analysis/recognition`: Perform labeled recognition on a given picture or picture URL
- `retrieveAnalysisUsingGET` — `GET /rest/v1.1/analysis/retrieve`: Retrieve a complete analysis object including both detection and recognition information
- `counterUsingPOST` — `POST /rest/v1.1/analytics/counting`: Count individuals in streams or collections
- `presenceTimeseriesUsingPOST` — `POST /rest/v1.1/analytics/presence/timeseries`: Show audience (based on number of occurrences of each person) breakdown per declared attribute…
- `presenceTotalUsingPOST` — `POST /rest/v1.1/analytics/presence/total`: Show presence (based on number of occurences of each face) breakdown per declared attribute (age…
- `getClassiferFullUsingGET` — `GET /rest/v1.1/classifier/svm`: Get classifier full
- `addSVMClassifierUsingPOST` — `POST /rest/v1.1/classifier/svm`: Create new SVM classifier with given name
- `removeClassiferUsingDELETE` — `DELETE /rest/v1.1/classifier/svm`: Delete existing classifier
- `getClassiferStatusUsingGET` — `GET /rest/v1.1/classifier/svm/status`: Get classifer status
- `getAllCollectionsUsingGET` — `GET /rest/v1.1/collection/`: Retrieve all collections
- `addCollectionUsingPOST` — `POST /rest/v1.1/collection/`: Create new empty collection with given name
- `getAllCollections2UsingGET` — `GET /rest/v1.1/collection/all`: Retrieve all collections
- `getCollection2UsingGET` — `GET /rest/v1.1/collection/collection`: Retrieve existing collection content
- `addCollection2UsingPOST` — `POST /rest/v1.1/collection/collection`: Create new empty collection with given name
- `deleteCollection2UsingDELETE` — `DELETE /rest/v1.1/collection/collection`: Delete existing collection with associated profiles and faces.
- `exportCSVUsingGET` — `GET /rest/v1.1/collection/export/csv`: Retrieve collection content for data analysis.
- `repurposeCollectionUsingPUT` — `PUT /rest/v1.1/collection/purpose`: Change purpose of existing collection
- `getCollectionUsingGET` — `GET /rest/v1.1/collection/{id}`: Retrieve existing collection content

## Verify

Run `bun test` inside `packages/apisguru-apis-visagecloud.com-1.1-swagger/`.
