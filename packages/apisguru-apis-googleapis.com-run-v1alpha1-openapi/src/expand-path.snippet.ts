/**
 * Path helpers for the Cloud Run Admin API SDK.
 *
 * `client.ts` owns the implementations; this module is the stable entry point
 * for consumers that only need URL building, so they can import the helpers
 * without pulling in the client class.
 */
export { expandPath, resolveSameOrigin } from "./client";
