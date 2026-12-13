---
name: apisguru-apis-googleapis-com-androidpublisher-v3-openapi
description: Call the Google Play Android Developer API API (version v3, 111 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-androidpublisher-v3-openapi. Use when a task mentions Google Play Android Developer API or operations such as androidpublisher.internalappsharingartifacts.uploadapk, androidpublisher.internalappsharingartifacts.uploadbundle, androidpublisher.apprecovery.create.
---

# Google Play Android Developer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Android Developer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-androidpublisher-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-androidpublisher-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://androidpublisher.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 111 shown)

- `androidpublisher.internalappsharingartifacts.uploadapk` — `POST /androidpublisher/v3/applications/internalappsharing/{packageName}/artifacts/apk`: Uploads an APK to internal app sharing.
- `androidpublisher.internalappsharingartifacts.uploadbundle` — `POST /androidpublisher/v3/applications/internalappsharing/{packageName}/artifacts/bundle`: Uploads an app bundle to internal app sharing.
- `androidpublisher.apprecovery.create` — `POST /androidpublisher/v3/applications/{packageName}/appRecoveries`: Create an app recovery action with recovery status as DRAFT.
- `androidpublisher.apprecovery.addTargeting` — `POST /androidpublisher/v3/applications/{packageName}/appRecoveries/{appRecoveryId}:addTargeting`: Incrementally update targeting for a recovery action.
- `androidpublisher.apprecovery.cancel` — `POST /androidpublisher/v3/applications/{packageName}/appRecoveries/{appRecoveryId}:cancel`: Cancel an already executing app recovery action.
- `androidpublisher.apprecovery.deploy` — `POST /androidpublisher/v3/applications/{packageName}/appRecoveries/{appRecoveryId}:deploy`: Deploy an already created app recovery action with recovery status DRAFT.
- `androidpublisher.applications.dataSafety` — `POST /androidpublisher/v3/applications/{packageName}/dataSafety`: Writes the Safety Labels declaration of an app.
- `androidpublisher.applications.deviceTierConfigs.list` — `GET /androidpublisher/v3/applications/{packageName}/deviceTierConfigs`: Returns created device tier configs, ordered by descending creation time.
- `androidpublisher.applications.deviceTierConfigs.create` — `POST /androidpublisher/v3/applications/{packageName}/deviceTierConfigs`: Creates a new device tier config for an app.
- `androidpublisher.applications.deviceTierConfigs.get` — `GET /androidpublisher/v3/applications/{packageName}/deviceTierConfigs/{deviceTierConfigId}`: Returns a particular device tier config.
- `androidpublisher.edits.insert` — `POST /androidpublisher/v3/applications/{packageName}/edits`: Creates a new edit for an app.
- `androidpublisher.edits.get` — `GET /androidpublisher/v3/applications/{packageName}/edits/{editId}`: Gets an app edit.
- `androidpublisher.edits.delete` — `DELETE /androidpublisher/v3/applications/{packageName}/edits/{editId}`: Deletes an app edit.
- `androidpublisher.edits.apks.list` — `GET /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks`: Lists all current APKs of the app and edit.
- `androidpublisher.edits.apks.upload` — `POST /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks`: Uploads an APK and adds to the current edit.
- `androidpublisher.edits.apks.addexternallyhosted` — `POST /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/externallyHosted`: Creates a new APK without uploading the APK itself to Google Play, instead hosting the APK at a…
- `androidpublisher.edits.deobfuscationfiles.upload` — `POST /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}`: Uploads a new deobfuscation file and attaches to the specified APK.
- `androidpublisher.edits.expansionfiles.get` — `GET /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Fetches the expansion file configuration for the specified APK.
- `androidpublisher.edits.expansionfiles.update` — `PUT /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Updates the APK's expansion file configuration to reference another APK's expansion file.
- `androidpublisher.edits.expansionfiles.upload` — `POST /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Uploads a new expansion file and attaches to the specified APK.
- `androidpublisher.edits.expansionfiles.patch` — `PATCH /androidpublisher/v3/applications/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}`: Patches the APK's expansion file configuration to reference another APK's expansion file.
- `androidpublisher.edits.bundles.list` — `GET /androidpublisher/v3/applications/{packageName}/edits/{editId}/bundles`: Lists all current Android App Bundles of the app and edit.
- `androidpublisher.edits.bundles.upload` — `POST /androidpublisher/v3/applications/{packageName}/edits/{editId}/bundles`: Uploads a new Android App Bundle to this edit.
- `androidpublisher.edits.countryavailability.get` — `GET /androidpublisher/v3/applications/{packageName}/edits/{editId}/countryAvailability/{track}`: Gets country availability.
- `androidpublisher.edits.details.get` — `GET /androidpublisher/v3/applications/{packageName}/edits/{editId}/details`: Gets details of an app.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-androidpublisher-v3-openapi/`.
