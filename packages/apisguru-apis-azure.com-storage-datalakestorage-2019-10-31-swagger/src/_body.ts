/**
 * Shared value and payload types used across the Azure Data Lake Storage SDK.
 */

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Request body accepted by the write operations (Web Standard `BodyInit` subset). */
export type RequestBody = string | ArrayBuffer | Blob;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
