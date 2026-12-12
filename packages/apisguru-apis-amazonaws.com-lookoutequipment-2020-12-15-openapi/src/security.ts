/**
 * Security hardening primitives of the SDK and the MCP server.
 *
 * The guards (origin lock, header validation, prototype-pollution and payload
 * limits, secret redaction, single-flight token refresh) are shared through
 * `@factory/core`; this module keeps the package's public entry points stable.
 */
export * from "@factory/core/kits/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/security";
