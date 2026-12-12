/**
 * Zero-dependency TypeScript SDK for the LetMC API v2 free tier
 * (`apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The endpoint table, the retrying transport, the hardening helpers and the
 * response models live in the matching kit files of `@factory/core`.
 */
export * from "./client-head";
export { OrchidClient, createClient } from "./operations";
export type { PagingParams } from "./operations";
export type { PhotoDownloadParams } from "./shapes";
