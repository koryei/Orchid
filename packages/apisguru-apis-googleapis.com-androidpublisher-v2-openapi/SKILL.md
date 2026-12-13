---
name: apisguru-apis-googleapis-com-androidpublisher-v2-openapi
description: Call the Google Play Developer API (version v2, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-androidpublisher-v2-openapi. Use when a task mentions Google Play Developer or operations such as androidpublisher.edits.insert, androidpublisher.edits.get, androidpublisher.edits.delete.
---

# Google Play Developer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Developer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-androidpublisher-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-androidpublisher-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/androidpublisher/v2/applications`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 58 shown)

- `androidpublisher.edits.insert` — `POST /{packageName}/edits`: Creates a new edit for an app, populated with the app's current state.
- `androidpublisher.edits.get` — `GET /{packageName}/edits/{editId}`: Returns information about the edit specified.
- `androidpublisher.edits.delete` — `DELETE /{packageName}/edits/{editId}`: Deletes an edit for an app.
- `androidpublisher.edits.apks.list` — `GET /{packageName}/edits/{editId}/apks`
- `androidpublisher.edits.apks.upload` — `POST /{packageName}/edits/{editId}/apks`
- `androidpublisher.edits.apks.addexternallyhosted` — `POST /{packageName}/edits/{editId}/apks/externallyHosted`: Creates a new APK without uploading the APK itself to Google Play, instead hosting the APK at a…
- `androidpublisher.edits.deobfuscationfiles.upload` — `POST /{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}`: Uploads the deobfuscation file of the specified APK.
- `androidpublisher.edits.expansionfiles.get` — `GET /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Fetches the Expansion File configuration for the APK specified.
- `androidpublisher.edits.expansionfiles.update` — `PUT /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Updates the APK's Expansion File configuration to reference another APK's Expansion Files.
- `androidpublisher.edits.expansionfiles.upload` — `POST /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Uploads and attaches a new Expansion File to the APK specified.
- `androidpublisher.edits.expansionfiles.patch` — `PATCH /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Updates the APK's Expansion File configuration to reference another APK's Expansion Files.
- `androidpublisher.edits.apklistings.list` — `GET /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings`: Lists all the APK-specific localized listings for a specified APK.
- `androidpublisher.edits.apklistings.deleteall` — `DELETE /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings`: Deletes all the APK-specific localized listings for a specified APK.
- `androidpublisher.edits.apklistings.get` — `GET /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}`: Fetches the APK-specific localized listing for a specified APK and language code.
- `androidpublisher.edits.apklistings.update` — `PUT /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}`: Updates or creates the APK-specific localized listing for a specified APK and language code.
- `androidpublisher.edits.apklistings.delete` — `DELETE /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}`: Deletes the APK-specific localized listing for a specified APK and language code.
- `androidpublisher.edits.apklistings.patch` — `PATCH /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}`: Updates or creates the APK-specific localized listing for a specified APK and language code.
- `androidpublisher.edits.bundles.list` — `GET /{packageName}/edits/{editId}/bundles`
- `androidpublisher.edits.bundles.upload` — `POST /{packageName}/edits/{editId}/bundles`: Uploads a new Android App Bundle to this edit.
- `androidpublisher.edits.details.get` — `GET /{packageName}/edits/{editId}/details`: Fetches app details for this edit.
- `androidpublisher.edits.details.update` — `PUT /{packageName}/edits/{editId}/details`: Updates app details for this edit.
- `androidpublisher.edits.details.patch` — `PATCH /{packageName}/edits/{editId}/details`: Updates app details for this edit.
- `androidpublisher.edits.listings.list` — `GET /{packageName}/edits/{editId}/listings`: Returns all of the localized store listings attached to this edit.
- `androidpublisher.edits.listings.deleteall` — `DELETE /{packageName}/edits/{editId}/listings`: Deletes all localized listings from an edit.
- `androidpublisher.edits.listings.get` — `GET /{packageName}/edits/{editId}/listings/{language}`: Fetches information about a localized store listing.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-androidpublisher-v2-openapi/`.
