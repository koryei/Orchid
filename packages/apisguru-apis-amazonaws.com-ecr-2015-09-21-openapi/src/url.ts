/**
 * Origin-locked URL construction for the SDK.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard), and
 * traversal or encoding tricks are rejected before a URL is built.
 */
export { resolveSameOrigin } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/url";
