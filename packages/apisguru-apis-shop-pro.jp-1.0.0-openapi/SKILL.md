---
name: apisguru-apis-shop-pro-jp-1-0-0-openapi
description: Call the カラーミーショップアプリストア API API (version 1.0.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shop-pro.jp-1.0.0-openapi. Use when a task mentions カラーミーショップアプリストア API or operations such as postApplicationCharge, deleteInstallation, createUsageCharge.
---

# カラーミーショップアプリストア API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the カラーミーショップアプリストア API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shop-pro.jp-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shop-pro.jp-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.shop-pro.jp`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (18)

- `postApplicationCharge` — `POST /appstore/v1/application_charges.json`: アプリ内課金データの作成
- `deleteInstallation` — `DELETE /appstore/v1/installation.json`: アプリストアアプリのアンインストール
- `createUsageCharge` — `POST /appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json`: 従量課金データの作成
- `getShopScriptTags` — `GET /appstore/v1/script_tags.json`: スクリプトタグの取得
- `createShopScriptTag` — `POST /appstore/v1/script_tags.json`: スクリプトタグの作成
- `getShopScriptTag` — `GET /appstore/v1/script_tags/{scriptTagId}.json`: スクリプトタグの取得
- `updateShopScriptTag` — `PUT /appstore/v1/script_tags/{scriptTagId}.json`: スクリプトタグの更新
- `deleteScriptTag` — `DELETE /appstore/v1/script_tags/{scriptTagId}.json`: スクリプトタグの削除
- `getInlineScriptTags` — `GET /v1/inline_script_tags.json`: インラインスクリプトタグの取得
- `createInlineScriptTag` — `POST /v1/inline_script_tags.json`: インラインスクリプトタグの登録
- `getInlineScriptTag` — `GET /v1/inline_script_tags/{inlineScriptTagId}.json`: インラインスクリプトタグの取得
- `updateInlineScriptTag` — `PUT /v1/inline_script_tags/{inlineScriptTagId}.json`: インラインスクリプトタグの更新
- `deleteInlineScriptTag` — `DELETE /v1/inline_script_tags/{inlineScriptTagId}.json`: インラインスクリプトタグの削除
- `getScriptTags` — `GET /v1/script_tags.json`: スクリプトタグの取得
- `createScriptTag` — `POST /v1/script_tags.json`: スクリプトタグの作成
- `getScriptTag` — `GET /v1/script_tags/{scriptTagId}.json`: スクリプトタグの取得
- `updateScriptTag` — `PUT /v1/script_tags/{scriptTagId}.json`: スクリプトタグの更新
- `DELETE /v1/script_tags/{scriptTagId}.json`: スクリプトタグの削除

## Verify

Run `bun test` inside `packages/apisguru-apis-shop-pro.jp-1.0.0-openapi/`.
