/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API.
 *
 * The typed surface, the route table, the guards and the request engine live in
 * `@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger`,
 * shared with the MCP server so the SDK and the tools cannot drift apart.
 */

export * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger/client-kit";
export * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger/security";
export * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger/oauth";
export * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger/routes";
export * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger/params";
export * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-03-31-swagger/engine";
