/**
 * Defensive transport wrapper.
 *
 * `guardFetch` wraps any fetch implementation so that every outgoing request is
 * pinned to an allowed origin, carries only well-formed headers, and never
 * forwards prototype-pollution keys from a JSON body.
 */
export { guardFetch } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/transport";
export type { FetchLike } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/transport";
