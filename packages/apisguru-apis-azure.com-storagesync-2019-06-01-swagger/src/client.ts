/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync Service API.
 * Uses Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 *
 * The operation table, the guards, the models and the request engine live in
 * `@factory/core/kits/apisguru-apis-azure.com-storagesync-2019-06-01-swagger`,
 * shared with the MCP server so the SDK and the tools cannot drift apart.
 */

export * from "@factory/core/kits/apisguru-apis-azure.com-storagesync-2019-06-01-swagger/client";
export * from "@factory/core/kits/apisguru-apis-azure.com-storagesync-2019-06-01-swagger/models";
export * from "@factory/core/kits/apisguru-apis-azure.com-storagesync-2019-06-01-swagger/routes";
export * from "@factory/core/kits/apisguru-apis-azure.com-storagesync-2019-06-01-swagger/engine";
