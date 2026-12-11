/**
 * Origin-locked URL construction for the SDK, shared via `@factory/core`.
 *
 * Every request URL is derived from a configured base origin so a malicious
 * path can never redirect a request to a foreign host (SSRF guard).
 */
export { appendQuery, resolveSameOrigin } from "@factory/core";
