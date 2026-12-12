---
name: apisguru-apis-slicebox-local-2-0-swagger
description: Call the Slicebox API API (version 2.0, 118 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-slicebox.local-2.0-swagger. Use when a task mentions Slicebox API or operations such as POST /anonymization/anonymize, GET /anonymization/keys, GET /anonymization/keys/export/csv.
---

# Slicebox API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Slicebox API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-slicebox.local-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-slicebox.local-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://slicebox.local/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 118 shown)

- `POST /anonymization/anonymize`: anonymize the images corresponding to the supplied list of image IDs (each paired with a list of…
- `GET /anonymization/keys`: get a list of anonymization keys, each specifying how vital DICOM attributes have been anonymized…
- `GET /anonymization/keys/export/csv`: export all anonymization keys as a csv file
- `POST /anonymization/keys/query`: submit a query for anonymization keys
- `GET /anonymization/keys/{id}`: get the anonymization key with the supplied ID
- `DELETE /anonymization/keys/{id}`: delete an anonymization key that is no longer of interest
- `GET /anonymization/keys/{id}/keyvalues`: get pointers to the images corresponding to the anonymization key with the supplied ID
- `GET /anonymization/options`: list all supported anonymization options defining an anonymization profile
- `GET /boxes`: get a list of box connections
- `POST /boxes/connect`: connect to another box using a received URL.
- `POST /boxes/createconnection`: create a new box connection where the supplied entity holds the remote box name.
- `GET /boxes/incoming`: get incoming transactions (finished, currently receiving, waiting or failed)
- `DELETE /boxes/incoming/{id}`: delete an incoming transaction.
- `GET /boxes/incoming/{id}/images`: get the received images corresponding to the incoming transaction with the supplied ID
- `GET /boxes/outgoing`: get outgoing transactions (finished, currently sending, waiting or failed)
- `DELETE /boxes/outgoing/{id}`: delete an outgoing transaction.
- `GET /boxes/outgoing/{id}/images`: get the sent images corresponding to the outgoing transaction with the supplied ID
- `DELETE /boxes/{id}`: Delete the remote box with the supplied ID
- `POST /boxes/{id}/send`: send images corresponding to the supplied image ids to the remote box with the supplied ID
- `GET /destinations`: Returns a list of currently available destinations.
- `GET /directorywatches`: get a list of watch directories.
- `POST /directorywatches`: add a new directory to watch for incoming DICOM files
- `DELETE /directorywatches/{id}`: stop watching and remove the directory corresponding to the supplied ID
- `GET /filtering/associations`: Get a list of source to filter associations.
- `POST /filtering/associations`: Inserts or updates a source filter associations.

## Verify

Run `bun test` inside `packages/apisguru-apis-slicebox.local-2.0-swagger/`.
