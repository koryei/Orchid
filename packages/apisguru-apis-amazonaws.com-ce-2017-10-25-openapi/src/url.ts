/**
 * Origin-locked URL construction, shared through @factory/core.
 *
 * Every request URL is derived from a configured base origin so a hostile path
 * can never redirect a signed request to a foreign host (SSRF guard), walk out
 * of the service root (path traversal guard) or smuggle control characters
 * into the request line (CRLF guard).
 */
export {
  assertSafePath,
  resolveSameOrigin,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/cost-explorer";
