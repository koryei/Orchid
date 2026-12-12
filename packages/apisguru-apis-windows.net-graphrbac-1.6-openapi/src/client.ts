/**
 * Zero-dependency TypeScript SDK for the Azure AD Graph RBAC API
 * (`apisguru-apis-windows.net-graphrbac-1.6-openapi`), built only on Web
 * Standards: `fetch`, `URL` and `AbortController`.
 *
 * The request pipeline, the hardening guards, the retry policy, the token
 * cache and the single route table live in `@factory/core`; this module
 * re-exports them under the package's stable entry-point names.
 */
export * from "@factory/core/kits/apisguru-apis-windows.net-graphrbac-1.6-openapi/client";
export * from "@factory/core/kits/apisguru-apis-windows.net-graphrbac-1.6-openapi/guards";
export * from "@factory/core/kits/apisguru-apis-windows.net-graphrbac-1.6-openapi/models";
export * from "@factory/core/kits/apisguru-apis-windows.net-graphrbac-1.6-openapi/params";
export * from "@factory/core/kits/apisguru-apis-windows.net-graphrbac-1.6-openapi/routes";
export * from "@factory/core/kits/apisguru-apis-windows.net-graphrbac-1.6-openapi/surface";
